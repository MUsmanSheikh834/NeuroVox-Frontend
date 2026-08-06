# 02 — State & Hydration

**Anchors:** `server-states/query-client.ts` · `server-states/store/auth-store.ts` ·
`server-states/store/ui-store.ts` · `server-states/store/ssr-safe-storage.ts` ·
`server-states/hooks/use-auth.ts`

## The model

| Kind of state        | Home                                                     | Why                                        |
| -------------------- | -------------------------------------------------------- | ------------------------------------------ |
| Server data          | TanStack Query — `server-states/{services,hooks}/`       | It is a _copy_; it goes stale; it caches   |
| Client/session state | Zustand — `server-states/store/`                         | You own the truth; it never goes stale     |
| Form state           | react-hook-form — see [03](./03-forms-and-validation.md) | Field-level, per-form lifetime             |
| Derived value        | Computed at render, or a selector                        | A second copy desynchronises               |
| Theme                | `next-themes` via `providers/theme-provider.tsx`         | Needs pre-paint script; do not reimplement |

No Redux. No context provider carrying server data — `providers/` is for cross-cutting concerns
only.

**Everything below follows from one distinction:** server state is a copy of something you do not
own, so it needs caching, deduplication, revalidation and staleness. Client state is the truth, so
it needs none of that. Conflating them is what produces stores full of `isLoading` flags
reimplementing a cache by hand.

## The two things that actually break

Most state bugs in a Next.js app are one of these, and both are structural rather than logical.

### 1. Cross-request leakage on the server

A `QueryClient` created at module scope on the server is shared by every request that Node process
handles — one visitor's prefetched data is served to the next. This is the highest-severity bug
class in this repo's architecture, and it is invisible in development, where you are the only user.

`getQueryClient()` (`query-client.ts:43-48`) is the fix, and the asymmetry is deliberate:

```ts
export function getQueryClient(): QueryClient {
  if (isServer) return makeQueryClient(); // fresh per request — no sharing
  browserQueryClient ??= makeQueryClient(); // singleton — survives Suspense re-render
  return browserQueryClient;
}
```

On the server, a new client every call. In the browser, a module-level singleton, because a
Suspense-triggered re-render would otherwise throw away the cache. Read the factory, never trust
the name — this is the one place where "looks right" and "is right" diverge silently.

### 2. Hydration mismatch

The server has no cookies-in-JS, no `localStorage`, no `window`, no viewport. Any render that
branches on auth, persisted UI state, or `Date.now()` produces server HTML that disagrees with the
first client render. React then discards the mismatched tree.

Two sanctioned gates, one per store:

- **`isInitialized`** on the auth store (`auth-store.ts:26`). False until `useAuth` has read the
  cookies on the client. Auth-dependent UI must gate on it — `useAuth` exposes it as `isLoading`.
- **`hasHydrated`** on the UI store (`ui-store.ts:12`), set from `onRehydrateStorage`. Anything
  depending on `sidebarCollapsed` gates on this.

The reason both exist rather than one shared flag: they rehydrate from different sources at
different times — cookies in an effect, `localStorage` through zustand's persist middleware.

**`ssrSafeStorage`** (`ssr-safe-storage.ts`) is why the persist middleware does not throw during
SSR. Zustand's persist runs at module-evaluation time, which happens on the server too; it gets a
no-op store there. Raw `window.localStorage` at module scope is a finding.

## Rules

**Read stores through narrow selectors.** `useAuthStore()` with no selector re-renders the
component on every unrelated field change. The store ships `useUser`, `useIsAuthenticated` and
`useAuthInitialized` (`auth-store.ts:44-46`) for exactly this. An unused selector in that file is
intentional API, not dead code.

**Never return a fresh object or array from a selector.** `useStore(s => ({ a: s.a, b: s.b }))`
builds a new object every call, fails the equality check, and re-renders on every store update —
the precise problem selectors exist to avoid. Select the fields separately.

**No server data in Zustand.** The copy goes stale the moment the query refetches, and the effect
you write to keep them in sync is the bug. The one legitimate crossing is the session: `useAuth`
reads cookies into the store because the _middleware_ also needs them, and cookies — not the store
— are the durable copy.

**Persist deliberately, and only non-sensitive fields.** `ui-store.ts:35` uses `partialize` to
persist `sidebarCollapsed` and nothing else; `mobileNavOpen` is explicitly excluded because a drawer
that reopens itself on next visit is a bug. The auth store persists nothing at all — see
[10 — Security](./10-security.md).

**A store is for state shared across unrelated components.** Not for a single component's state
(`useState`), and not for parent-to-child (props). Deciding a feature needs no store is a correct
and common outcome.

**Clear the cache on logout.** `useLogout` (`use-auth.ts:68-83`) calls `queryClient.clear()`
alongside cookie and store teardown. Without it, the next user to sign in on that device sees the
previous user's cached data while their own requests are in flight. It also calls
`router.refresh()` to discard the cached RSC payload so protected pages are re-guarded.

## Query defaults, and why they are what they are

From `makeQueryClient()` (`query-client.ts:14-37`):

| Setting                | Value     | Reason                                                                      |
| ---------------------- | --------- | --------------------------------------------------------------------------- |
| `staleTime`            | 60s       | Anything above 0 stops the client refetching what the server just streamed  |
| `gcTime`               | 5min      | Cache survives a back-navigation                                            |
| `retry`                | custom    | Never retries a non-retryable `ApiError` — a 401 or 422 repeats identically |
| `mutations.retry`      | `false`   | A mutation is not idempotent; replaying one can double-charge               |
| `shouldDehydrateQuery` | + pending | Streams in-flight prefetches as promises instead of dropping them           |

The `retry` predicate leans on `ApiError.isRetryable` (`errors.ts:52`) — `network`, `timeout` and
`server` only. That coupling is intentional: the retry policy and the error taxonomy should not
drift apart.

## Anti-patterns

| Pattern                                     | What goes wrong                                      |
| ------------------------------------------- | ---------------------------------------------------- |
| Module-scope `new QueryClient()`            | One user's data served to another on the server      |
| Auth-dependent UI without `isInitialized`   | Hydration mismatch; React discards the tree          |
| `useAuthStore()` with no selector           | Re-renders on every unrelated field change           |
| Selector returning `{...}` or `[...]`       | Defeats equality checking; re-renders every update   |
| Query data copied into `useState`           | Goes stale on refetch; the syncing effect is the bug |
| `useEffect` that only copies state to state | Chained effects, extra renders, stale closures       |
| Raw `window.localStorage` at module scope   | Throws during SSR                                    |
| Logout without `queryClient.clear()`        | Next user briefly sees the previous user's data      |

## Cost & when to revisit

**The cost is two hydration gates that every consumer must remember.** `isInitialized` and
`hasHydrated` are easy to forget, and forgetting produces a bug that only appears in a production
build. They exist because the session is cookie-based and readable by JS.

**Revisit if** the backend issues an `httpOnly` session cookie. The server could then render
auth-dependent UI directly, `useAuth`'s rehydration effect would disappear, and `isInitialized`
along with it.

**Revisit if** you adopt Server Actions or a Data Access Layer. Both move data mutation to the
server, and the client-side mutation hooks shrink accordingly.

## Checklist

- [ ] `QueryClient` obtained via `getQueryClient()`; never constructed at module scope
- [ ] Auth-dependent rendering gates on `isInitialized` / `isLoading`
- [ ] Persisted-UI-dependent rendering gates on `hasHydrated`
- [ ] Stores read through narrow selectors, not wholesale
- [ ] No selector returns a fresh object or array literal
- [ ] No server data mirrored into Zustand or `useState`
- [ ] `persist` uses `partialize`; nothing sensitive is written
- [ ] No `useEffect` whose only job is copying state into other state
- [ ] Subscriptions, timers and socket listeners are torn down on unmount
- [ ] Logout clears cookies, store _and_ query cache
