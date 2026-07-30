# 07 — State Management

> The most consequential architectural decision in a React app, and the one most often made by
> accident.

**Status:** Verified July 2026.

---

## Overview

**The insight that resolves 80% of state management debate: server state is not client state.**

They have completely different requirements:

|                          | Server state                             | Client state                                                   |
| ------------------------ | ---------------------------------------- | -------------------------------------------------------------- |
| Ownership                | Remote — you hold a _copy_               | Local — you own the truth                                      |
| Can go stale             | ✅ Always                                | ❌ Never                                                       |
| Needs caching            | ✅                                       | ❌                                                             |
| Needs deduplication      | ✅                                       | ❌                                                             |
| Needs background refetch | ✅                                       | ❌                                                             |
| Async                    | ✅                                       | ❌ Usually                                                     |
| Shared across users      | ✅                                       | ❌                                                             |
| Examples                 | User profile, posts, orders, permissions | Modal open, selected tab, form draft, theme, sidebar collapsed |

Redux's original sin (in hindsight, and Redux's own maintainers say this) was that it was used as
a cache for server data. That's why the average Redux app had thousands of lines of thunks,
loading flags, and normalized entity slices reimplementing a cache — badly.

**Once you extract server state into a purpose-built library, the amount of remaining global
client state is usually tiny.** Most apps that "need Redux" actually need TanStack Query plus
about 40 lines of Zustand.

**The 2026 decision tree:**

```
Is it server data?
  ├─ YES → Can it be fetched on the server?
  │        ├─ YES → Server Component / framework loader. No client state at all. ✅ BEST
  │        └─ NO  → TanStack Query (or SWR)
  └─ NO  → Does more than one component need it?
           ├─ NO  → useState / useReducer, colocated
           └─ YES → Is it URL-worthy (shareable, bookmarkable, back-button-able)?
                    ├─ YES → URL search params ✅ (nuqs makes this pleasant)
                    └─ NO  → Does it change frequently or have many consumers?
                             ├─ NO  → React Context
                             └─ YES → Zustand / Jotai
```

---

## Core Concepts

### 1. The State Hierarchy — try these in order

**1. No state at all.** Derive it. `const total = items.reduce(...)` beats a `total` state that
can desync. The most common state bug is two pieces of state that must agree and eventually
don't.

**2. `useState`, colocated.** Kent C. Dodds's _state colocation_ principle: push state as far
down as it can go. Colocated state is faster (fewer components re-render), simpler (less
plumbing), and easier to delete.

**3. `useReducer`** when multiple values change together according to rules. The signal: you have
3+ `useState` calls that are always updated in the same handlers.

**4. URL state.** Genuinely underused. Filters, tabs, pagination, search queries, sort order, and
open-modal state are frequently better in the URL:

- Shareable and bookmarkable
- Survives refresh
- Back button works
- Server-readable (no client round trip to know what to render)

```tsx
// nuqs — type-safe URL state with a useState-like API
import { useQueryState, parseAsInteger } from "nuqs";
const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
const [q, setQ] = useQueryState("q", { defaultValue: "", shallow: false });
```

**5. React Context** — for low-frequency, widely-read values: theme, locale, current user,
feature flags. **Context is a dependency-injection mechanism, not a state manager.**

**6. An external store** (Zustand/Jotai) — for high-frequency or selector-heavy global client
state.

**7. Redux Toolkit** — for genuinely complex, highly-coupled global state with strong tooling
needs.

---

### 2. React Context — what it is and isn't

**The critical property:** when a context value changes, **every consumer re-renders**,
regardless of whether it uses the part that changed. There is no selector mechanism.

```tsx
// ❌ One context, everything in it. Any change re-renders every consumer.
const AppContext = createContext({ user, theme, sidebarOpen, notifications, cart });

// ✅ Split by update frequency
const UserContext = createContext(user); // changes ~never
const ThemeContext = createContext(theme); // changes rarely
const CartContext = createContext(cart); // changes often — separate!
```

**Two techniques that make context viable:**

```tsx
// 1. Split state and dispatch. Dispatch is stable, so dispatch-only consumers never re-render.
const StateContext = createContext<State | null>(null);
const DispatchContext = createContext<Dispatch | null>(null);

// 2. Use `children` so the provider re-rendering doesn't re-render the tree beneath it
function Providers({ children }) {
  const [state, dispatch] = useReducer(reducer, init);
  return (
    <StateContext.Provider value={state}>
      <DispatchContext.Provider value={dispatch}>
        {children} {/* created in the PARENT — not re-created when this re-renders */}
      </DispatchContext.Provider>
    </StateContext.Provider>
  );
}
```

**Always memoize a context value object** (or let the React Compiler do it), or you create a new
reference every render and defeat the entire point.

**When context is the right answer:** dependency injection of things that rarely change —
theme, i18n, auth user, a query client, a feature-flag snapshot. When it's the wrong answer:
anything that changes on every keystroke or scroll.

---

### 3. TanStack Query ✅ — the server-state default

**What it gives you that you would otherwise hand-roll (badly):**

- Caching keyed by a serializable query key
- Automatic deduplication of concurrent identical requests
- Background refetching (on window focus, on reconnect, on interval)
- Stale-while-revalidate semantics
- Retry with exponential backoff
- Pagination and infinite scroll primitives
- Optimistic updates with automatic rollback
- Request cancellation
- Devtools that show you exactly what's cached and why
- Garbage collection of unused cache entries

That list is roughly 2,000 lines of code you're not writing, testing, or debugging.

```tsx
// Define query options once — key and type stay in sync everywhere
export const postQueries = {
  all: () => ({ queryKey: ["posts"] as const }),
  list: (filters: Filters) =>
    queryOptions({
      queryKey: ["posts", "list", filters] as const,
      queryFn: ({ signal }) => fetchPosts(filters, signal), // pass the signal — free cancellation
      staleTime: 60_000,
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: ["posts", "detail", id] as const,
      queryFn: ({ signal }) => fetchPost(id, signal),
    }),
};

// Use anywhere — types flow through
const { data, isPending, isError, error } = useQuery(postQueries.list(filters));
```

**Query keys are your cache API.** Structure them hierarchically so invalidation is precise:

```
['posts']                        → invalidates everything post-related
['posts', 'list']                → all lists
['posts', 'list', { page: 2 }]   → one specific list
['posts', 'detail', '123']       → one post
```

`queryClient.invalidateQueries({ queryKey: ['posts'] })` matches by prefix, so the hierarchy
gives you granular control for free.

**`staleTime` is the setting that matters most, and the default is the one people get wrong.**

| Setting     | Default | What it means                                                                                         |
| ----------- | ------- | ----------------------------------------------------------------------------------------------------- |
| `staleTime` | `0`     | How long data is considered fresh. Fresh data is **never refetched**. `0` means every mount refetches |
| `gcTime`    | `5 min` | How long an _unused_ cache entry survives before being garbage collected                              |

The default `staleTime: 0` means a component remounting triggers a background refetch every time.
For most data that's wasteful. Set a real `staleTime` (30s–5min for typical data, `Infinity` for
truly static reference data).

**Mutations with optimistic updates:**

```tsx
const mutation = useMutation({
  mutationFn: updatePost,
  onMutate: async (newPost) => {
    // 1. Cancel in-flight refetches so they don't overwrite our optimistic value
    await queryClient.cancelQueries({ queryKey: ["posts", "detail", newPost.id] });
    // 2. Snapshot for rollback
    const previous = queryClient.getQueryData(["posts", "detail", newPost.id]);
    // 3. Apply optimistically
    queryClient.setQueryData(["posts", "detail", newPost.id], newPost);
    return { previous };
  },
  onError: (_err, newPost, ctx) => {
    queryClient.setQueryData(["posts", "detail", newPost.id], ctx?.previous); // rollback
  },
  onSettled: (_d, _e, newPost) => {
    queryClient.invalidateQueries({ queryKey: ["posts", "detail", newPost.id] }); // reconcile
  },
});
```

**With RSC:** prefetch on the server, hydrate on the client. You get server-rendered first paint
_and_ client-side cache semantics:

```tsx
// Server Component
const qc = new QueryClient();
await qc.prefetchQuery(postQueries.list(filters));
return (
  <HydrationBoundary state={dehydrate(qc)}>
    <PostList /> {/* Client Component — useQuery hits a warm cache, no loading state */}
  </HydrationBoundary>
);
```

**SWR** ✅ is the lighter alternative (Vercel). Smaller, simpler API, fewer features (weaker
mutation story, no built-in infinite-query ergonomics). Fine choice for simpler apps; TanStack
Query is the more capable tool and the more common answer.

**When NOT to use a server-state library:** if all your data is fetched in Server Components and
mutated via Server Actions, you may not need one at all. Reach for it when you have genuinely
client-driven data — polling, infinite scroll, real-time-ish dashboards, or an SPA without a
server-rendering framework.

---

### 4. Zustand ✅ — the client-state default

**Why it won:** ~1KB, no provider required, selector-based subscriptions (only components reading
the changed slice re-render), works outside React, minimal boilerplate, and it's built on
`useSyncExternalStore` so it's concurrent-safe.

```ts
import { create } from "zustand";
import { persist, subscribeWithSelector } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";

type CartState = {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (id: string) => void;
  clear: () => void;
};

export const useCartStore = create<CartState>()(
  persist(
    immer((set) => ({
      items: [],
      addItem: (item) =>
        set((s) => {
          const existing = s.items.find((i) => i.id === item.id);
          if (existing)
            existing.quantity += item.quantity; // immer: safe "mutation"
          else s.items.push(item);
        }),
      removeItem: (id) =>
        set((s) => {
          s.items = s.items.filter((i) => i.id !== id);
        }),
      clear: () =>
        set((s) => {
          s.items = [];
        }),
    })),
    { name: "cart", partialize: (s) => ({ items: s.items }) } // don't persist functions
  )
);
```

**Selector discipline is the whole performance story:**

```ts
// ❌ Subscribes to the entire store — re-renders on ANY change
const { items } = useCartStore();

// ✅ Subscribes to one slice
const items = useCartStore((s) => s.items);
const count = useCartStore((s) => s.items.length); // only re-renders when the LENGTH changes

// ⚠️ Returning a new object needs a shallow comparator, or it re-renders every time
import { useShallow } from "zustand/react/shallow";
const { items, total } = useCartStore(useShallow((s) => ({ items: s.items, total: s.total })));
```

**SSR caveat:** a module-level store is shared across requests on the server. In Next.js, create
per-request stores via a provider for anything containing user data — otherwise you have a
cross-request data leak, which is a security bug, not a perf issue.

---

### 5. Jotai ✅ — atomic state

**The model:** state is composed of small atoms; derived atoms recompute automatically. It's
"React state with a dependency graph" — bottom-up rather than top-down.

```ts
const countAtom = atom(0);
const doubledAtom = atom((get) => get(countAtom) * 2); // derived, auto-updating
const asyncAtom = atom(async (get) => fetchUser(get(userIdAtom))); // suspends

// In a component
const [count, setCount] = useAtom(countAtom);
const doubled = useAtomValue(doubledAtom); // read-only, no setter re-render
```

**When Jotai fits better than Zustand:** heavily derived state with complex dependencies
(spreadsheets, form builders, design tools, graph editors), or when you want per-component-tree
state scoping via `Provider`. Jotai's atoms compose in a way Zustand's single store doesn't.

**When Zustand fits better:** a clear, flat domain store with actions. Most apps.

**Recoil** ⛔ — Meta archived it. Migrate to Jotai (very similar model).

---

### 6. Redux Toolkit 🟡

**RTK is not old Redux.** It eliminated the boilerplate: `createSlice` generates action creators
and types, Immer allows mutable-looking updates, and RTK Query is a genuinely good server-state
solution.

```ts
const cartSlice = createSlice({
  name: "cart",
  initialState: { items: [] as CartItem[] },
  reducers: {
    itemAdded(state, action: PayloadAction<CartItem>) {
      state.items.push(action.payload); // Immer — safe
    },
  },
});
```

**When RTK is genuinely the right call:**

- Very large team where enforced structure and conventions have real value.
- Complex state interactions that benefit from time-travel debugging.
- You need middleware for cross-cutting concerns (analytics, sync, undo/redo).
- Existing Redux codebase — migrating away is rarely worth the cost.
- **RTK Query** if you want server + client state in one system with one set of devtools.

**When it's overkill:** most apps. A greenfield product app in 2026 that reaches for RTK by
default is usually adding ceremony it will not benefit from. The maintainers themselves say
"you probably don't need Redux" for many use cases.

**Redux-persist ⚠️ caution:** persisting state to localStorage is easy to get wrong — schema
migrations, hydration mismatches in SSR, and accidentally persisting sensitive data. If you use
it, define migrations from day one and `whitelist` explicitly rather than persisting everything.

---

### 7. Signals 🟡

**What.** Fine-grained reactivity: a signal holds a value, and reading it inside a reactive scope
subscribes that scope. When the value changes, only the exact DOM nodes/computations that depend
on it update — no VDOM diffing, no component re-render.

**Who uses them natively:** SolidJS, Preact Signals, Angular (v16+), Vue's `ref`/`computed`
(the same idea), Qwik.

**In React:** ⚠️ Signals are not idiomatic React and don't integrate cleanly with concurrent
rendering. The React team has been explicit that the React Compiler is their answer to the same
problem — automatic fine-grained updates without changing the mental model. `@preact/signals-react`
works but requires patching React internals; that's a real risk.

**Verdict for React in 2026:** don't. Use the Compiler. If you want signals as your primary
model, that's an argument for choosing Solid or Vue, not for bolting them onto React.

---

### 8. MobX 🟡

Observable objects + automatic dependency tracking + `observer` components. Very ergonomic,
genuinely less code than Redux, and excellent for complex domain models with deep object graphs.

**Why it's less common now:** the mutable model conflicts with React's direction (immutability,
concurrent rendering, the Compiler's purity assumptions), decorators complicate build setups, and
"magic" reactivity is harder to debug than explicit updates.

**Still reasonable for:** large OO domain models, teams with existing MobX expertise, complex
editors. Not a default recommendation for new React projects.

---

## Best Practices

- ✅ Separate server state from client state. This is the whole game.
- ✅ Colocate state; lift only when genuinely shared.
- ✅ Derive rather than store. Two states that must agree will eventually disagree.
- ✅ Put shareable UI state in the URL.
- ✅ Set a real `staleTime` in TanStack Query.
- ✅ Structure query keys hierarchically; centralize them in a query-options factory.
- ✅ Use selectors with external stores; never subscribe to the whole store.
- ✅ Split contexts by update frequency; memoize context values.
- ✅ Per-request stores on the server (SSR safety).
- ✅ Type state with discriminated unions, not boolean soup
  (see [02 — TypeScript](./02-typescript.md)).

---

## Anti-patterns

| Anti-pattern                                | Why                                                      | Instead                                    |
| ------------------------------------------- | -------------------------------------------------------- | ------------------------------------------ |
| ⛔ Server data in Redux/Zustand             | Reimplementing a cache, badly; guaranteed staleness bugs | TanStack Query / RSC                       |
| ⛔ `useEffect` + `fetch` + `useState`       | No cache, no dedup, races, double-fetch in StrictMode    | Server Component / TanStack Query          |
| ⛔ One giant context                        | Every consumer re-renders on any change                  | Split, or use a store                      |
| ⛔ Global store for a modal's open state    | Global coupling for local state                          | `useState` in the component                |
| ⛔ Duplicating derived data in state        | Guaranteed desync                                        | Compute during render                      |
| ⛔ Module-level store with user data in SSR | **Cross-request data leak**                              | Per-request provider                       |
| ⚠️ `staleTime: 0` (default) everywhere      | Refetch storm on every mount                             | Set per query                              |
| ⚠️ Subscribing to the whole store           | Re-renders on unrelated changes                          | Selectors                                  |
| ⚠️ Persisting all state to localStorage     | Stale schemas, hydration mismatch, PII in storage        | Explicit whitelist + migrations            |
| ⚠️ Redux for a small app                    | Ceremony without benefit                                 | Zustand + TanStack Query                   |
| ⚠️ Prop drilling 5+ levels                  | Fragile and noisy                                        | `children` composition first, then context |
| ⚠️ Signals in React                         | Not idiomatic, patches internals                         | React Compiler                             |

---

## Architecture

**A layered model that scales:**

```
┌─────────────────────────────────────────────────────────┐
│ SERVER STATE                                            │
│   RSC / framework loaders  →  no client state at all    │
│   TanStack Query           →  client-driven data        │
│   Query keys owned by feature: features/x/queries.ts     │
├─────────────────────────────────────────────────────────┤
│ URL STATE                                               │
│   searchParams / nuqs — filters, tabs, pagination, sort │
├─────────────────────────────────────────────────────────┤
│ GLOBAL CLIENT STATE  (should be SMALL)                  │
│   Zustand — cart, editor session, multi-step wizard      │
│   Context — theme, locale, auth user, feature flags      │
├─────────────────────────────────────────────────────────┤
│ LOCAL STATE                                             │
│   useState / useReducer — the vast majority             │
└─────────────────────────────────────────────────────────┘
```

**Feature-scoped stores.** Don't build one `store.ts` for the app. Each feature owns its state:

```
features/
  cart/
    store.ts        # useCartStore — cart-specific client state
    queries.ts      # cartQueries — TanStack Query options
    index.ts        # public surface only
```

**A useful audit question when reviewing a PR that adds global state:** _what breaks if two
instances of this component exist on the page?_ If the answer is "they'd fight over the same
global state," the state should be local.

---

## Performance

**Where re-render cost actually comes from:**

1. **Context** — no selectors, so all consumers re-render. Split it.
2. **Whole-store subscriptions** — use selectors.
3. **New object/array identity every render** — `useShallow`, memoized selectors, or the
   Compiler.
4. **Over-fetching** — `staleTime` and dedup.
5. **Unnecessary global state** — colocated state re-renders less of the tree by construction.

**Measuring:** React DevTools Profiler with "highlight updates" on. If a component re-renders on
an interaction it has nothing to do with, you have a subscription-granularity problem.

**Network performance:**

- `staleTime` prevents redundant requests.
- Prefetch on hover/intent (`queryClient.prefetchQuery` in `onMouseEnter`) — this makes
  navigation feel instant and costs almost nothing.
- `placeholderData: keepPreviousData` for paginated lists so the table doesn't blank between
  pages.
- Pass the `AbortSignal` to `fetch` so cancelled queries actually cancel.

---

## Security

- ⛔ **Never store tokens in Zustand/Redux + localStorage.** Any XSS reads them. Use `httpOnly`
  cookies. See [09 — Security](./09-security.md).
- ⛔ **Never store PII in persisted client state** without a clear reason and a clearing strategy.
  Persisted state survives logout unless you explicitly clear it — a real, common bug on shared
  computers.
- ⚠️ **Clear all client state on logout.** `queryClient.clear()`, reset every store, and clear
  persisted storage. Otherwise the next user on that browser sees the previous user's cached data.
- ⚠️ **Module-scope stores leak across requests in SSR.** Per-request instantiation is mandatory
  for anything user-specific.
- ⚠️ **Don't trust client state for authorization.** A `user.role === 'admin'` check in a store is
  a UI convenience. The server must enforce it.

---

## Examples

**Query options factory + prefetch on hover:**

```tsx
// features/posts/queries.ts
export const postQueries = {
  all: ["posts"] as const,
  lists: () => [...postQueries.all, "list"] as const,
  list: (filters: Filters) =>
    queryOptions({
      queryKey: [...postQueries.lists(), filters] as const,
      queryFn: ({ signal }) => api.getPosts(filters, { signal }),
      staleTime: 60_000,
      placeholderData: keepPreviousData, // no blank flash between pages
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: [...postQueries.all, "detail", id] as const,
      queryFn: ({ signal }) => api.getPost(id, { signal }),
      staleTime: 5 * 60_000,
    }),
};

// Prefetch on intent — the highest-ratio perceived-performance trick available
function PostLink({ post }: { post: PostSummary }) {
  const qc = useQueryClient();
  return (
    <Link
      href={`/posts/${post.id}`}
      onMouseEnter={() => qc.prefetchQuery(postQueries.detail(post.id))}
      onFocus={() => qc.prefetchQuery(postQueries.detail(post.id))} // keyboard users too
    >
      {post.title}
    </Link>
  );
}
```

**Zustand store with per-request SSR safety:**

```tsx
// stores/cart-store.ts
export const createCartStore = (init?: Partial<CartState>) =>
  createStore<CartState>()(immer((set) => ({ items: [], ...init /* actions */ })));

// providers/cart-provider.tsx
("use client");
const CartStoreContext = createContext<CartStore | null>(null);

export function CartProvider({ children, initial }: Props) {
  // useRef, NOT module scope — one store per client, per request
  const storeRef = useRef<CartStore>(null);
  storeRef.current ??= createCartStore(initial);
  return <CartStoreContext.Provider value={storeRef.current}>{children}</CartStoreContext.Provider>;
}

export function useCartStore<T>(selector: (s: CartState) => T): T {
  const store = useContext(CartStoreContext);
  if (!store) throw new Error("useCartStore must be used within CartProvider");
  return useStore(store, selector);
}
```

**Clearing everything on logout:**

```ts
export async function logout() {
  await signOut();
  queryClient.clear(); // wipe the server-state cache
  useCartStore.getState().clear(); // reset client stores
  localStorage.removeItem("cart"); // clear persisted state
  window.location.href = "/login"; // hard navigation — guarantees a clean slate
}
```

---

## Production Example

**TkDodo (Dominik Dorfmeister), TanStack Query maintainer**, has written the most useful practical
material on this topic — the _Practical React Query_ series is essentially required reading. Key
positions from it that have become industry consensus:

- Treat the query key as a dependency array.
- `staleTime` is the setting you should think hardest about.
- Don't `useEffect` a query's data into `useState` — it creates two sources of truth.
- Colocate query definitions with the feature, not in a global `api/` folder.

**Kent C. Dodds — _Application State Management with React_** is the origin of the
"most state doesn't need to be global" argument and the colocation principle.

**The Redux maintainers (Mark Erikson)** have been unusually honest that Redux was overused as a
data cache, and RTK Query is their response. Reading Mark's "Redux — Not Dead Yet!" and his
comments in Redux discussions is the fairest treatment of when Redux still earns its place.

**Real stacks:**

- **Vercel/Next.js apps** — RSC + Server Actions, minimal client state, SWR where needed.
- **Cal.com** — tRPC + TanStack Query, feature-scoped.
- **Linear** — a custom local-first sync engine; the extreme end of "your app's needs may not fit
  any off-the-shelf library." Their engineering talks on the sync architecture are excellent.
- **Excalidraw / tldraw** — heavy client state with custom stores, because a canvas app is the
  case where the usual advice doesn't apply.

---

## Interview Notes

**Q: How do you decide where state lives?**
Walk the decision tree: server vs client, then shared vs local, then URL-worthy vs not, then
frequency. The key framing is server state vs client state; candidates who lead with "I'd use
Redux" without that distinction are answering a 2018 question.

**Q: Why not put API data in Redux?**
You'd be building a cache: dedup, staleness, background refetch, retry, GC, cancellation. That's
what TanStack Query is. Redux is a good state _container_, not a good _cache_.

**Q: Why does Context cause performance problems?**
No selector mechanism — every consumer re-renders when the value changes, even if they only read
an unchanged part. Mitigations: split contexts, separate state/dispatch, memoize the value, use
`children` to avoid re-rendering the subtree, or use an external store.

**Q: Explain `staleTime` vs `gcTime`.**
`staleTime`: how long data is fresh — fresh data is never refetched. `gcTime`: how long an unused
cache entry lives before removal. They're independent; `staleTime` controls network behavior,
`gcTime` controls memory.

**Q: How do optimistic updates work, and how do you roll back?**
Cancel in-flight queries, snapshot the current cache value, write the optimistic value, and on
error restore the snapshot; on settle, invalidate to reconcile with the server. In React 19,
`useOptimistic` does the rollback for you within a transition.

**Q: Zustand vs Jotai vs Redux Toolkit?**
Zustand: single store, actions, selectors — best default for flat domain state. Jotai: atomic,
bottom-up, best for heavily derived/graph-like state. RTK: structure, middleware, devtools,
time-travel — best for large teams and complex coupled state, or existing Redux.

**Q: What breaks if your Zustand store is module-scoped in an SSR app?**
The module is shared across requests on the server, so user A's state can leak into user B's
response. Per-request store creation via a provider is required.

---

## Checklist

**Architecture**

- [ ] Server state and client state are handled by different tools
- [ ] Global client state is small and justified
- [ ] State is colocated where possible
- [ ] Nothing derivable is stored
- [ ] Shareable UI state lives in the URL

**TanStack Query**

- [ ] `staleTime` set deliberately per query
- [ ] Query keys hierarchical, defined in a factory, colocated with the feature
- [ ] `AbortSignal` passed to fetch
- [ ] Mutations invalidate or update the cache
- [ ] Optimistic updates snapshot + roll back
- [ ] Devtools enabled in development

**Stores**

- [ ] Selectors used; no whole-store subscriptions
- [ ] `useShallow` where a selector returns a new object
- [ ] Per-request store creation under SSR
- [ ] Persisted state explicitly whitelisted, with migrations
- [ ] All state cleared on logout

**Context**

- [ ] Split by update frequency
- [ ] Value memoized
- [ ] `children` pattern used to limit re-render scope
- [ ] Consumers guarded (throw when used outside the provider)

---

## References

**Libraries**

- [TanStack Query](https://tanstack.com/query/latest) · [SWR](https://swr.vercel.app/)
- [Zustand](https://zustand.docs.pmnd.rs/) · [Jotai](https://jotai.org/) · [Redux Toolkit](https://redux-toolkit.js.org/) · [MobX](https://mobx.js.org/)
- [nuqs](https://nuqs.dev/) — type-safe URL state
- [Valtio](https://valtio.dev/) — proxy state, same authors as Zustand/Jotai

**Essential Reading**

- [TkDodo — Practical React Query series](https://tkdodo.eu/blog/practical-react-query) ← start here
- [TkDodo — React Query as a State Manager](https://tkdodo.eu/blog/react-query-as-a-state-manager)
- [TkDodo — Working with Zustand](https://tkdodo.eu/blog/working-with-zustand)
- [Kent C. Dodds — Application State Management with React](https://kentcdodds.com/blog/application-state-management-with-react)
- [Kent C. Dodds — State Colocation](https://kentcdodds.com/blog/state-colocation-will-make-your-react-app-faster)
- [Mark Erikson — Redux Toolkit docs & blog](https://blog.isquaredsoftware.com/)
- [React docs — Managing State](https://react.dev/learn/managing-state) · [Scaling Up with Reducer and Context](https://react.dev/learn/scaling-up-with-reducer-and-context)
