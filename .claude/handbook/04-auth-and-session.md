# 04 — Auth & Session

**Anchors:** `proxy.ts` · `lib/auth/session.ts` · `lib/cookie/cookie.ts` · `lib/auth/auth-flow.ts` ·
`server-states/hooks/use-auth.ts` · `server-states/hooks/use-auth-mutations.ts`

> **Read `lib/auth/session.ts:6-11` before shipping this.** `hasValidSession` checks that the
> cookie is _present and non-blank_. It does not verify a signature, because the starter's tokens
> come from a mock and there is no key to verify against. Anyone can set `auth_token` in devtools
> and reach the dashboard shell. That is acceptable only while there is no real data behind it.

## Where the session lives

Three copies, deliberately, each readable by something the others are not:

| Copy              | Written by                  | Readable by                    | Purpose                    |
| ----------------- | --------------------------- | ------------------------------ | -------------------------- |
| **Cookies**       | `lib/cookie/cookie.ts`      | middleware, server, browser JS | The durable session        |
| **Zustand store** | `commitSession` / `useAuth` | client components              | The in-memory view         |
| **Query cache**   | TanStack Query              | client components              | Anything fetched _with_ it |

Cookies are the source of truth, because they are the **only copy `proxy.ts` can see**. The store
is a view rehydrated from them on mount. The cache is downstream of both and must be cleared with
them.

## The request path

```
request
   ↓
proxy.ts          optimistic gate: cookie present? → redirect      ← NOT authorization
   ↓
CSP + security headers, then next-intl locale handling
   ↓
page renders (server)      — cannot see the store, only cookies
   ↓
useAuth() effect           — reads cookies into the store, flips isInitialized
   ↓
auth-dependent UI          — gated on isInitialized
```

## `proxy.ts` is a gate, not authorization

This is the most important thing in the chapter.

`proxy.ts:67` redirects when a protected route is requested without an auth cookie. That is a good
_first_ gate — it is cheap, it runs before rendering, and it keeps signed-out users out of the
dashboard shell. It is **not** authorization, for three reasons:

1. It checks cookie presence, not validity (`session.ts:44-50`).
2. Middleware does not re-run on client-side navigations the way a server render does.
3. Middleware-only authorization is a known bypass class — CVE-2025-29927 being the well-publicised
   instance.

**The real check belongs next to the data.** Whatever returns a user's records must confirm the
requester is entitled to them — today that is your backend, since this app has no route handlers.
Never let `PROTECTED_ROUTES` be the only thing between a user and someone else's data.

Three route lists, three different jobs (`proxy.ts:13-25`):

| List               | Behaviour                                                            |
| ------------------ | -------------------------------------------------------------------- |
| `PROTECTED_ROUTES` | No session → `/login`                                                |
| `AUTH_ROUTES`      | Has session → `/dashboard` (a signed-in user should not see sign-in) |
| `FLOW_ROUTES`      | Requires the `auth_flow` cookie to be at the named step              |

`FLOW_ROUTES` is what stops someone deep-linking to `/reset` without having passed OTP. Order
matters in the handler: auth redirects run first because a redirect needs no CSP, then headers,
then next-intl (`proxy.ts:54-55`).

## Cookie policy

From `lib/cookie/cookie.ts`:

- **`secure` is derived from the actual protocol** (`cookie.ts:23`), not from `NODE_ENV`. A cookie
  marked `secure` is silently dropped over plain HTTP, which would break local development in a way
  that looks like a login bug.
- **`sameSite: "strict"` for the token** (`cookie.ts:32`) — it should never ride along on a
  cross-site request. **`lax` for display fields** (`cookie.ts:35`) so they survive a top-level
  navigation back into the app.
- **These are readable by JavaScript by design**, because the client needs them. That is a stated
  tradeoff, not an oversight — and the reason nothing is _additionally_ mirrored into
  `localStorage`, which would widen the same exposure for no gain.

**The better end state**, named in both `cookie.ts:9-11` and `session.ts:38-40`: have the backend
issue an `httpOnly` session cookie and keep only display fields client-readable. Then the token is
not reachable by an XSS payload at all.

## Rules

**One place decides session validity.** `hasValidSession` (`session.ts:44`). `proxy.ts` already
`await`s it, so swapping in real JWT verification with `jose` — the snippet is in the file — needs
no other change. Do not add a second validity check elsewhere.

**Session commit happens in one function.** `commitSession` (`use-auth-mutations.ts:19`) writes the
token cookie, the user cookies, and the store, in that order. Every auth mutation routes through
it. Nothing else belongs in it — push registration used to run there, which coupled sign-in to
Firebase and dragged the whole SDK into the auth bundle; it now lives in the notification provider,
watching the session instead.

**Reading state and ending a session are separate hooks.** `useAuth` reports; `useLogout` acts
(`use-auth.ts:29`, `:68`). A hook that both reports state and navigates forces every consumer to
depend on the router and is awkward to test.

**Logout clears all three copies.** Cookies, store, query cache — plus `router.refresh()` to discard
the cached RSC payload so protected pages are re-fetched and re-guarded (`use-auth.ts:74-81`).
Missing any one of these leaks the previous user's data to the next.

**Cookie contents are parsed, never cast.** `useAuth` runs `userSchema.safeParse` over what it
reads (`use-auth.ts:45`). Cookies are user-editable; an earlier version cast with `as User` and
trusted whatever was in the jar.

**Rehydration happens in an effect, not during render** (`use-auth.ts:39`). Cookies are a browser
API — reading them during render produces markup the server could not have produced.

## Extending it

**Adding a protected route:** add it to `i18n/routing.ts` `pathnames`, then to `PROTECTED_ROUTES`.
Both. A route missing from the first will not compile with typed `Link`; missing from the second it
is simply unguarded, and nothing fails.

**Adding a step to the auth flow:** add the route to `FLOW_ROUTES` with the step name the
`auth_flow` cookie will carry, and set that step when the previous one succeeds
(`lib/auth/auth-flow.ts`).

**Going to production:** verify the JWT in `hasValidSession` using `jose` — it works on the Edge
runtime, which `jsonwebtoken` does not. Then move the token to an `httpOnly` cookie and delete
`resolveToken`'s browser branch in `server-states/client.ts:58-66`.

## Anti-patterns

| Pattern                                         | What goes wrong                                                |
| ----------------------------------------------- | -------------------------------------------------------------- |
| Treating `proxy.ts` as authorization            | Bypassable; layouts do not re-run — someone reads others' data |
| A second session-validity check                 | Two sources of truth; one gets fixed and the other does not    |
| Token in `localStorage`                         | Readable by any XSS payload                                    |
| `secure` keyed off `NODE_ENV`                   | Cookie silently dropped over HTTP in local dev                 |
| `as User` on cookie contents                    | Trusts a user-editable value                                   |
| Reading cookies during render                   | Hydration mismatch                                             |
| Logout that skips `queryClient.clear()`         | Next user sees the previous user's cached data                 |
| Route in `pathnames` but not `PROTECTED_ROUTES` | Silently unguarded                                             |
| Side effects added to `commitSession`           | Couples sign-in to unrelated SDKs and bloats the auth bundle   |

## Cost & when to revisit

**The cost is three copies of the session and the discipline to keep them in step.** It buys
middleware-level redirects and server-rendered awareness of the session without a backend session
store.

**Revisit the whole chapter when the backend becomes real.** The intended end state is: `httpOnly`
session cookie, JWT verified in `hasValidSession`, authorization enforced at the data source. At
that point the store keeps only display state, and `isInitialized` can go.

## Checklist

- [ ] Nothing relies on `proxy.ts` alone for authorization
- [ ] `hasValidSession` is the only place validity is decided
- [ ] New protected routes are in **both** `pathnames` and `PROTECTED_ROUTES`
- [ ] Flow-gated routes are in `FLOW_ROUTES` and set their step on success
- [ ] Token cookie is `sameSite: "strict"`; `secure` derives from the protocol
- [ ] No token or sensitive field in `localStorage`
- [ ] Cookie contents parsed with a schema, not cast
- [ ] Rehydration happens in an effect; auth UI gates on `isInitialized`
- [ ] Logout clears cookies, store, query cache, and calls `router.refresh()`
- [ ] `commitSession` still does only session commit
