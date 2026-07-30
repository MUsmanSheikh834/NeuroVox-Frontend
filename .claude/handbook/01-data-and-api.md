# 01 — Data & the API Layer

**Anchors:** `server-states/client.ts` · `server-states/endpoints.ts` · `server-states/errors.ts` ·
`server-states/error-message.ts` · `server-states/services/posts.ts` · `server-states/query-keys.ts`

## The shape

Four layers, each with one job, and data flows in one direction:

```
endpoints.ts     which URLs exist            "/auth/login"
      ↓
client.ts        how a request is made       auth, timeout, correlation id, zod parse, ApiError
      ↓
services/*.ts    what an operation is        fetchPosts() -> Promise<PostList>
      ↓
hooks/use-*.ts   how React consumes it       useQuery / useMutation, keys, invalidation
```

A component imports the hook. It never imports the client, and it never sees a URL.

## Why it is built this way

**Every URL is declared in one file.** This repo owns no backend — every request leaves the app, so
the API contract is the single thing most likely to need editing on day one. `endpoints.ts:35` is
the file you edit to point the boilerplate at your server; nothing else knows a path. Inlined at
call sites instead, changing `/login` to `/sign-in` is a grep, and the one you miss fails as a 404
in production.

**Responses are parsed, not cast.** `await res.json() as User` is a lie the compiler believes. When
the API renames a field, nothing fails at the boundary — it fails three components later as "cannot
read property of undefined", far from the cause. Passing `schema:` to `apiFetch` validates at the
edge and reports the field path once (`client.ts:173-186`).

**`fetch`, not axios.** The same client must work in Server Components and the browser. Next
extends global `fetch` with `next: { revalidate, tags }`, which is how a request opts into ISR or
tag invalidation; axios cannot express it. One client for both environments also means auth,
errors and logging happen in one place rather than a server path that quietly skips them.

**One error type with a discriminated `kind`.** Throwing raw `Error`s and reading `.message` makes
"was that a network blip or a 422?" unanswerable at the call site. `ApiErrorKind` (`errors.ts:9-23`)
is a closed set of seven, so a caller can decide: retry a `network`, show fields for a `validation`,
sign out on `auth`.

## Rules

**Paths.** Every request path comes from `endpoints.ts`. A URL string literal inside a service
function is a defect, not a shortcut.

**Schemas.** One zod schema per response shape, passed as `schema:`. Never `as SomeType` on a
response body. Omit `schema` only for genuinely empty responses — `apiFetch` already returns early
on 204 (`client.ts:162`).

**Service functions.** One named export per operation — `fetchX`, `createX`, `updateX`. Plain async
functions. No repository class, no interface, no wrapper object. `services/posts.ts` is the
worked example and exists to be copied.

**Errors propagate.** Do not catch `ApiError` in a service or a hook to return a fallback. The
`kind` is what callers branch on, and swallowing it there removes the only information the UI has.
Translate at the edge with `apiErrorKey()` (`error-message.ts:31`), scoped to the `api` namespace.

**Query keys come from the factory.** `queryKeys` (`query-keys.ts:16`) is hierarchical and
`as const` throughout, so prefix matching gives bulk invalidation for free:

```ts
queryClient.invalidateQueries({ queryKey: queryKeys.posts.all }); // every post query
queryClient.invalidateQueries({ queryKey: queryKeys.posts.detail(1) }); // just post 1
```

An inline `["posts", 1]` at one call site and `["post", 1]` at another type-checks perfectly and
silently breaks invalidation. That failure is invisible until a user reports stale data.

**The client is not extended per feature.** `apiFetch` already handles base URL, bearer token,
15s timeout, abort signals, correlation ids, error mapping and validation. Do not call `fetch`
directly, and do not add an HTTP library.

## Extending it

Adding an operation, in order:

1. **Add the path** to `endpoints.ts` under your feature's key. Append; never reorder another
   feature's entries.
2. **Write the schema and the function** in `server-states/services/<feature>.ts`. Derive the type
   with `z.infer` rather than declaring it twice (`posts.ts:31`).
3. **Write the hook** in `server-states/hooks/use-<feature>.ts`. Fully specify the query key —
   every input the query depends on goes in it. Set `staleTime` deliberately.
4. **For a mutation**, do side effects in `onSuccess` and invalidate the affected keys there.

Server-side fetching is the same function. `fetchPosts` is callable from a Server Component and
from `useQuery` — that is the point of a plain async function. `next: { revalidate, tags }` only
takes effect on the server (`posts.ts:55`).

## Anti-patterns

| Pattern                                   | What goes wrong                                                               |
| ----------------------------------------- | ----------------------------------------------------------------------------- |
| `as SomeType` on a response               | Field rename fails three components away, not at the boundary                 |
| URL literal in a service                  | Repointing the backend becomes a grep with a 404 waiting for the one you miss |
| `try/catch` returning `null` in a service | The UI cannot distinguish "empty" from "failed"                               |
| Inline query key array                    | `invalidateQueries` silently matches nothing                                  |
| Catching `ApiError` to `.message`         | Shows the backend's developer-facing English to an Arabic user                |
| A second `fetch` wrapper for one feature  | Auth, timeout and parsing quietly diverge between two paths                   |

## Cost & when to revisit

**The cost is a schema per response.** That is real work, and it is the price of the boundary being
the place failures surface. It pays for itself the first time a backend renames a field.

**Revisit if** you add route handlers under `app/api/`. Today the app has none — `proxy.ts:109`
excludes `/api/*` from the matcher purely so the first one anyone adds is not locale-redirected.
Once real server-side data access exists, some of this layer moves behind it.

**`resolveToken` reads `document.cookie` in the browser** (`client.ts:58-66`). If the backend moves
to an `httpOnly` session cookie — which chapter [04](./04-auth-and-session.md) recommends — that
function becomes unnecessary on the client and the browser stops needing token access at all.

## Checklist

- [ ] Every path used comes from `endpoints.ts`; no URL literals in services
- [ ] Every response with a body has a zod schema passed as `schema:`
- [ ] No `as` cast between the network and the component
- [ ] Service functions are plain async, one per operation, no classes
- [ ] `ApiError` is allowed to propagate out of services and hooks
- [ ] User-facing failure text comes from `apiErrorKey()`, not `error.message`
- [ ] Query keys come from `queryKeys`, fully specified, with `staleTime` set deliberately
- [ ] Mutations invalidate every affected key in `onSuccess`
- [ ] No direct `fetch` and no new HTTP dependency
