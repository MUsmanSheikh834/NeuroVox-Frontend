# 01 — JavaScript

> Execution model, memory, async, modules, and the parts of the language that actually decide
> whether your application is fast, correct, and debuggable.

**Status:** Fundamentals — slow-changing. Verified July 2026.

---

## Overview

JavaScript in 2026 is a stable, mature language. The interesting questions are no longer
"which syntax" but "what does the engine actually do," because that is what determines
whether your interaction is under 200ms and whether your tab leaks 400MB over a session.

Three things changed materially in the last few years and are worth knowing:

- **Explicit resource management** (`using` / `await using`) ✅ — deterministic cleanup landed
  in engines and TypeScript 5.2+. This is the closest JS has to RAII.
- **`Promise.withResolvers()`** ✅ — the deferred pattern is now built in.
- **`Array.prototype.at/findLast/toSorted/toReversed/with`** ✅ — non-mutating array methods are
  Baseline. `toSorted()` should now be your default over `[...arr].sort()`.
- **Temporal** 🧪→✅ — shipping across engines; `Date` remains the thing you work around. Use
  Temporal where available, otherwise `date-fns` (tree-shakeable) over Moment (⛔).

What has _not_ changed: the event loop, closures, prototypes, and the garbage collector. Those
are the load-bearing concepts.

---

## Core Concepts

### 1. Execution Context & the Scope Chain

**What.** Every time a function is invoked, the engine creates an execution context containing
a _variable environment_ (its own bindings), a _lexical environment_ (a reference to the
enclosing scope), and a `this` binding. These contexts stack.

**Why it matters.** This is the mechanism behind closures, hoisting, TDZ errors, and every
"why is `this` undefined" bug you have ever debugged.

**Key details:**

- `var` declarations are hoisted and initialized to `undefined`. `let`/`const` are hoisted but
  **not initialized** — the window between hoisting and initialization is the **Temporal Dead
  Zone (TDZ)**. Accessing them there throws `ReferenceError`, which is a feature: it catches
  real bugs.
- Function declarations are fully hoisted. Function _expressions_ are not.
- `this` in a normal function is determined at **call time**. In an arrow function it is
  captured **lexically at definition time** and can never be rebound — `call`/`apply`/`bind`
  are silently ignored on arrows.

**Tradeoffs.** Arrow functions in class fields (`handleClick = () => {}`) bind `this` correctly
but create a new function per instance rather than one shared on the prototype. For a component
rendered 10,000 times this is measurable; for the other 99% of code it is not. Do not
prematurely optimize this.

**Common mistakes:**

- Using an arrow function as an object method and expecting `this` to be the object. It is not —
  it's the enclosing scope's `this`.
- Assuming `var` in a loop creates per-iteration bindings. It does not; `let` does.

```js
// Classic: var shares one binding, let creates one per iteration
for (var i = 0; i < 3; i++) setTimeout(() => console.log(i)); // 3 3 3
for (let i = 0; i < 3; i++) setTimeout(() => console.log(i)); // 0 1 2
```

---

### 2. The Event Loop, Microtasks, and Macrotasks

**What.** JavaScript runs on a single thread with a task queue. The loop is:

```
while (true) {
  task = macrotaskQueue.shift()      // ONE macrotask
  run(task)
  drain(microtaskQueue)              // ALL microtasks, including ones added during draining
  if (renderOpportunity) {
    runAnimationFrameCallbacks()     // requestAnimationFrame
    style() → layout() → paint()
  }
}
```

**Macrotasks:** `setTimeout`, `setInterval`, I/O, UI events (click, input), `MessageChannel`,
`postMessage`.
**Microtasks:** promise reactions (`.then`/`await` continuations), `queueMicrotask`,
`MutationObserver` callbacks.

**The critical rule:** the microtask queue is drained **completely** after each macrotask,
_before_ the browser gets a chance to render. A microtask that schedules another microtask
starves rendering indefinitely.

```js
// This freezes the tab forever. No render will ever happen.
function starve() {
  queueMicrotask(starve);
}
starve();
```

**Why it matters.** This is the whole explanation for INP (Interaction to Next Paint). A long
task blocks the loop; the browser cannot paint; the user sees a frozen UI. Every performance
technique — `scheduler.yield()`, `startTransition`, chunking, Web Workers — is about not
holding the loop.

**When to use what:**

| Need                                       | Use                                        | Why                                                           |
| ------------------------------------------ | ------------------------------------------ | ------------------------------------------------------------- |
| Yield to let the browser paint             | `await scheduler.yield()` ✅               | Yields but keeps priority; Baseline in Chromium, polyfillable |
| Yield with fallback                        | `await new Promise(r => setTimeout(r, 0))` | Universal, but goes to back of macrotask queue                |
| Run after current sync code, before paint  | `queueMicrotask()`                         | Ordering, not yielding                                        |
| Run before next paint                      | `requestAnimationFrame()`                  | Visual updates, animation                                     |
| Run when the browser is idle               | `requestIdleCallback()` 🟡                 | Non-urgent work; not supported in Safari, needs fallback      |
| Move CPU work off the main thread entirely | **Web Worker** ✅                          | The only real answer for heavy compute                        |

**Ordering example — know this cold:**

```js
console.log("1: sync");
setTimeout(() => console.log("5: macrotask"), 0);
Promise.resolve().then(() => console.log("3: microtask"));
queueMicrotask(() => console.log("4: microtask"));
console.log("2: sync");
// 1 → 2 → 3 → 4 → 5
```

**Common mistakes:**

- Believing `setTimeout(fn, 0)` runs "immediately." It runs after the current task _and_ the
  entire microtask queue, and is clamped to ≥4ms after 5 nested timers.
- Chunking work with `await Promise.resolve()` in a loop and expecting the UI to update. It
  won't — those are microtasks. You need a macrotask or `scheduler.yield()`.
- Doing heavy JSON parsing / sorting / crypto on the main thread. Move it to a Worker.

---

### 3. Closures

**What.** A closure is a function together with a reference to the lexical environment it was
created in. The environment stays alive as long as the function does.

**Why.** Closures are how you get encapsulation, memoization, partial application, module
privacy, and every custom React hook.

**Tradeoffs.** Closures keep their entire enclosing scope reachable, which means they are the
number-one accidental memory-leak vector in long-lived applications.

```js
function leaky() {
  const bigBuffer = new ArrayBuffer(100 * 1024 * 1024); // 100MB
  const id = Math.random();
  // This closure keeps `bigBuffer` alive because it shares the same environment record,
  // even though it never references it. Engines optimize some of this, but not reliably
  // across all shapes.
  return () => id;
}

function fixed() {
  const bigBuffer = new ArrayBuffer(100 * 1024 * 1024);
  const id = Math.random();
  bigBuffer; // used and done
  return () => id; // capture only what you need — extract to a narrow scope if unsure
}
```

**Production pattern — stale closures in React.** The single most common closure bug in modern
frontend code:

```jsx
// BROKEN: `count` is captured once, at mount, and is forever 0
useEffect(() => {
  const id = setInterval(() => setCount(count + 1), 1000);
  return () => clearInterval(id);
}, []);

// FIX 1 — functional update, no capture needed
useEffect(() => {
  const id = setInterval(() => setCount((c) => c + 1), 1000);
  return () => clearInterval(id);
}, []);

// FIX 2 — React 19.2+: useEffectEvent for "read latest, don't re-subscribe"
const onTick = useEffectEvent(() => setCount(count + 1));
useEffect(() => {
  const id = setInterval(onTick, 1000);
  return () => clearInterval(id);
}, []);
```

---

### 4. Prototypes & the Object Model

**What.** Every object has a hidden `[[Prototype]]` link. Property lookup walks the chain until
it finds the key or hits `null`. `class` is syntax over this — not a different mechanism.

**Why it still matters in 2026:** you rarely write prototype code, but you constantly debug it —
`instanceof` across realms/iframes, subclassing built-ins, `Object.create(null)` dictionaries,
library internals, and prototype-pollution security bugs.

**Practical rules:**

- Use `class`. Do not hand-roll prototype chains.
- Use `Object.create(null)` (or a `Map`) for dictionaries built from untrusted keys — a plain
  `{}` inherits `__proto__`, `toString`, `constructor`, which is both a correctness bug and a
  **prototype-pollution** attack surface.
- Prefer `Object.hasOwn(obj, key)` ✅ over `obj.hasOwnProperty(key)` (breaks on null-prototype
  objects) and over `key in obj` (walks the chain).
- Never mutate built-in prototypes. It breaks other code, defeats engine optimizations, and is
  how `Array.prototype.smoosh` became a famous incident.

```js
// Prototype pollution: a real, common vulnerability class
const merge = (target, source) => {
  for (const key in source) {
    if (typeof source[key] === "object") merge((target[key] ??= {}), source[key]);
    else target[key] = source[key];
  }
};
merge({}, JSON.parse('{"__proto__": {"isAdmin": true}}'));
({}).isAdmin; // true — every object in the process is now compromised

// Guard: reject dangerous keys, or use a null-prototype accumulator
const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);
```

---

### 5. Memory Management

**What.** V8 uses a generational, mark-and-sweep GC. Objects reachable from a root (globals,
the current call stack, active closures) survive. Everything else is collected.

**Why.** SPAs and long-lived dashboards run for hours. A 2MB-per-navigation leak is invisible in
dev and fatal in production.

**The five leak sources, in order of how often they actually happen:**

| #   | Leak                                                                                      | Fix                                                             |
| --- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 1   | Event listeners not removed                                                               | Always return a cleanup from `useEffect`; use `AbortController` |
| 2   | Timers / intervals not cleared                                                            | `clearInterval` in cleanup                                      |
| 3   | Detached DOM held by a JS reference                                                       | Null out refs; don't cache DOM nodes in module scope            |
| 4   | Unbounded caches / arrays growing forever                                                 | LRU cap, or `WeakMap`/`WeakRef`                                 |
| 5   | Observers (`IntersectionObserver`, `ResizeObserver`, `MutationObserver`) not disconnected | `.disconnect()` in cleanup                                      |

**`AbortController` is the modern universal cleanup primitive** ✅ — one signal cancels fetches,
listeners, and streams together:

```js
const controller = new AbortController();
const { signal } = controller;

window.addEventListener("resize", onResize, { signal }); // auto-removed on abort
element.addEventListener("click", onClick, { signal });
fetch("/api/data", { signal });

controller.abort(); // cleans up all three
```

**`WeakMap` / `WeakSet` / `WeakRef` / `FinalizationRegistry`:**

- `WeakMap` ✅ — associate metadata with an object without preventing its collection. Correct for
  caches keyed by DOM nodes or component instances.
- `WeakRef` / `FinalizationRegistry` 🟡 — real but sharp. GC timing is non-deterministic; never
  put required logic in a finalizer. Reserve for library authors.

**How to actually find a leak:**

1. Chrome DevTools → Memory → **Allocation instrumentation on timeline**.
2. Perform the suspect interaction (open/close a modal) 10 times.
3. Force GC (trash icon), take a heap snapshot.
4. Repeat, take a second snapshot, and use **Comparison** view.
5. Sort by `Delta`. Look for `Detached HTMLDivElement` and growing object counts. Follow the
   **Retainers** panel to find what's holding the reference.

---

### 6. Async Patterns

**Rules that hold up in production:**

- **`async/await` is the default.** Raw `.then()` chains are ⚠️ legacy for application code;
  still fine inside library internals and for fire-and-forget.
- **Never `await` in a loop when the iterations are independent.** That is a serial waterfall.

```js
// BAD: N sequential round trips
for (const id of ids) results.push(await fetchUser(id));

// GOOD: parallel
const results = await Promise.all(ids.map(fetchUser));

// BETTER at scale: bounded concurrency — 500 parallel requests will get you rate-limited
// and will exhaust the browser's 6-connection-per-origin limit anyway.
async function pMap(items, fn, concurrency = 8) {
  const results = new Array(items.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (cursor < items.length) {
        const i = cursor++;
        results[i] = await fn(items[i], i);
      }
    })
  );
  return results;
}
```

**Choosing a combinator:**

| Combinator           | Resolves when     | Rejects when                  | Use for                                                               |
| -------------------- | ----------------- | ----------------------------- | --------------------------------------------------------------------- |
| `Promise.all`        | all fulfil        | **any** rejects (fail-fast)   | All-or-nothing: parallel fetches you need together                    |
| `Promise.allSettled` | all settle        | never                         | Independent work where partial success is fine — analytics, batch ops |
| `Promise.race`       | first settles     | first settles (if rejection)  | Timeouts, first-response-wins                                         |
| `Promise.any`        | first **fulfils** | all reject (`AggregateError`) | Fallback mirrors, redundant endpoints                                 |

**`Promise.withResolvers()`** ✅ — replaces the manual deferred pattern:

```js
const { promise, resolve, reject } = Promise.withResolvers();
socket.once("ready", resolve);
socket.once("error", reject);
await promise;
```

**Async iterators for streams** ✅ — this is how you consume streaming LLM responses, SSE, and
chunked APIs:

```js
async function* readLines(response) {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += value;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) yield line;
    }
    if (buffer) yield buffer;
  } finally {
    reader.releaseLock();
  }
}

for await (const line of readLines(res)) {
  /* ... */
}
```

**Cancellation with timeout** — `AbortSignal.timeout()` ✅ and `AbortSignal.any()` ✅:

```js
const signal = AbortSignal.any([
  AbortSignal.timeout(5000), // hard 5s ceiling
  userCancelController.signal, // user pressed Cancel
]);
await fetch(url, { signal });
```

**Anti-patterns:**

- ⛔ The explicit-promise-construction antipattern: `new Promise(res => asyncFn().then(res))`.
  Just return `asyncFn()`.
- ⛔ `async` executor in `new Promise(async (res) => ...)` — thrown errors are swallowed.
- ⛔ Floating promises. An un-awaited, un-caught promise becomes an unhandled rejection. Enable
  `@typescript-eslint/no-floating-promises`. If you genuinely mean fire-and-forget, mark it:
  `void doThing().catch(reportError)`.

---

### 7. Error Handling

**Principles:**

1. **Throw `Error` instances, never strings.** Only `Error` carries a stack.
2. **Preserve the cause.** `throw new AppError('Failed to load user', { cause: err })` ✅ —
   supported everywhere, and DevTools renders the chain.
3. **Use `AggregateError`** when multiple operations fail (`Promise.any`, batch validation).
4. **Handle at the boundary, not everywhere.** Catch where you can _do something_: retry,
   fall back, or show UX. A `try/catch` that only re-throws is noise.
5. **Distinguish expected from exceptional.** A 404 on a user-typed URL is expected — model it
   as a return value (`Result`-ish), not an exception. A failed DB connection is exceptional.

```js
// A typed error hierarchy that survives logs and serialization
class AppError extends Error {
  constructor(message, { code, status = 500, cause, context } = {}) {
    super(message, { cause });
    this.name = new.target.name; // correct subclass name
    this.code = code;
    this.status = status;
    this.context = context; // structured, for the logger
    Error.captureStackTrace?.(this, new.target);
  }
}
class NotFoundError extends AppError {
  constructor(resource, id) {
    super(`${resource} ${id} not found`, { code: "NOT_FOUND", status: 404 });
  }
}
```

**Global handlers — always install these:**

```js
window.addEventListener("error", (e) => report(e.error ?? e.message));
window.addEventListener("unhandledrejection", (e) => report(e.reason));
```

**Common mistakes:**

- Swallowing errors: `catch (e) {}`. If you truly want to ignore, write the reason in a comment.
- `catch (e) { console.log(e) }` in production — no one reads the user's console.
- Losing context by re-throwing a fresh error without `cause`.
- Forgetting that `try/catch` does **not** catch errors thrown in an async callback scheduled
  from within the `try` block.

---

### 8. Functional Programming (the useful subset)

You do not need category theory. You need four things:

1. **Immutability by default.** Mutation is the root of most "why did this re-render / why is
   this stale" bugs. Use `toSorted()`, `toReversed()`, `with()`, `toSpliced()` ✅ instead of
   their mutating counterparts.
2. **Pure functions for logic.** Same input → same output, no side effects. Trivially testable,
   trivially memoizable, safe under React's concurrent rendering (which may call your render
   function twice).
3. **Composition over inheritance.** `pipe(a, b, c)` beats a five-level class hierarchy.
4. **Know the cost.** `map().filter().reduce()` allocates an intermediate array per step. On a
   100-item list this is free. On a 500,000-row dataset in a hot path, write the loop.

```js
// Structural sharing: cheap, correct updates
const updated = { ...state, user: { ...state.user, name } };

// For deep updates, use Immer (RTK includes it) rather than hand-rolling spread pyramids
// produce(state, draft => { draft.a.b.c.d = 1 })
```

**Where FP purity breaks down:** don't force it. `for...of` with an accumulator is often clearer
_and_ faster than a `reduce` with a spread in the accumulator — that spread is accidentally
O(n²):

```js
// ACCIDENTALLY QUADRATIC — a real, common performance bug
items.reduce((acc, x) => ({ ...acc, [x.id]: x }), {});

// O(n) — and clearer
Object.fromEntries(items.map((x) => [x.id, x]));
```

---

### 9. Modules & Tree Shaking

**ESM is the only target in 2026.** CJS is ⚠️ legacy — support it in libraries only for consumers
you must keep.

**What makes tree shaking actually work:**

| Requirement                                            | Why                                                                                                                    |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| ESM syntax (`import`/`export`), statically analyzable  | Bundlers need static graphs. `require()` and dynamic member access defeat it                                           |
| `"sideEffects": false` in `package.json`               | Tells the bundler it may drop unused modules entirely. Use an array (`["*.css"]`) if some files _do_ have side effects |
| No top-level side effects                              | A module that calls `polyfill()` at import time can never be dropped                                                   |
| Named exports, not a default object                    | `export default { a, b, c }` is one indivisible binding                                                                |
| `/*#__PURE__*/` annotations on top-level factory calls | Lets the minifier drop unused results                                                                                  |

**Barrel files (`index.ts` re-exporting everything) — the biggest own-goal in modern frontend
codebases.** ⚠️

They look clean and cost you real money:

- They defeat tree shaking in ambiguous cases and force the bundler to load the whole barrel.
- They cause circular-import bugs that surface as `undefined` at module init.
- They dramatically slow TypeScript, ESLint, and Vitest (every file pulls the whole graph).
- Next.js added `optimizePackageImports` specifically to work around them — that's a patch, not
  an endorsement.

**Rule:** barrel files are acceptable at a **public package boundary** (the one entry point
consumers import). They are a liability _inside_ an app. Import from the source path.

```ts
// AVOID inside an app
import { Button } from "@/components";
// PREFER
import { Button } from "@/components/ui/button";
```

**Dynamic import for code splitting** ✅:

```js
// Route-level: the biggest win
const Settings = lazy(() => import("./routes/Settings"));

// Interaction-level: load the 300KB editor only when the user clicks Edit
const onEdit = async () => {
  const { RichTextEditor } = await import("./RichTextEditor");
  setEditor(() => RichTextEditor);
};

// Conditional polyfill — costs nothing to modern browsers
if (!("IntersectionObserver" in window)) await import("intersection-observer");
```

**Import attributes** ✅: `import data from './config.json' with { type: 'json' }`.

---

### 10. Performance Fundamentals

**The cost model, cheapest to most expensive:**

```
JS execution  <  Style recalculation  <  Layout (reflow)  <  Paint  <  Composite
                                          ^^^^^^^^^^^^^^ this is what kills you
```

**Layout thrashing** — the classic frontend performance bug:

```js
// BAD: forced synchronous layout on every iteration (read → write → read → write)
for (const el of elements) {
  el.style.height = el.offsetHeight + 10 + "px"; // read forces layout flush of prior write
}

// GOOD: batch reads, then batch writes
const heights = elements.map((el) => el.offsetHeight); // all reads
elements.forEach((el, i) => (el.style.height = heights[i] + 10 + "px")); // all writes
```

Properties that force synchronous layout when read: `offsetTop/Left/Width/Height`,
`scrollTop/Height`, `clientWidth/Height`, `getComputedStyle()`, `getBoundingClientRect()`,
`focus()`, `getBBox()`.

**Animate only `transform` and `opacity`.** They run on the compositor and skip layout and
paint. Animating `width`, `top`, `margin`, or `box-shadow` forces layout/paint every frame.

**Long tasks.** Any task > 50ms blocks input. Break it up:

```js
async function processLargeDataset(items) {
  for (let i = 0; i < items.length; i++) {
    process(items[i]);
    if (i % 100 === 0) await scheduler.yield(); // let input and paint through
  }
}
```

**Micro-optimizations that are usually not worth it:** `for` vs `forEach`, `++i` vs `i++`,
caching `array.length`. Modern JIT handles these. Spend the effort on network waterfalls,
bundle size, and layout thrash instead — those are 100× larger wins.

---

## Best Practices

- ✅ `const` by default, `let` when reassigning, never `var`.
- ✅ Strict equality (`===`) always. The one acceptable `==` is `x == null` (matches `null` and
  `undefined`).
- ✅ Optional chaining (`?.`) and nullish coalescing (`??`) over `&&`/`||` chains — `||` treats
  `0` and `''` as falsy, which is a real bug source.
- ✅ `structuredClone()` for deep copies over `JSON.parse(JSON.stringify())` (which loses `Date`,
  `Map`, `Set`, `undefined`, and throws on cycles).
- ✅ `Object.groupBy()` / `Map.groupBy()` for grouping.
- ✅ `AbortController` for all cancellation.
- ✅ `using` / `await using` for deterministic cleanup where your toolchain supports it.
- ✅ Labelled, structured errors with `cause`.
- ✅ Web Workers for anything CPU-bound over ~50ms. Use `comlink` to make the messaging ergonomic.

---

## Anti-patterns

| Anti-pattern                                 | Why it's wrong                                         | Do instead                                                          |
| -------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------- |
| ⛔ `for...in` over arrays                    | Iterates inherited + string keys, order not guaranteed | `for...of`, `entries()`                                             |
| ⛔ Mutating function arguments               | Invisible side effects at the call site                | Return a new value                                                  |
| ⛔ Deeply nested `.then()`                   | Reintroduces callback hell with extra steps            | `async/await`                                                       |
| ⛔ `catch {}` (empty)                        | Silently loses failures                                | Handle, or log with context                                         |
| ⛔ Extending built-in prototypes             | Global collision, deopt                                | Standalone functions                                                |
| ⛔ `eval` / `new Function(userInput)`        | Direct RCE/XSS vector, blocks CSP                      | Never                                                               |
| ⛔ `innerHTML` with untrusted data           | XSS                                                    | `textContent`, or sanitize with DOMPurify                           |
| ⛔ `reduce` with spread accumulator          | Accidentally O(n²)                                     | `Object.fromEntries` / mutate a local                               |
| ⚠️ Barrel files inside apps                  | Kills tree shaking, slows tooling, causes cycles       | Direct source imports                                               |
| ⚠️ `setTimeout(fn, 0)` to "wait for the DOM" | Timing-dependent flake                                 | `requestAnimationFrame`, `ResizeObserver`, or await the real signal |
| ⚠️ Global mutable module state               | Breaks SSR (leaks across requests!), breaks tests      | Pass explicitly / request-scoped context                            |

> **SSR note:** module-scope mutable state is not just untidy in a Next.js app — the module is
> shared across requests on the server, so one user's data can leak into another user's
> response. This is a security bug, not a style issue. See [09 — Security](./09-security.md).

---

## Architecture

**Layering rule for plain-JS modules in a large codebase:**

```
domain/      pure functions + types. Zero imports from anything below. Trivially unit-testable.
  ↑
services/    I/O: fetch, storage, SDKs. Depends on domain. Injectable/mockable.
  ↑
ui/          React components. Depends on services + domain. Never contains business rules.
```

If a domain function imports `fetch`, your architecture has already leaked. That is the single
check that catches most layering violations.

**Dependency injection without a framework** — pass the dependency, don't import it:

```js
// Hard to test: the import IS the dependency
import { db } from "./db";
export const getUser = (id) => db.users.find(id);

// Testable: caller supplies it
export const makeGetUser = (db) => (id) => db.users.find(id);
```

---

## Performance

See [08 — Performance](./08-performance.md) for the full treatment. JavaScript-specific levers,
ranked by typical impact:

1. **Eliminate request waterfalls.** Usually worth seconds.
2. **Ship less JS.** Every KB is parse + compile + execute, and on a low-end Android that ratio
   is roughly 4× a MacBook.
3. **Defer non-critical JS.** `type="module"` is deferred by default; use `async` for
   independent scripts.
4. **Break long tasks.** Directly moves INP.
5. **Move CPU work to Workers.**
6. **Then, and only then,** micro-optimize hot loops.

---

## Security

JavaScript-level attack surface (full detail in [09](./09-security.md)):

- **XSS via sinks:** `innerHTML`, `outerHTML`, `document.write`, `insertAdjacentHTML`,
  `eval`, `new Function`, `setTimeout(string)`, `location.href = javascript:`.
  Mitigation: Trusted Types + a strict CSP makes these throw rather than execute.
- **Prototype pollution:** deep-merge and query-string parsers. Reject `__proto__`,
  `constructor`, `prototype` keys.
- **ReDoS:** catastrophic backtracking in user-supplied or user-fed regexes. Avoid nested
  quantifiers (`(a+)+`). Prefer a parser for complex input.
- **Supply chain:** the most likely way you get compromised. Pin versions (lockfile committed),
  enable `npm audit` / Dependabot / Socket, and prefer zero-dependency packages for small needs.

---

## Examples

**A production-grade `fetch` wrapper** — timeout, retry with backoff + jitter, typed errors,
cancellation:

```js
class HttpError extends Error {
  constructor(res, body) {
    super(`HTTP ${res.status} ${res.statusText} — ${res.url}`);
    this.name = "HttpError";
    this.status = res.status;
    this.body = body;
  }
  get isRetryable() {
    return this.status === 408 || this.status === 429 || this.status >= 500;
  }
}

export async function request(
  url,
  { timeout = 10_000, retries = 2, signal: userSignal, ...init } = {}
) {
  for (let attempt = 0; ; attempt++) {
    const signals = [AbortSignal.timeout(timeout)];
    if (userSignal) signals.push(userSignal);

    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.any(signals) });
      if (!res.ok) {
        const body = await res.text().catch(() => null);
        throw new HttpError(res, body);
      }
      return res.status === 204 ? null : await res.json();
    } catch (err) {
      // Never retry a user-initiated cancel
      if (userSignal?.aborted) throw err;

      const retryable = err instanceof HttpError ? err.isRetryable : err.name === "TimeoutError";
      if (!retryable || attempt >= retries) throw err;

      // Exponential backoff with full jitter — prevents thundering herd
      const delay = Math.random() * Math.min(1000 * 2 ** attempt, 30_000);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
}
```

**Debounce and throttle with cancellation** (understand these; you will be asked to write them):

```js
function debounce(fn, wait) {
  let timer;
  const debounced = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
  debounced.cancel = () => clearTimeout(timer);
  return debounced;
}

function throttle(fn, limit) {
  let waiting = false,
    trailingArgs = null;
  return (...args) => {
    if (waiting) {
      trailingArgs = args;
      return;
    }
    fn(...args);
    waiting = true;
    setTimeout(() => {
      waiting = false;
      if (trailingArgs) {
        fn(...trailingArgs);
        trailingArgs = null;
      }
    }, limit);
  };
}
```

---

## Production Example

**V8 / Chrome — the "cost of JavaScript" line of research (Addy Osmani).** The durable finding
is that JavaScript's cost is dominated by **parse + compile + execute**, not download, and that
this cost scales badly on low-end mobile. Practical consequences adopted industry-wide:

- Ship modern syntax and stop transpiling to ES5 for browsers that don't need it. Down-leveling
  `async/await` to generators alone can add 30%+ to bundle size and runtime cost.
- Use `<script type="module">` with a `nomodule` fallback only if you still support legacy.
- Code-split at route boundaries first; component boundaries second.

**Airbnb's migration off Moment.js** is the canonical tree-shaking case study: Moment is ~300KB
with all locales, is not tree-shakeable by design (dynamic `require` for locales), and mutates
its own instances. Replacing it with `date-fns` (pure functions, per-function imports) or
native `Intl.DateTimeFormat` is one of the highest-ratio bundle wins available in most legacy
codebases. Moment is officially in maintenance mode — ⛔ for new projects.

---

## Interview Notes

**Q: Explain the event loop, and predict this output.**
Strong answer names the queues correctly, states the "all microtasks drain after each
macrotask, before render" rule, and connects it to why a promise loop can starve the UI while
a `setTimeout` loop cannot.

**Q: What is a closure? Give a bug it causes.**
Weak: "a function that remembers variables." Strong: mentions the lexical environment reference,
then gives the `var`-in-loop or stale-`useEffect`-closure example, then the fix (functional
update / `useEffectEvent` / correct deps).

**Q: How would you find a memory leak in a production SPA?**
Strong answer describes the two-snapshot comparison workflow, names `Detached HTMLElement` and
the Retainers panel, and lists the top leak sources with fixes.

**Q: Why is `Promise.all` sometimes the wrong choice?**
Fail-fast semantics discard successful results; unbounded parallelism hits connection limits and
rate limits. Strong candidates reach for `allSettled` and bounded concurrency unprompted.

**Q: What makes a module tree-shakeable?**
ESM + `sideEffects` flag + no top-level side effects + named exports. Bonus: explains why barrel
files break it and why `/*#__PURE__*/` exists.

**Q: `null` vs `undefined`?**
`undefined` = never assigned (engine's absence). `null` = explicitly assigned absence
(programmer's absence). Practical: JSON has `null` but not `undefined`; default parameters
trigger on `undefined` only; `??` treats both as nullish while `||` treats all falsy values.

**Q: Difference between `Map` and `Object`?**
`Map`: any key type, insertion-ordered, `.size`, no prototype keys, better for frequent
add/delete. `Object`: string/symbol keys, JSON-serializable, better for fixed-shape records
(engines create hidden classes for these). For dictionaries with untrusted keys, `Map` is also
the safer choice.

---

## Checklist

**Correctness**

- [ ] No `var`; `const` by default
- [ ] Strict equality except deliberate `== null`
- [ ] No mutation of arguments, props, or shared state
- [ ] Errors are `Error` subclasses and carry `cause`
- [ ] No empty `catch` blocks
- [ ] Global `error` and `unhandledrejection` handlers installed

**Async**

- [ ] No `await` inside loops over independent work
- [ ] Bounded concurrency for large batches
- [ ] Every long-running request has a timeout (`AbortSignal.timeout`)
- [ ] Every subscription/listener/observer/timer has a matching cleanup
- [ ] No floating promises (lint rule enabled)

**Performance**

- [ ] No layout thrashing (reads batched before writes)
- [ ] Animations use `transform`/`opacity` only
- [ ] Tasks > 50ms are chunked or moved to a Worker
- [ ] Bundle analyzed; no accidental full-library imports

**Memory**

- [ ] No module-scope mutable state (critical under SSR)
- [ ] Caches are bounded
- [ ] `WeakMap` for object-keyed metadata

**Security**

- [ ] No `eval` / `new Function` on dynamic input
- [ ] No `innerHTML` with untrusted data
- [ ] Deep-merge / query-parsing guards against `__proto__`
- [ ] Lockfile committed; dependency scanning enabled

---

## References

**Specification & Engine**

- [ECMAScript Language Specification (TC39)](https://tc39.es/ecma262/)
- [TC39 Proposals](https://github.com/tc39/proposals) — check stage before adopting
- [V8 Blog](https://v8.dev/blog) — engine internals, optimization behavior
- [Jake Archibald — In The Loop (JSConf.Asia)](https://www.youtube.com/watch?v=cCOL7MC4Pl0) — the definitive event loop talk

**Documentation**

- [MDN JavaScript Reference](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
- [MDN — Memory Management](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Memory_management)
- [MDN — AbortController](https://developer.mozilla.org/en-US/docs/Web/API/AbortController)

**Performance**

- [web.dev — Optimize Long Tasks](https://web.dev/articles/optimize-long-tasks)
- [Chrome — `scheduler.yield()`](https://developer.chrome.com/blog/introducing-scheduler-yield)
- [Addy Osmani — The Cost of JavaScript](https://medium.com/dev-channel/the-cost-of-javascript-84009f51e99e)
- [web.dev — Avoid large, complex layouts and layout thrashing](https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing)

**Modules & Bundling**

- [webpack — Tree Shaking](https://webpack.js.org/guides/tree-shaking/)
- [Rollup — `sideEffects` and pure annotations](https://rollupjs.org/configuration-options/#treeshake)
- [Vite — Dependency Pre-Bundling](https://vite.dev/guide/dep-pre-bundling)

**Security**

- [OWASP — Prototype Pollution Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Prototype_Pollution_Prevention_Cheat_Sheet.html)
- [web.dev — Trusted Types](https://web.dev/articles/trusted-types)
