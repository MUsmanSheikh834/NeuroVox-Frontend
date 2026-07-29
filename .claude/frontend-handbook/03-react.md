# 03 — React

> Modern React: the Compiler, Server Components, Suspense, concurrent rendering, and the
> composition patterns that hold up in codebases with hundreds of contributors.

**Status:** Verified July 2026. Baseline: **React 19.2** (Oct 2025) + **React Compiler v1.0**
(stable, Oct 2025).

---

## Overview

React in 2026 is a different framework from React in 2020, and most tutorial content on the
internet is teaching the old one. The three changes that actually matter:

1. **The React Compiler is stable and you should turn it on.** It auto-memoizes. `useMemo`,
   `useCallback`, and `React.memo` become things you write rarely and deliberately, not
   reflexively. Meta reports up to 12% improvement on initial load and cross-page navigation,
   and >2.5× on some interactions, with neutral memory usage.
2. **Server Components are the default in App Router frameworks.** The mental model shift is
   from "fetch in `useEffect`" to "the component _is_ the data-fetching layer." Client
   JavaScript becomes something you opt into.
3. **Concurrent rendering is real and used everywhere.** `useTransition`, `useDeferredValue`,
   Suspense, and streaming are how you get good INP without hand-rolled debouncing.

**What is now outdated** (⛔ — do not write these in new code):
class components, `componentWillMount`/`ReceiveProps`, HOCs as the primary composition tool,
render props for most cases, `useEffect` for data fetching, `forwardRef` (React 19 makes `ref`
a normal prop), `defaultProps` on function components, `PropTypes`, `React.FC`, manual
`useCallback`/`useMemo` everywhere.

---

## Core Concepts

### 1. React Compiler ✅ (v1.0, stable)

**What.** A build-time Babel plugin that analyzes your components and automatically inserts
memoization equivalent to hand-written `useMemo`/`useCallback`/`memo` — but more precisely,
because it understands the actual dependency graph rather than a hand-maintained array.

**Why.** Manual memoization is (a) tedious, (b) frequently wrong, and (c) often a net negative —
`useCallback` costs an allocation and a dependency comparison on every render, which is wasted
if the child isn't memoized. The Compiler does it correctly and only where it helps.

**Setup:**

```bash
npm install -D babel-plugin-react-compiler
```

```js
// next.config.mjs — Next.js 15+
export default {
  experimental: { reactCompiler: true },
};

// vite.config.ts
export default defineConfig({
  plugins: [react({ babel: { plugins: ['babel-plugin-react-compiler'] } })],
});
```

Also install the ESLint rule, which flags components the compiler had to bail out on:

```js
// eslint.config.js
import reactHooks from "eslint-plugin-react-hooks";
export default [reactHooks.configs["recommended-latest"]]; // includes compiler-powered rules
```

**What it requires from you — the Rules of React:**

- Components and hooks must be **pure** during render: same props/state → same output, no side
  effects, no mutation of props/state/module-scope.
- Don't mutate values after passing them to JSX or to a hook.
- Hooks obey the Rules of Hooks (top level, no conditionals).

If a component breaks these rules, the compiler **bails out on that component only** and leaves
it untouched. It doesn't break your build — it just doesn't help you there. The ESLint rule
tells you where.

**Tradeoffs:**

| Pro                                               | Con                                                                 |
| ------------------------------------------------- | ------------------------------------------------------------------- |
| Removes 90%+ of manual memoization code           | Adds a Babel step (some Vite/SWC-only setups take a build-time hit) |
| More correct than hand-written deps               | Bails silently on impure components — you must lint                 |
| Fixes the "forgot to memo the child" class of bug | Debugging shows compiled output; the DevTools "Memo ✨" badge helps |
| Neutral memory footprint (per Meta)               | Doesn't fix architectural problems — bad data flow is still bad     |

**Adoption strategy:** enable it on new code and one high-traffic route first. Use
`compilationMode: 'annotation'` with `"use memo"` directives to opt in file-by-file for a
gradual rollout in a large legacy codebase.

**What the compiler does NOT do:** it does not fix render-blocking data fetching, it does not
reduce bundle size, and it does not save you from putting everything in one giant context. Those
are architectural problems.

---

### 2. Server Components (RSC) ✅

**What.** Components that run **only on the server**, never ship to the client, and can be
`async`. They render to a serialized description (the RSC payload) that the client reconciles
into the tree.

**The boundary model — this is the part people get wrong:**

```
Server Component (default)
  ├── can: await data, read the filesystem, use secrets, import heavy libs (0 client cost)
  ├── cannot: useState, useEffect, event handlers, browser APIs, Context providers
  └── renders → Client Component ("use client")
        ├── can: everything React has always done
        └── can render Server Components ONLY as children/props, not by importing them
```

**Key rules:**

1. **`"use client"` marks a boundary, not a file.** Everything imported _by_ a `"use client"`
   file becomes part of the client bundle, transitively. One misplaced directive at the top of
   your layout ships your whole app to the browser.
2. **Push `"use client"` down the tree.** Make the leaf interactive, not the page.
3. **Server Components can be passed as `children` to Client Components.** This is the escape
   hatch that makes the model workable:

```tsx
// ✅ ClientLayout is interactive, but ServerContent still renders on the server
// and never enters the client bundle
<ClientSidebar>
  <ServerContent /> {/* rendered on the server, passed as an already-rendered child */}
</ClientSidebar>
```

4. **Props crossing the boundary must be serializable.** Plain objects, arrays, primitives,
   Date, Map, Set, Promises, and Server Functions. **Not** functions, class instances, or
   Symbols.
5. **`server-only` and `client-only`** ✅ — install these packages and import them at the top of
   modules that must never cross. You get a build error instead of a leaked API key.

```ts
import "server-only"; // build fails if a Client Component imports this file
export const db = createClient(process.env.DATABASE_URL!);
```

**Why this matters more than it looks.** RSC removes the client-server waterfall entirely. The
classic SPA pattern — render shell → `useEffect` → fetch → render spinner → fetch again for the
nested thing — is three round trips before the user sees content. RSC does it in zero: the data
is already in the first response.

**When NOT to use RSC:**

- Highly interactive apps with little server data (design tools, editors, games). The overhead
  isn't worth it; a client-rendered SPA is the correct choice.
- Static content sites — SSG is simpler.
- When your team doesn't have server infrastructure or the operational appetite for it.
- Existing SPAs where the migration cost exceeds the benefit. Incremental adoption is possible
  but not free.

---

### 3. Suspense & Streaming ✅

**What.** `<Suspense>` declares a loading boundary. When a child suspends (throws a promise / is
an async Server Component / uses `use()`), React shows the fallback and streams the real content
in when it resolves.

**Why.** It converts "the whole page waits for the slowest query" into "each section appears when
ready." This is the single biggest TTFB/LCP lever in a server-rendered app.

```tsx
export default function Page() {
  return (
    <>
      <Header /> {/* instant — no data */}
      <Suspense fallback={<FeedSkeleton />}>
        <Feed /> {/* slow query — streams in */}
      </Suspense>
      <Suspense fallback={<SidebarSkeleton />}>
        <Recommendations /> {/* independent, streams in parallel */}
      </Suspense>
    </>
  );
}
```

**Boundary placement is the whole skill:**

- **Too high** (one boundary around everything) → you've reinvented a full-page spinner.
- **Too low** (a boundary per row) → layout jitter and a chaotic loading experience.
- **Right** → one boundary per independently-loading, visually-coherent region.

**Avoid the sequential-await trap.** Two `await`s in the same component are a waterfall:

```tsx
// ❌ 200ms + 300ms = 500ms
const user = await getUser(id);
const posts = await getPosts(id);

// ✅ 300ms — start both, then await
const [user, posts] = await Promise.all([getUser(id), getPosts(id)]);

// ✅✅ Better still: don't await at the top at all. Pass promises down and let each
// Suspense boundary resolve its own, so the shell renders immediately.
const userPromise = getUser(id); // no await
const postsPromise = getPosts(id);
return (
  <>
    <Suspense fallback={<UserSkeleton />}>
      <User promise={userPromise} />
    </Suspense>
    <Suspense fallback={<PostsSkeleton />}>
      <Posts promise={postsPromise} />
    </Suspense>
  </>
);
```

**`use()`** ✅ (React 19) — read a promise or context inside a component. Unlike hooks, it _can_
be called conditionally and inside loops:

```tsx
"use client";
function Posts({ promise }: { promise: Promise<Post[]> }) {
  const posts = use(promise); // suspends until resolved
  return (
    <ul>
      {posts.map((p) => (
        <li key={p.id}>{p.title}</li>
      ))}
    </ul>
  );
}
```

⚠️ Don't create the promise inside the rendering component — it would be recreated on every
render and never resolve stably. Create it in a Server Component (or a cache) and pass it down.

**Suspense is not a data-fetching library.** It's a coordination primitive. In a client-only app
you still need TanStack Query, a framework loader, or `use()` with a stable promise cache.

---

### 4. Concurrent Rendering & Transitions ✅

**The mental model:** React can start rendering, pause, do something more urgent, and resume.
Updates have priorities. Your job is to tell React which updates are urgent.

**`useTransition`** — mark an update as non-urgent so it can be interrupted:

```tsx
const [isPending, startTransition] = useTransition();

function onSearch(value: string) {
  setQuery(value); // urgent: the input must feel instant
  startTransition(() => {
    setResults(expensiveFilter(value)); // non-urgent: can be interrupted by more typing
  });
}
```

**React 19 addition:** `startTransition` now supports async functions, which is how Server
Actions integrate with pending states:

```tsx
startTransition(async () => {
  await submitForm(data); // isPending stays true across the await
  router.refresh();
});
```

**`useDeferredValue`** — same idea, but you don't control the update site (e.g. it comes from a
prop):

```tsx
const deferredQuery = useDeferredValue(query);
const isStale = query !== deferredQuery;
return (
  <div style={{ opacity: isStale ? 0.6 : 1 }}>
    <Results query={deferredQuery} />
  </div>
);
```

**Transitions vs debouncing** — a genuinely important distinction:

|                  | Debounce                                                 | Transition                                |
| ---------------- | -------------------------------------------------------- | ----------------------------------------- |
| Mechanism        | Delays _starting_ work by a fixed time                   | Starts immediately, yields to urgent work |
| Fast device      | Wastes the delay                                         | Feels instant                             |
| Slow device      | Fixed delay + slow render                                | Adapts automatically                      |
| Network requests | ✅ Still the right tool — debounce to avoid request spam | ❌ Doesn't reduce request count           |

**Rule:** debounce network calls, transition rendering work. They compose.

**⚠️ `useTransition` does not make slow code fast.** It makes slow rendering _interruptible_. If
your filter takes 400ms, it still takes 400ms — the input just stays responsive. Fix the
algorithm too.

---

### 5. `<Activity>` ✅ (React 19.2)

**What.** Render part of the tree in `hidden` mode: children stay mounted, effects unmount,
updates are deferred until React is idle. `visible` mode restores everything.

**Why.** Two high-value use cases:

1. **Preserve state on navigation.** Hide the previous route instead of unmounting it — scroll
   position, form input, and expanded state survive a back navigation.
2. **Pre-render likely-next content** at low priority, so data, CSS, and images are warm.

```tsx
<Activity mode={tab === "profile" ? "visible" : "hidden"}>
  <ProfilePanel /> {/* form state survives tab switches */}
</Activity>
```

**Tradeoff:** hidden subtrees still occupy memory and still hold their state. Don't wrap 50
routes in `<Activity>` — you'll trade CPU for a memory leak. Use it for the 2–3 destinations
users actually bounce between.

---

### 6. Optimistic UI ✅

**`useOptimistic`** — show the result before the server confirms it, and roll back automatically
on failure:

```tsx
"use client";
function Likes({ postId, initial }: { postId: string; initial: number }) {
  const [optimistic, addOptimistic] = useOptimistic(
    initial,
    (current, delta: number) => current + delta
  );

  async function onLike() {
    addOptimistic(1); // instant feedback
    await likePost(postId); // Server Action; on throw, React reverts automatically
  }

  return <button onClick={onLike}>❤️ {optimistic}</button>;
}
```

⚠️ `addOptimistic` must be called inside a transition or a form action — otherwise React has no
boundary at which to revert.

**When NOT to use optimistic UI:** operations where being wrong is expensive or alarming —
payments, irreversible deletes, anything where showing a false success creates real user harm.
Show a pending state instead.

---

### 7. Error Boundaries ✅

**What.** A component that catches render/lifecycle errors in its subtree and renders a fallback.
Still class-only in React core — use `react-error-boundary` (Kent C. Dodds) in practice.

**What they do NOT catch:** event handlers, async code (`setTimeout`, promises), SSR errors, and
errors thrown in the boundary itself. Handle those explicitly.

```tsx
import { ErrorBoundary } from "react-error-boundary";

<ErrorBoundary
  FallbackComponent={ErrorFallback}
  onError={(error, info) => reportToSentry(error, info)}
  onReset={() => queryClient.resetQueries()}
  resetKeys={[routeKey]} // auto-reset when the route changes
>
  <Feature />
</ErrorBoundary>;
```

**Placement strategy — three tiers:**

| Tier         | Fallback                                                                       |
| ------------ | ------------------------------------------------------------------------------ |
| Root         | Full-page "something went wrong" + reload + report ID                          |
| Route/layout | Keep nav and chrome; replace the content region                                |
| Widget       | Inline "couldn't load this section" + retry — the rest of the page still works |

React 19 added `onUncaughtError`, `onCaughtError`, and `onRecoverableError` root options for
centralized reporting.

**Anti-pattern:** one root boundary and nothing else. A failing analytics widget takes down the
checkout page.

---

### 8. Hooks — the rules that actually matter

**`useEffect` is the most misused API in React.** Read
[You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect) — it is the
single highest-value page on react.dev.

**Effects are for synchronizing with systems outside React.** That's it. Subscriptions, DOM
manipulation you can't do declaratively, non-React widgets, analytics on mount, WebSockets.

**Delete the effect when:**

| You're doing this                                               | Do this instead                                          |
| --------------------------------------------------------------- | -------------------------------------------------------- |
| Deriving state from props/state                                 | Compute during render. `const full = first + ' ' + last` |
| Resetting state when a prop changes                             | `key` prop to remount, or derive                         |
| Fetching data                                                   | Server Component, framework loader, or TanStack Query    |
| Handling a user event                                           | Put the logic in the event handler                       |
| Notifying a parent of a state change                            | Lift the state, or call the callback in the handler      |
| Expensive derivation                                            | Compute during render (Compiler memoizes) or `useMemo`   |
| Chaining state updates (`useEffect` → `setState` → `useEffect`) | Compute it all in one place                              |

```tsx
// ❌ Effect cascade: extra render, flash of wrong content, easy to desync
const [fullName, setFullName] = useState("");
useEffect(() => {
  setFullName(first + " " + last);
}, [first, last]);

// ✅ Just compute it
const fullName = first + " " + last;
```

**When you do need an effect, follow the shape:**

```tsx
useEffect(() => {
  const controller = new AbortController();
  subscribe(id, { signal: controller.signal });
  return () => controller.abort(); // ALWAYS clean up
}, [id]); // deps = every reactive value used inside
```

**Never suppress the deps lint rule.** `// eslint-disable-next-line react-hooks/exhaustive-deps`
is a bug marker. If the deps are wrong, the design is wrong. Fix it with a functional update, a
ref, or `useEffectEvent`.

**`useEffectEvent`** ✅ (React 19.2) — the intended fix for "I need the latest value but I don't
want to re-run the effect":

```tsx
function ChatRoom({ roomId, theme }) {
  const onConnected = useEffectEvent(() => {
    showNotification("Connected!", theme); // reads latest theme, non-reactive
  });

  useEffect(() => {
    const conn = createConnection(roomId);
    conn.on("connected", onConnected);
    conn.connect();
    return () => conn.disconnect();
  }, [roomId]); // ✅ theme is NOT a dep — changing the theme doesn't reconnect the socket
}
```

**`useSyncExternalStore`** ✅ — the correct way to subscribe to any external store (Zustand,
Redux, browser APIs) in a concurrent-safe way. If you're writing a store library or subscribing
to `matchMedia`/`navigator.onLine`, this is the primitive.

**`useLayoutEffect`** 🟡 — runs synchronously after DOM mutation, before paint. Use only for
measuring the DOM and applying a correction the user must never see (tooltip positioning). It
blocks paint and warns during SSR. Everything else uses `useEffect`.

**`useId`** ✅ — SSR-safe unique IDs for `aria-describedby`, label association. Never use
`Math.random()` for this; it hydration-mismatches.

**Note on 19.2:** the default `useId` prefix changed to `_r_` to be valid in
`view-transition-name` and XML names. If you were pattern-matching on `:r:` in tests, update.

---

### 9. Custom Hooks

**What makes a good custom hook:** it encapsulates _stateful logic_, has a clear single
responsibility, and returns a stable, minimal API.

```tsx
// A well-shaped custom hook: named return, handles cleanup, SSR-safe
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", cb);
      return () => mql.removeEventListener("change", cb);
    },
    [query]
  );

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches, // client snapshot
    () => false // server snapshot — avoids hydration mismatch
  );
}
```

**Rules:**

- ✅ Return an object for 3+ values (named, extensible); a tuple for exactly 2 where the
  ordering is conventional (`[value, setValue]`).
- ✅ Return a cleanup/unsubscribe function where relevant.
- ⚠️ Don't extract a hook just because a component is long. A hook used once that isn't reusable
  logic is indirection, not abstraction.
- ⛔ Don't build "god hooks" (`useDashboard()` returning 20 values). They re-render everything.

---

### 10. Composition Patterns

**Compound components** ✅ — the dominant pattern for design systems (Radix, shadcn/ui, Ariakit).
Related components share implicit state via context:

```tsx
<Tabs defaultValue="account">
  <Tabs.List>
    <Tabs.Trigger value="account">Account</Tabs.Trigger>
    <Tabs.Trigger value="password">Password</Tabs.Trigger>
  </Tabs.List>
  <Tabs.Content value="account">
    <AccountForm />
  </Tabs.Content>
</Tabs>
```

Why it wins: consumers control layout and markup; you don't need a prop for every conceivable
variation; adding a feature doesn't mean adding a prop.

**`asChild` / Slot** ✅ — merge your component's behavior onto a child element rather than
rendering a wrapper. This is Radix's answer to polymorphic `as` props and it's cleaner:

```tsx
<Button asChild>
  <Link href="/about">About</Link>
</Button>
// Renders one <a> with Button's styles, props, and behavior merged in — no extra DOM node
```

**Children as a slot** ✅ — the simplest fix for prop drilling and the key RSC pattern:

```tsx
// ❌ Provider re-renders → Layout re-renders → everything re-renders
<Provider>
  <Layout>
    <Page />
  </Layout>
</Provider>;

// ✅ children is created in the parent scope; Provider re-rendering doesn't re-render it
function App({ children }) {
  return <Provider>{children}</Provider>;
}
```

**⚠️ Legacy patterns and their modern replacements:**

| Pattern                     | Status | Replacement                                                                                   |
| --------------------------- | ------ | --------------------------------------------------------------------------------------------- |
| Higher-Order Components     | ⚠️     | Custom hooks. HOCs remain fine for cross-cutting wrappers (`withAuth`)                        |
| Render props                | ⚠️     | Custom hooks. Still correct for "the parent controls rendering" (virtualizers, `<Downshift>`) |
| `forwardRef`                | ⚠️     | React 19: `ref` is a normal prop                                                              |
| Class components            | ⛔     | Function components + hooks (except Error Boundaries)                                         |
| `defaultProps` on functions | ⛔     | Default parameters                                                                            |
| `PropTypes`                 | ⛔     | TypeScript                                                                                    |

---

### 11. Memoization — after the Compiler

**With the Compiler on, delete most manual memoization.** It is now noise that costs you
readability and (marginally) performance.

**Keep manual memoization for these specific cases:**

1. **Referential identity required by an external system** — a dependency of a `useEffect` that
   must not re-run, a key in a non-React cache.
2. **Genuinely expensive computation** where you can measure the difference (>10ms).
3. **Components the Compiler bailed out on** (check the ESLint rule / DevTools badge).
4. **You're not running the Compiler yet.**

**If you are memoizing manually, the rules:**

```tsx
// `memo` only works if ALL props are referentially stable. One inline object defeats it.
const Row = memo(function Row({ item, onSelect }) { ... });

// ❌ new object every render → memo is useless AND you pay the comparison cost
<Row item={item} style={{ color: 'red' }} onSelect={() => select(item.id)} />

// ✅ stable references
const style = useMemo(() => ({ color: 'red' }), []);
const onSelect = useCallback((id) => select(id), [select]);
```

**`useMemo` for referential stability of context values** — the classic real need:

```tsx
// ❌ new object every render → every consumer re-renders
<AuthContext.Provider value={{ user, login, logout }}>

// ✅
const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);
```

(The Compiler handles this one too, which is a big part of why context got less painful.)

---

## Best Practices

- ✅ Enable the React Compiler + `eslint-plugin-react-hooks` latest config.
- ✅ Server Components by default; `"use client"` at leaves.
- ✅ Fetch on the server. In client code, use TanStack Query — never `useEffect` + `fetch`.
- ✅ Model UI state as a discriminated union, not independent booleans.
- ✅ One Suspense boundary per independently-loading region.
- ✅ Error boundaries at three tiers (root / route / widget).
- ✅ `key` to reset component state, not an effect.
- ✅ Lift state only as far as it needs to go, then push it back down when you can.
- ✅ Colocate state with the component that uses it.
- ✅ Stable, meaningful `key`s from data IDs. Index keys only for static, never-reordered lists.
- ✅ Controlled inputs for validation-as-you-type; uncontrolled (`react-hook-form`) for large
  forms — it avoids a re-render per keystroke.

---

## Anti-patterns

| Anti-pattern                                     | Why it hurts                                                      | Fix                                        |
| ------------------------------------------------ | ----------------------------------------------------------------- | ------------------------------------------ |
| ⛔ `useEffect` for data fetching                 | Waterfalls, races, no cache, no dedup, double-fetch in StrictMode | Server Component / TanStack Query          |
| ⛔ Deriving state into `useState` + `useEffect`  | Extra render, flash of stale content, desync                      | Compute during render                      |
| ⛔ Suppressing `exhaustive-deps`                 | Stale closures — the bug is real                                  | Functional update / ref / `useEffectEvent` |
| ⛔ Index as key in a reorderable list            | State attaches to the wrong item; inputs swap values              | Stable ID                                  |
| ⛔ Mutating state directly                       | React can't detect the change; breaks the Compiler                | New object/array                           |
| ⛔ One giant context for all app state           | Every consumer re-renders on any change                           | Split by update frequency, or use a store  |
| ⛔ `"use client"` at the top of a layout         | Ships the entire subtree to the browser                           | Push to leaves                             |
| ⛔ Defining a component inside another component | New type every render → full unmount/remount, state loss          | Move it out                                |
| ⚠️ Prop drilling 5+ levels                       | Fragile, noisy                                                    | `children` composition first, then context |
| ⚠️ `useState` for server data                    | Two sources of truth, stale data, manual invalidation             | Server state library                       |
| ⚠️ Barrel-importing an icon library              | 300KB for 3 icons                                                 | Direct imports / `optimizePackageImports`  |
| ⚠️ Wrapping everything in `memo` "just in case"  | Costs comparison + memory, usually no benefit                     | Measure; let the Compiler decide           |

**The nested-component anti-pattern deserves emphasis** because it's subtle and severe:

```tsx
// ❌ `Inner` is a NEW function type on every render of Outer.
// React unmounts and remounts it every time — losing all state and refiring all effects.
function Outer() {
  function Inner() {
    return <input />;
  } // input loses focus & value on every Outer render
  return <Inner />;
}
```

---

## Architecture

**Feature-first, not type-first.** Full treatment in [11 — Architecture](./11-architecture.md).

```
src/
  app/                          # routes only — thin, delegate immediately
  features/
    checkout/
      components/               # feature-private components
      hooks/
      api/                      # queries, mutations, server actions
      lib/                      # pure domain logic — unit-testable
      types.ts
      index.ts                  # the ONLY public surface of this feature
  components/
    ui/                         # design system primitives (shadcn/ui lives here)
  lib/                          # genuinely shared, framework-agnostic utilities
  hooks/                        # genuinely shared hooks
```

**The rule that makes this work:** features may import from `components/ui`, `lib`, and `hooks`.
Features may **not** import from each other's internals — only through `index.ts`. Enforce it,
don't just document it:

```js
// eslint.config.js
'import/no-restricted-paths': ['error', {
  zones: [{
    target: './src/features/*/!(index.ts)',
    from: './src/features',
    message: 'Import from the feature root (index.ts), not internals',
  }],
}],
```

**Component sizing heuristics** (guidelines, not laws):

- A component doing data fetching + business logic + presentation is doing three jobs.
- If you need to scroll to understand it, split it.
- 5+ `useState` calls in one component usually means it wants a `useReducer` or a state machine.
- More than ~7 props is a signal that composition would serve better than configuration.

**The container/presentational split is ⚠️ largely obsolete as a mechanical rule** (Dan Abramov
retracted it), but it survives in a better form: **separate the thing that knows about data from
the thing that knows about pixels** — which RSC makes structural rather than conventional.

---

## Performance

Detailed treatment in [08 — Performance](./08-performance.md). React-specific levers ranked:

1. **Eliminate data waterfalls.** Parallelize, hoist fetches to the server, prefetch on hover.
   Usually worth seconds.
2. **Reduce client bundle.** Push `"use client"` down; `next/dynamic` for heavy widgets;
   direct-import icons.
3. **Virtualize long lists.** TanStack Virtual for anything over ~100 rows.
4. **Enable the Compiler.** Removes most unnecessary re-renders for free.
5. **Split contexts** by update frequency.
6. **Transitions** for expensive derived rendering.
7. **Then** micro-optimize.

**Profiling workflow:**

- React DevTools **Profiler** → record an interaction → look at the flamegraph. The "why did this
  render" tooltip requires "Record why each component rendered" in settings.
- The **Components** panel shows a `✨` badge on Compiler-memoized components.
- Chrome DevTools **Performance** panel for the real story — React's own numbers exclude browser
  layout/paint costs.
- `<Profiler>` component for programmatic measurement in production.

**Rule: measure before and after.** Most "optimizations" in React PRs are unmeasured and some
are net negative.

---

## Security

- **JSX auto-escapes** interpolated values. `{userInput}` is safe.
- **`dangerouslySetInnerHTML` is the main React XSS vector.** Sanitize with DOMPurify, or better,
  render markdown to a safe AST. Best: brand the type so raw strings can't be passed
  (see [02](./02-typescript.md)).
- **`href={userInput}`** allows `javascript:` URLs. Validate the protocol allowlist.
- **RSC props are serialized and sent to the client.** Anything you pass to a Client Component is
  visible in the payload. Never pass a full user record with a password hash — select fields
  explicitly.
- **`server-only`** on any module touching secrets.
- **Server Actions are public HTTP endpoints.** Every one needs its own authn + authz + input
  validation. See [09 — Security](./09-security.md).

---

## Accessibility

- Use semantic elements. `<div onClick>` is not a button — no keyboard, no role, no focus.
- **Announce route changes** — SPAs break the screen reader's page-change announcement. Use a
  live region and move focus to the main heading.
- **Manage focus in dialogs**: trap it, restore it on close, `Escape` to dismiss. Use Radix or
  React Aria rather than hand-rolling — this is where hand-rolled components fail hardest.
- **Announce async state.** A spinner is invisible to a screen reader. Wrap it in
  `role="status"` / `aria-live="polite"`.
- `useId` for label/`aria-describedby` associations.
- Respect `prefers-reduced-motion` in every animation.

Full treatment: [12 — Accessibility](./12-accessibility.md).

---

## Examples

**Data flow in a modern App Router page:**

```tsx
// app/dashboard/page.tsx — Server Component, no "use client"
import { Suspense } from "react";

export default async function DashboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; // Next 15+: params is a Promise

  // Start both — do NOT await here; let each boundary resolve independently
  const statsPromise = getStats(id);
  const activityPromise = getActivity(id);

  return (
    <main>
      <h1>Dashboard</h1>
      <Suspense fallback={<StatsSkeleton />}>
        <Stats promise={statsPromise} />
      </Suspense>
      <Suspense fallback={<ActivitySkeleton />}>
        <Activity promise={activityPromise} />
      </Suspense>
    </main>
  );
}

// Server Component — awaits its own data, streams in when ready
async function Stats({ promise }: { promise: Promise<Stat[]> }) {
  const stats = await promise;
  return <StatGrid stats={stats} />; // StatGrid can be a Client Component
}
```

**A form with a Server Action, optimistic UI, and progressive enhancement:**

```tsx
// app/todos/actions.ts
"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";

const Schema = z.object({ title: z.string().min(1).max(200) });

export async function addTodo(prevState: unknown, formData: FormData) {
  const session = await auth(); // 1. authn — ALWAYS
  if (!session) return { error: "Unauthorized" };

  const parsed = Schema.safeParse(Object.fromEntries(formData)); // 2. validate
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  await db.todo.create({ data: { ...parsed.data, userId: session.user.id } }); // 3. scope to user
  revalidatePath("/todos");
  return { error: null };
}
```

```tsx
// app/todos/todo-form.tsx
"use client";
import { useActionState, useOptimistic } from "react";
import { useFormStatus } from "react-dom";

function Submit() {
  const { pending } = useFormStatus(); // must be in a CHILD of <form>
  return <button disabled={pending}>{pending ? "Adding…" : "Add"}</button>;
}

export function TodoForm({ todos }: { todos: Todo[] }) {
  const [state, formAction] = useActionState(addTodo, { error: null });
  const [optimistic, addOptimistic] = useOptimistic(todos, (list, title: string) => [
    ...list,
    { id: "temp", title, pending: true },
  ]);

  return (
    <>
      <form
        action={async (fd) => {
          addOptimistic(fd.get("title") as string);
          await formAction(fd);
        }}
      >
        <input name="title" required />
        <Submit />
        {state.error && <p role="alert">{state.error}</p>}
      </form>
      <ul>
        {optimistic.map((t) => (
          <li key={t.id} style={{ opacity: t.pending ? 0.5 : 1 }}>
            {t.title}
          </li>
        ))}
      </ul>
    </>
  );
}
```

This form works **without JavaScript** — that's the point of the `action` prop. It progressively
enhances to optimistic UI when JS loads.

---

## Production Example

**shadcn/ui** — the most influential React component distribution model of the last few years.
It is not a dependency; it's a CLI that copies source into your repo. You own it, you can edit
it, and there is no version-upgrade treadmill or `!important` override war. Built on **Radix UI**
primitives (accessibility, focus management, keyboard) + **Tailwind** (styling) + **CVA**
(variants). This repository uses exactly this stack.

The pattern worth stealing: _separate behavior (Radix, unstyled, accessible) from appearance
(your Tailwind classes)_. It means design changes never touch a11y code and vice versa.

**Vercel's Next.js codebase and the `app/` examples** demonstrate the `"use client"` leaf
discipline better than any tutorial. Read `vercel/commerce` and the Next.js `examples/` directory
to see boundary placement in real code.

**Meta's React Compiler rollout** is the strongest production data point: deployed across
Facebook and Instagram web before v1.0, with the published improvements above and — importantly
— neutral memory usage. That last number is why the "auto-memoization will bloat memory"
objection didn't hold.

---

## Interview Notes

**Q: What problem do Server Components solve?**
Strong: eliminates client-server waterfalls and removes code from the bundle entirely (a heavy
markdown or date library used only on the server costs the client 0 KB). Weak answers say "SSR
but better" — that misses that SSR still ships the component's JS for hydration.

**Q: When does the React Compiler bail out?**
When a component violates the Rules of React — mutation during render, side effects in render,
conditional hooks. Follow up: how do you find out? The ESLint plugin and the DevTools memo badge.

**Q: `useMemo` vs `useCallback` vs `memo`?**
`useMemo` caches a value, `useCallback` caches a function reference, `memo` skips a re-render
when props are shallow-equal. Strong answer adds: all three are largely unnecessary with the
Compiler, and `memo` is defeated by any inline object/function prop.

**Q: Why does React need `key`?**
Reconciliation identity. Without stable keys, React matches by position, so reordering
reassociates state with the wrong item. Concrete symptom: checkbox states swap when you sort a
list.

**Q: What does `useEffect`'s cleanup function actually do, and when does it run?**
Before the next effect run and on unmount. In StrictMode dev, React mounts→unmounts→remounts to
surface missing cleanup. That double-invocation is a feature; if it breaks your code, your
cleanup is wrong.

**Q: `useTransition` vs debounce?**
See the table above. The key insight: transitions adapt to device speed, debounce is a fixed
delay. Debounce network calls, transition renders.

**Q: How do you prevent a context from re-rendering everything?**
Split contexts by update frequency; memoize the value object; separate state from dispatch into
two contexts (dispatch is stable, so dispatch-only consumers never re-render); or use an external
store with `useSyncExternalStore` for selector-based subscriptions.

**Q: What can't error boundaries catch?**
Event handlers, async code, SSR, and errors in the boundary itself.

**Q: Why is defining a component inside another component a bug?**
New function identity each render → different element type → React unmounts and remounts the
whole subtree, destroying state and refiring effects.

---

## Checklist

**Correctness**

- [ ] No `useEffect` for data fetching
- [ ] No derived state stored in `useState`
- [ ] `exhaustive-deps` never suppressed
- [ ] Every effect has a cleanup where needed
- [ ] Stable data-derived `key`s
- [ ] No component definitions inside components
- [ ] Error boundaries at root, route, and widget tiers

**RSC / Next.js**

- [ ] `"use client"` only at interactive leaves
- [ ] `server-only` imported in secret-touching modules
- [ ] No sensitive fields passed as props across the RSC boundary
- [ ] Every Server Action does authn + authz + validation
- [ ] No sequential `await`s where `Promise.all` would do

**Performance**

- [ ] React Compiler enabled; ESLint reports zero bailouts on hot paths
- [ ] Suspense boundaries per independent region
- [ ] Long lists virtualized
- [ ] Heavy client-only components dynamically imported
- [ ] Contexts split by update frequency
- [ ] Profiled before and after any optimization

**Accessibility**

- [ ] Semantic elements, not `div` + `onClick`
- [ ] Route changes announced; focus moved
- [ ] Dialogs trap and restore focus
- [ ] Async state in a live region
- [ ] `prefers-reduced-motion` respected

---

## References

**Official**

- [react.dev](https://react.dev/) — the rewritten docs; treat as the source of truth
- [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect) ← read this
- [React 19 release](https://react.dev/blog/2024/12/05/react-19)
- [React 19.2](https://react.dev/blog/2025/10/01/react-19-2)
- [React Compiler v1.0](https://react.dev/blog/2025/10/07/react-compiler-1)
- [React Compiler docs](https://react.dev/learn/react-compiler)
- [`<Activity>`](https://react.dev/reference/react/Activity) · [`useEffectEvent`](https://react.dev/reference/react/useEffectEvent) · [`<ViewTransition>`](https://react.dev/reference/react/ViewTransition)
- [React Conf 2025 Recap](https://react.dev/blog/2025/10/16/react-conf-2025-recap)
- [Rules of React](https://react.dev/reference/rules)

**RFCs & Design Docs**

- [React Server Components RFC](https://github.com/reactjs/rfcs/blob/main/text/0188-server-components.md)
- [reactwg/server-components discussions](https://github.com/reactwg/server-components/discussions)
- [reactwg/react-compiler discussions](https://github.com/reactwg/react-compiler/discussions)

**Maintainers & Practitioners**

- [Dan Abramov — overreacted.io](https://overreacted.io/) — [A Complete Guide to useEffect](https://overreacted.io/a-complete-guide-to-useeffect/) is still the best deep dive
- [Kent C. Dodds](https://kentcdodds.com/blog) — [State Colocation](https://kentcdodds.com/blog/state-colocation-will-make-your-react-app-faster), [Application State Management](https://kentcdodds.com/blog/application-state-management-with-react)
- [Josh Comeau](https://www.joshwcomeau.com/) — [Interactive Guide to React Rendering](https://www.joshwcomeau.com/react/why-react-re-renders/)
- [TkDodo](https://tkdodo.eu/blog/) — the definitive practical writing on React data/state
- [Sebastian Markbåge — RSC talks](https://www.youtube.com/watch?v=TQQPAU21ZUw)

**Libraries**

- [react-error-boundary](https://github.com/bvaughn/react-error-boundary)
- [Radix UI](https://www.radix-ui.com/) · [shadcn/ui](https://ui.shadcn.com/) · [React Aria](https://react-spectrum.adobe.com/react-aria/)
