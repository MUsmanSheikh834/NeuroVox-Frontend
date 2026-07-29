# 08 — Performance

> Core Web Vitals, the loading pipeline, and the optimizations that actually move numbers —
> ordered by impact, not by how interesting they are.

**Status:** Verified July 2026.

---

## Overview

**The single most useful framing:** frontend performance problems are almost always one of three
things, in this order of frequency:

1. **Network waterfalls** — requests that could be parallel are sequential. Costs seconds.
2. **Too much JavaScript** — parse, compile, execute, hydrate. Costs hundreds of ms to seconds
   on real devices.
3. **Main-thread blocking** — long tasks that prevent the browser responding to input. Costs
   your INP score.

Everything else — re-render counts, memoization, image formats, CSS selector efficiency — is
real but an order of magnitude smaller. Engineers routinely spend a week on `useMemo` while a
300ms sequential fetch sits untouched.

**Measure on a real low-end Android over a throttled connection.** Your MacBook on office WiFi is
not the 75th percentile. The gap between a flagship phone and a $150 Android on JavaScript
execution is roughly 4–6×.

---

## Core Concepts

### 1. Core Web Vitals

The three metrics Google uses, measured at the **75th percentile** of real user loads, segmented
by mobile and desktop:

| Metric                              | Good    | Needs work | Poor    | What it measures                         |
| ----------------------------------- | ------- | ---------- | ------- | ---------------------------------------- |
| **LCP** (Largest Contentful Paint)  | ≤ 2.5s  | 2.5–4.0s   | > 4.0s  | When the main content appears            |
| **INP** (Interaction to Next Paint) | ≤ 200ms | 200–500ms  | > 500ms | Responsiveness across _all_ interactions |
| **CLS** (Cumulative Layout Shift)   | ≤ 0.1   | 0.1–0.25   | > 0.25  | Visual stability                         |

**Supporting diagnostic metrics** (not ranking factors, but they tell you _why_):
TTFB, FCP, TBT (the lab proxy for INP).

**INP replaced FID in March 2024.** FID only measured the delay before the _first_ interaction's
handler started. INP measures the full duration — input delay + processing + presentation — for
essentially all interactions, and reports (near) the worst. It is much harder to game and much
more representative.

**Soft navigations** 🧪 — the Soft Navigations API is in origin trial (Chrome 147 carried the
final trial). It lets SPAs measure CWV across client-side route changes using
`interaction-contentful-paint` and `soft-navigation` entries. Until it ships, SPA route changes
are invisible to CrUX, which means **your SPA's real-world CWV data only reflects the initial
load.** Worth knowing when someone says "our vitals are great."

---

### 2. LCP — the loading pipeline

LCP decomposes into four phases. Diagnose by finding which phase dominates:

```
[ TTFB ] → [ Resource load delay ] → [ Resource load time ] → [ Element render delay ]
```

| Phase                 | Typical cause                                             | Fix                                                                |
| --------------------- | --------------------------------------------------------- | ------------------------------------------------------------------ |
| **TTFB** high         | Slow server, no caching, cold start, distant origin       | CDN, edge caching, ISR/SSG, faster queries, connection pooling     |
| **Load delay** high   | LCP resource discovered late (in CSS, in JS, lazy-loaded) | `<link rel="preload">`, `fetchpriority="high"`, put it in the HTML |
| **Load time** high    | Image too large, no modern format                         | AVIF/WebP, correct `sizes`, responsive `srcset`, compression       |
| **Render delay** high | Render-blocking CSS/JS, font swap, client-side rendering  | Inline critical CSS, defer JS, `font-display: swap`, server-render |

**The highest-leverage LCP fixes, in order:**

1. **Server-render the LCP element.** If your hero image or headline only appears after JS runs
   and fetches data, LCP is bounded by your entire JS pipeline. RSC/SSR fixes this structurally.
2. **`priority` / `fetchpriority="high"` on the LCP image.** This is the single highest-ratio
   line of code in most apps:

```tsx
<Image src={hero} alt="" priority width={1200} height={600} />
// → <img fetchpriority="high" loading="eager" ...> plus a preload link
```

3. **Never lazy-load the LCP image.** `loading="lazy"` on your hero is a self-inflicted wound —
   it delays discovery until layout.
4. **Preconnect to critical third-party origins:**

```html
<link rel="preconnect" href="https://cdn.example.com" crossorigin />
<link rel="dns-prefetch" href="https://analytics.example.com" />
```

5. **Fonts:** `next/font` self-hosts and generates a metric-adjusted fallback, removing both the
   network hop and the swap-induced CLS. If hand-rolling: `preload` the one critical font,
   `font-display: swap`, subset it, and set `size-adjust`/`ascent-override` on the fallback.
6. **Inline critical CSS**, defer the rest.
7. **Cache aggressively.** Static assets with a content hash get
   `Cache-Control: public, max-age=31536000, immutable`. HTML gets
   `s-maxage` + `stale-while-revalidate`.

---

### 3. INP — responsiveness

INP = input delay + processing time + presentation delay. All three are main-thread problems.

**The causes, in order of how often they're the culprit:**

1. **Long tasks blocking the main thread.** Any task > 50ms delays input.
2. **Expensive event handlers.** Synchronous work in `onClick`/`onChange`.
3. **Large re-render cascades.** One state change re-rendering 2,000 components.
4. **Third-party scripts.** Analytics, chat widgets, tag managers, A/B tools. Frequently the
   single largest contributor and the one nobody owns.
5. **Hydration.** The initial hydration pass is often the longest task on the page.

**Fixes:**

```js
// 1. Yield to the browser inside long loops
async function processAll(items) {
  for (let i = 0; i < items.length; i++) {
    process(items[i]);
    if (i % 50 === 0) await scheduler.yield(); // ✅ Baseline in Chromium; polyfillable
  }
}

// 2. Let the browser paint feedback BEFORE doing the expensive work
button.addEventListener("click", async () => {
  showSpinner(); // urgent, visible
  await scheduler.yield(); // ← paint happens here
  doExpensiveThing(); // now the user has feedback
});

// 3. Split urgent from non-urgent in React
setQuery(value); // urgent
startTransition(() => setResults(filter(value))); // interruptible

// 4. Move genuinely heavy compute off the main thread
const worker = new Worker(new URL("./heavy.worker.ts", import.meta.url), { type: "module" });
```

**Third-party scripts** — the discipline that actually works:

- Load them with `async`/`defer`, never blocking.
- Use `next/script` with `strategy="lazyOnload"` or `"afterInteractive"`.
- Consider **Partytown** 🟡 to run analytics in a Web Worker (works well for GTM-style scripts;
  test carefully — not everything survives the proxy).
- **Budget them.** "No new third-party script without removing one" is a policy some teams adopt
  and it works.
- Audit periodically. Third-party scripts accumulate and nobody removes them.

**Hydration cost** is the React-specific INP tax. Reduce it by shipping less client JS: RSC,
`"use client"` at leaves, dynamic imports, and — where the framework supports it — islands or
partial hydration.

---

### 4. CLS — visual stability

**Every cause and its fix:**

| Cause                                     | Fix                                                             |
| ----------------------------------------- | --------------------------------------------------------------- |
| Images without dimensions                 | `width`/`height` attributes or `aspect-ratio`                   |
| Ads / embeds / iframes                    | Reserve space with `min-height` or `aspect-ratio`               |
| Web font swap (FOUT)                      | `size-adjust`/`ascent-override` on the fallback, or `next/font` |
| Content injected above existing content   | Reserve space, or insert below the fold                         |
| Dynamically-sized banners (cookie, promo) | Reserve space, or use `position: fixed` overlay                 |
| Animating layout properties               | Animate `transform` instead                                     |
| `@font-face` with `font-display: block`   | Use `swap` or `optional`                                        |

```css
/* Reserve space for anything that loads late */
.ad-slot {
  min-block-size: 250px;
}
.embed {
  aspect-ratio: 16 / 9;
}
```

**CLS is measured with a session-window model** — the worst 5-second window, not a total. That
means one bad shift during load matters more than many tiny shifts spread out.

**Interaction-triggered shifts within 500ms of user input are excluded.** A dropdown opening and
pushing content is not counted. Everything else is.

---

### 5. Code Splitting & Bundle Size

**Split at these boundaries, in priority order:**

1. **Routes** — automatic in Next.js/React Router. The biggest single win.
2. **Interaction-gated components** — modals, editors, charts, date pickers. Load on demand.
3. **Below-the-fold components** — load when they scroll into view.
4. **Conditional polyfills.**

```tsx
// Route-gated (Next.js)
const Chart = dynamic(() => import("@/components/chart"), {
  loading: () => <ChartSkeleton />,
  ssr: false, // if it touches window/canvas
});

// Interaction-gated — the 400KB editor never loads for read-only users
const openEditor = async () => {
  const { Editor } = await import("./editor");
  setEditor(() => Editor);
};

// Conditional polyfill — zero cost to modern browsers
if (!("IntersectionObserver" in window)) await import("intersection-observer");
```

**Bundle analysis — do this before optimizing anything:**

```bash
ANALYZE=true next build              # with @next/bundle-analyzer
npx source-map-explorer 'dist/*.js'
npx bundlephobia <package>           # check a package's cost BEFORE adding it
```

**Common bundle offenders and their fixes:**

| Offender                         | Cost                                    | Fix                                               |
| -------------------------------- | --------------------------------------- | ------------------------------------------------- |
| `moment` ⛔                      | ~300KB with locales, not tree-shakeable | `date-fns`, `dayjs`, or native `Intl`             |
| `lodash` (whole)                 | ~70KB                                   | `lodash-es` with named imports, or native methods |
| Icon library barrel import       | 100s of KB                              | Direct imports / `optimizePackageImports`         |
| Duplicate React copies           | 2× everything                           | `npm ls react`, dedupe, check peer deps           |
| Whole-library chart imports      | 200KB+                                  | Import only the chart types you use               |
| Polyfills for supported browsers | 30–100KB                                | Modern `browserslist`, drop legacy targets        |

**Set a budget and enforce it in CI.** A bundle without a budget grows monotonically:

```yaml
# .github/workflows/ci.yml
- uses: preactjs/compressed-size-action@v2
  with:
    pattern: ".next/static/**/*.{js,css}"
```

Or use `size-limit` with explicit per-entry limits that fail the build.

---

### 6. Images

**Format decision:**

| Format      | When                                                                                |
| ----------- | ----------------------------------------------------------------------------------- |
| **AVIF** ✅ | Best compression (~50% smaller than JPEG). Slower to encode. First choice           |
| **WebP** ✅ | Universal support, good compression. The reliable fallback                          |
| **SVG** ✅  | Icons, logos, illustrations. Sanitize user-uploaded SVGs — they can contain scripts |
| **JPEG**    | Fallback for very old clients                                                       |
| **PNG**     | Only when you need lossless or precise transparency                                 |

**The rules:**

```html
<!-- Always: dimensions (prevents CLS), sizes (prevents over-download), modern format -->
<img
  src="hero.avif"
  width="1200"
  height="600"
  alt=""
  fetchpriority="high"
  srcset="hero-400.avif 400w, hero-800.avif 800w, hero-1600.avif 1600w"
  sizes="(max-width: 768px) 100vw, 50vw"
/>

<!-- Below the fold -->
<img loading="lazy" decoding="async" ... />
```

**The `sizes` attribute is the most commonly-wrong part of responsive images.** Without it (or
with a wrong value), the browser assumes `100vw` and downloads the largest candidate — so your
carefully-built `srcset` makes things _worse_. `sizes` must describe the rendered CSS width.

**Other image wins:**

- Serve at 1× or 2× the rendered size, not the source resolution. A 4000px image in a 400px slot
  wastes ~90% of the bytes.
- Use a CDN with on-the-fly transforms (Vercel Image Optimization, Cloudflare Images, imgix,
  Cloudinary).
- LQIP/blur placeholder to reduce perceived load time.
- `decoding="async"` on non-critical images.
- Video over animated GIF — an equivalent MP4/WebM is typically 5–10× smaller.

---

### 7. Rendering Strategy

| Strategy                      | TTFB                    | Interactivity   | Freshness    | Use for                                |
| ----------------------------- | ----------------------- | --------------- | ------------ | -------------------------------------- |
| **SSG**                       | Fastest (CDN)           | After hydration | Build time   | Marketing, docs, blogs                 |
| **ISR**                       | Fast (CDN)              | After hydration | Configurable | E-commerce catalogs, content sites     |
| **SSR**                       | Depends on server       | After hydration | Per request  | Personalized pages                     |
| **PPR / Cache Components** ✅ | Fast (static shell)     | Progressive     | Mixed        | The modern default — best of both      |
| **CSR**                       | Fast HTML, slow content | After fetch     | Per request  | Dashboards behind auth, tool-like apps |
| **Streaming SSR** ✅          | Fast (shell first)      | Progressive     | Per request  | Anything with slow data                |

**The general answer in 2026:** static shell + streamed dynamic content. That's PPR / Cache
Components. See [04 — Next.js](./04-nextjs.md).

---

### 8. Caching

**The layers, from closest to the user:**

```
Browser cache  →  Service Worker  →  CDN/edge  →  Server cache  →  Database
```

**HTTP headers that matter:**

```
# Immutable, content-hashed assets
Cache-Control: public, max-age=31536000, immutable

# HTML — always revalidate, but serve stale while doing so
Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=86400

# Per-user API responses — never share across users
Cache-Control: private, no-cache
```

**`stale-while-revalidate` is the pattern to internalize:** serve the cached (possibly stale)
response instantly, revalidate in the background. The user never waits; content converges within
one request. This is the same idea as TanStack Query's `staleTime` and Next's `cacheLife` — it
appears at every layer because it's the right tradeoff for most content.

**Cache keys must include everything that varies the response:** user, locale, device class,
feature-flag bucket, A/B variant. A cache key that misses a dimension serves the wrong content to
someone — and in the case of user identity, that's a security incident, not a bug.

---

### 9. Virtualization

Render only what's visible. Mandatory for large lists — a 10,000-row table with real DOM nodes
will not be interactive.

```tsx
import { useVirtualizer } from "@tanstack/react-virtual";

function Table({ rows }: { rows: Row[] }) {
  const parentRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 48,
    overscan: 8, // render a few extra to avoid blank flashes on fast scroll
  });

  return (
    <div ref={parentRef} className="h-[600px] overflow-auto">
      <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
        {virtualizer.getVirtualItems().map((v) => (
          <div
            key={rows[v.index].id}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: v.size,
              transform: `translateY(${v.start}px)`,
            }}
          >
            <RowView row={rows[v.index]} />
          </div>
        ))}
      </div>
    </div>
  );
}
```

**Thresholds:** ~100+ rows → consider it. ~500+ → do it. Complex row content lowers the threshold.

**Accessibility caveat:** virtualized lists break screen reader navigation and Ctrl+F. Mitigate
with `aria-setsize`/`aria-posinset` on rows, and provide a search/filter as an alternative to
scrolling. This is a real tradeoff, not a solved problem.

**Alternative for simpler cases:** `content-visibility: auto` gives you much of the benefit with
one CSS property and no a11y downside:

```css
.row {
  content-visibility: auto;
  contain-intrinsic-size: auto 48px;
}
```

---

### 10. Measurement

**Lab vs field — you need both:**

|         | Lab (synthetic)                       | Field (RUM)                                       |
| ------- | ------------------------------------- | ------------------------------------------------- |
| Tools   | Lighthouse, WebPageTest, DevTools     | CrUX, `web-vitals`, Vercel Speed Insights, Sentry |
| Pros    | Reproducible, debuggable, CI-able     | Real users, real devices, real networks           |
| Cons    | Not real conditions; can be gamed     | Aggregate — harder to debug a specific cause      |
| Use for | Catching regressions in CI, debugging | Knowing whether you actually have a problem       |

**Rule: field data tells you _if_ you have a problem; lab data tells you _why_.** Never optimize
based on Lighthouse alone — a 100 score on a MacBook means nothing about your p75 mobile user.

**Collecting field data:**

```ts
import { onLCP, onINP, onCLS, onTTFB } from "web-vitals";

function send(metric: Metric) {
  // sendBeacon survives page unload; fetch with keepalive is the fallback
  navigator.sendBeacon?.(
    "/api/vitals",
    JSON.stringify({
      name: metric.name,
      value: metric.value,
      rating: metric.rating, // 'good' | 'needs-improvement' | 'poor'
      id: metric.id,
      attribution: metric.attribution, // ← the useful part: WHICH element, WHICH script
      path: location.pathname,
    })
  );
}

onLCP(send);
onINP(send);
onCLS(send);
onTTFB(send);
```

Use `web-vitals/attribution` — plain values tell you the score, attribution tells you the
element, the script, and the phase breakdown. That's the difference between "INP is 400ms" and
"INP is 400ms because of the click handler in `analytics.js:42`."

**In CI:**

```yaml
- uses: treosh/lighthouse-ci-action@v12
  with:
    urls: |
      https://staging.example.com/
      https://staging.example.com/product/example
    budgetPath: ./budget.json # fail the build on regression
```

**Profiling workflow for a specific problem:**

1. Chrome DevTools → **Performance** → record with 4× CPU throttle + Slow 4G.
2. Look at the **main thread** track for long tasks (red-cornered).
3. **Network** panel: is there a waterfall? Are requests serialized?
4. React DevTools **Profiler** for re-render analysis.
5. **Coverage** panel to find unused JS/CSS.
6. **Performance Insights** panel for LCP/CLS attribution directly.

---

## Best Practices

- ✅ Measure field data first. Optimize the p75, not your laptop.
- ✅ Eliminate waterfalls before anything else.
- ✅ Server-render the LCP element; `priority` on it.
- ✅ Set a bundle budget and enforce it in CI.
- ✅ Route-level code splitting minimum; interaction-level for heavy widgets.
- ✅ AVIF/WebP with correct `sizes` and explicit dimensions.
- ✅ `next/font` (or metric-adjusted fallbacks) to kill font CLS.
- ✅ `stale-while-revalidate` at every cache layer.
- ✅ Virtualize lists over ~500 rows.
- ✅ Yield to the main thread in long tasks.
- ✅ Audit and budget third-party scripts.
- ✅ Prefetch on hover/intent for navigations.
- ✅ Preconnect to critical origins.

---

## Anti-patterns

| Anti-pattern                                  | Impact                                  | Fix                                              |
| --------------------------------------------- | --------------------------------------- | ------------------------------------------------ |
| ⛔ Lazy-loading the LCP image                 | Directly worsens LCP                    | `priority` / `fetchpriority="high"`              |
| ⛔ Sequential `await`s for independent data   | Seconds of waterfall                    | `Promise.all` / Suspense                         |
| ⛔ Images without dimensions                  | CLS                                     | `width`/`height` or `aspect-ratio`               |
| ⛔ Render-blocking third-party scripts        | Delays everything                       | `async`/`defer`/`lazyOnload`                     |
| ⛔ Synchronous heavy work in an event handler | Destroys INP                            | Yield, transition, or Worker                     |
| ⛔ Shipping a full icon/util library          | 100s of KB                              | Direct imports                                   |
| ⚠️ Optimizing without measuring               | Wasted effort, sometimes negative       | Profile first                                    |
| ⚠️ Lighthouse score as the only metric        | Doesn't reflect real users              | Field data                                       |
| ⚠️ `useMemo` everywhere                       | Costs memory + comparison, rarely helps | React Compiler; measure                          |
| ⚠️ Rendering 5,000 DOM nodes                  | Layout and memory                       | Virtualize / `content-visibility`                |
| ⚠️ Animating `width`/`height`/`top`           | Layout every frame                      | `transform`                                      |
| ⚠️ Polling every second                       | Battery, bandwidth, server load         | WebSocket/SSE, or a longer interval with backoff |
| ⚠️ No caching headers                         | Every asset refetched                   | `immutable` for hashed assets                    |

---

## Architecture

**Performance budgets** — set them explicitly, per route type:

```json
{
  "budgets": [
    {
      "path": "/*",
      "resourceSizes": [
        { "resourceType": "script", "budget": 170 },
        { "resourceType": "stylesheet", "budget": 60 },
        { "resourceType": "image", "budget": 500 },
        { "resourceType": "total", "budget": 900 }
      ],
      "timings": [
        { "metric": "interactive", "budget": 3500 },
        { "metric": "largest-contentful-paint", "budget": 2500 }
      ]
    }
  ]
}
```

The 170KB script budget is a common starting point — it's roughly what a mid-tier phone can parse
and execute within a reasonable time budget on a 3G-ish connection.

**Make performance a gate, not a goal:**

1. Lighthouse CI on every PR against staging.
2. Bundle-size check that fails the build on regression beyond a threshold.
3. RUM dashboard reviewed weekly, alerting on p75 regression.
4. A named owner for third-party script decisions.

**Architectural decisions with the biggest performance consequences** (make these deliberately —
they're expensive to reverse):

- SSR/RSC vs SPA
- Monolithic bundle vs route-split
- Client-side data fetching vs server
- Runtime CSS-in-JS vs zero-runtime
- Third-party script policy

---

## Security

Performance and security interact in a few places worth knowing:

- **Cache poisoning:** a cache key missing a dimension (user, locale, auth state) can serve one
  user's response to another. Always `Cache-Control: private` for personalized responses, and
  audit `Vary` headers.
- **Resource exhaustion:** unbounded pagination, unlimited file uploads, and unthrottled search
  endpoints are DoS vectors dressed as performance problems.
- **Timing side channels:** response-time differences can leak whether an account exists. Use
  constant-time comparison for secrets and consider normalizing auth response times.
- **CDN and edge caching of authenticated content** is a recurring, serious incident class. If a
  response depends on a cookie, it must not be shared-cached.
- **Third-party scripts execute with full page privileges.** A compromised analytics vendor is a
  compromise of your site. Use Subresource Integrity where possible and a strict CSP.

---

## Examples

**Killing a waterfall in a React app:**

```tsx
// ❌ Three round trips, sequential — ~900ms
function Profile({ id }) {
  const { data: user } = useQuery(userQuery(id));
  const { data: posts } = useQuery({ ...postsQuery(user?.id), enabled: !!user });
  const { data: comments } = useQuery({ ...commentsQuery(posts?.[0]?.id), enabled: !!posts });
}

// ✅ Server-side, parallel — ~300ms, and zero client fetch code
export default async function Profile({ params }) {
  const { id } = await params;
  const [user, posts] = await Promise.all([getUser(id), getPostsByUser(id)]);
  return <ProfileView user={user} posts={posts} />;
}
```

**A prefetch-on-intent link** — the cheapest perceived-performance win available:

```tsx
function SmartLink({ href, children }: Props) {
  const router = useRouter();
  const prefetch = () => router.prefetch(href);
  return (
    <Link
      href={href}
      onMouseEnter={prefetch}
      onFocus={prefetch} // keyboard users get it too
      onTouchStart={prefetch} // ~100ms head start on mobile
    >
      {children}
    </Link>
  );
}
```

**Moving heavy work to a Worker:**

```ts
// heavy.worker.ts
self.onmessage = (e: MessageEvent<Row[]>) => {
  const result = expensiveAggregation(e.data); // would block for 800ms on the main thread
  self.postMessage(result);
};

// component
const worker = useMemo(
  () => new Worker(new URL("./heavy.worker.ts", import.meta.url), { type: "module" }),
  []
);
useEffect(() => () => worker.terminate(), [worker]); // ← always terminate
```

Use **Comlink** to make this ergonomic — it turns `postMessage` into an async function call.

---

## Production Example

**Vercel / Next.js** publish per-release performance data and the Speed Insights product exposes
the LCP/INP/CLS attribution model directly. The Next.js 16 routing rewrite (layout deduplication
and incremental prefetching) is a good case study: prefetching _more_ requests but with a much
lower total transfer size was the right tradeoff — a reminder that request count is a poor proxy
for performance.

**Addy Osmani's work at Google** on JavaScript cost is the origin of most of the bundle-budget
advice in this file. The core finding — parse/compile/execute dominates, and it scales badly on
low-end devices — is why "ship less JavaScript" outranks almost every other optimization.

**Shopify** publishes detailed work on Hydrogen and storefront performance; their case studies on
the revenue impact of LCP improvements are among the best public data linking CWV to business
outcomes.

**Netflix's** well-known case study of removing React from their landing page (keeping it for
the logged-in app) reduced TTI by ~50%. The lesson isn't "React is slow" — it's that a mostly-
static page doesn't need a client framework, and using the same stack everywhere is a cost.

**Cloudflare's** blog on edge caching, `stale-while-revalidate`, and cache-key design is the
best public writing on the CDN layer.

---

## Interview Notes

**Q: Explain the Core Web Vitals and their thresholds.**
LCP ≤2.5s, INP ≤200ms, CLS ≤0.1, at p75, segmented mobile/desktop. Strong answers add that INP
replaced FID in 2024 because FID only measured the first interaction's _delay_, not its duration.

**Q: LCP is 4.5s. How do you diagnose it?**
Break it into the four phases (TTFB, load delay, load time, render delay) and find the dominant
one. Then apply the phase-specific fix. Candidates who jump straight to "compress images" without
diagnosing are guessing.

**Q: How would you improve INP?**
Find long tasks in the Performance panel. Then: yield with `scheduler.yield()`, move compute to a
Worker, use transitions to deprioritize non-urgent renders, reduce hydration cost, and audit
third-party scripts. Show feedback _before_ the expensive work.

**Q: What causes CLS and how do you fix each cause?**
Images without dimensions, late-injected content, font swap, animating layout properties. Walk
the table. Bonus: session-window measurement and the 500ms post-interaction exclusion.

**Q: What's the difference between lab and field data?**
Lab is reproducible and debuggable but synthetic; field is real but aggregate. Field tells you if
you have a problem; lab tells you why. You need both, and Lighthouse alone is not a performance
strategy.

**Q: How do you decide what to code-split?**
Routes always. Then anything gated behind an interaction that the majority of users never take
(editors, admin panels, charts on a tab). Measure with the bundle analyzer; don't guess.

**Q: When is virtualization the wrong answer?**
When the list is small (overhead exceeds benefit), when Ctrl+F / screen-reader navigation matters
more than scroll performance, or when `content-visibility: auto` gets you enough with none of the
complexity.

---

## Checklist

**Loading**

- [ ] LCP element server-rendered and `priority`/`fetchpriority="high"`
- [ ] No lazy-loading above the fold
- [ ] Fonts self-hosted, preloaded, `swap`, metric-adjusted fallback
- [ ] Critical CSS inlined; rest deferred
- [ ] Preconnect to critical third-party origins
- [ ] `Cache-Control: immutable` on hashed assets

**JavaScript**

- [ ] Bundle budget enforced in CI
- [ ] Route-level splitting; heavy widgets dynamically imported
- [ ] No `moment`, no whole-`lodash`, no barrel icon imports
- [ ] No duplicate React
- [ ] `browserslist` excludes browsers you don't support
- [ ] Third-party scripts audited, deferred, and budgeted

**Interactivity**

- [ ] No task > 50ms in the critical interaction path
- [ ] Long work yields or runs in a Worker
- [ ] Transitions used for expensive derived rendering
- [ ] Lists over ~500 rows virtualized

**Stability**

- [ ] Every image has dimensions or `aspect-ratio`
- [ ] Space reserved for ads/embeds/banners
- [ ] Only `transform`/`opacity` animated

**Measurement**

- [ ] RUM collecting LCP/INP/CLS/TTFB with attribution
- [ ] Lighthouse CI on PRs with a budget
- [ ] p75 mobile tracked, not average
- [ ] Alerting on regression

---

## References

**Official**

- [web.dev — Web Vitals](https://web.dev/articles/vitals) · [Core Web Vitals](https://web.dev/explore/learn-core-web-vitals)
- [web.dev — LCP](https://web.dev/articles/lcp) · [INP](https://web.dev/articles/inp) · [CLS](https://web.dev/articles/cls)
- [web.dev — Optimize Long Tasks](https://web.dev/articles/optimize-long-tasks)
- [web.dev — How CWV thresholds were defined](https://web.dev/articles/defining-core-web-vitals-thresholds)
- [Chrome — `scheduler.yield()`](https://developer.chrome.com/blog/introducing-scheduler-yield)
- [Chrome — Measuring soft navigations](https://developer.chrome.com/docs/web-platform/soft-navigations)
- [Chrome — CrUX release notes](https://developer.chrome.com/docs/crux/release-notes)
- [MDN — Performance API](https://developer.mozilla.org/en-US/docs/Web/API/Performance_API)

**Tools**

- [`web-vitals` library](https://github.com/GoogleChrome/web-vitals) — use the `attribution` build
- [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci) · [WebPageTest](https://www.webpagetest.org/)
- [`@next/bundle-analyzer`](https://www.npmjs.com/package/@next/bundle-analyzer) · [size-limit](https://github.com/ai/size-limit) · [Bundlephobia](https://bundlephobia.com/)
- [Partytown](https://partytown.builder.io/) · [Comlink](https://github.com/GoogleChromeLabs/comlink)
- [TanStack Virtual](https://tanstack.com/virtual)

**Practitioners**

- [Addy Osmani](https://addyosmani.com/) — [The Cost of JavaScript](https://medium.com/dev-channel/the-cost-of-javascript-84009f51e99e)
- [Barry Pollard — Web Performance Calendar / web.dev](https://web.dev/authors/tunetheweb)
- [Harry Roberts — csswizardry.com](https://csswizardry.com/) — the best writing on the network/loading layer
- [Cloudflare Blog — caching](https://blog.cloudflare.com/tag/cache/)
