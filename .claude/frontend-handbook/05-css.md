# 05 — CSS

> Modern CSS is a genuinely different language from the one most engineers learned. Container
> queries, cascade layers, logical properties, `:has()`, and nesting removed most of the reasons
> CSS-in-JS existed.

**Status:** Verified July 2026. Baseline: container queries **Widely available**, cascade layers,
`:has()`, nesting, `@property`, subgrid all Baseline. Anchor positioning is an active Interop
2026 focus area.

---

## Overview

**The 2026 state of play.** Three things changed the calculus:

1. **The platform caught up.** Container queries, `:has()`, nesting, cascade layers, `@property`,
   `color-mix()`, `oklch()`, subgrid, and logical properties are all shipping. Most of what
   Sass and CSS-in-JS provided is now native.
2. **Runtime CSS-in-JS lost.** Not on aesthetics — on architecture. Emotion and styled-components
   require a client runtime, which conflicts with Server Components. styled-components entered
   maintenance mode. The winners are **utility CSS (Tailwind)**, **CSS Modules**, and
   **zero-runtime CSS-in-JS** (vanilla-extract, Panda CSS, StyleX).
3. **Tailwind v4 rewrote itself around native CSS.** CSS-first config via `@theme`, custom
   properties everywhere, a Rust-based engine (Oxide), and no `tailwind.config.js` required.
   This repository uses Tailwind v4.

---

## Core Concepts

### 1. The Cascade, Specificity, and Cascade Layers

**Cascade order** (later wins):

1. Origin & importance (user-agent → user → author; `!important` reverses the order)
2. **Cascade layers** (`@layer`) — layer order beats specificity
3. Specificity (inline > ID > class/attr/pseudo-class > element)
4. Source order

**`@layer`** ✅ — the fix for specificity wars. Declaration order of layers determines priority,
_regardless of selector specificity_. A single class in a later layer beats an ID selector in an
earlier one.

```css
/* Declare the order ONCE, up front. This is the whole architecture. */
@layer reset, base, tokens, components, utilities, overrides;

@layer components {
  .card {
    padding: 1rem;
  } /* specificity 0,1,0 */
}
@layer utilities {
  .p-0 {
    padding: 0;
  } /* wins — later layer, despite equal specificity */
}

/* Unlayered styles beat ALL layered styles. Use this deliberately, not accidentally. */
```

**Why this matters practically:** it lets you consume a third-party stylesheet without an
`!important` war. Wrap it in an early layer: `@import 'vendor.css' layer(vendor);` and every one
of your styles now wins by default.

**Specificity rules worth remembering:**

- `:where()` has **zero** specificity — the correct tool for resets and defaults you want easily
  overridden.
- `:is()` takes the specificity of its _most specific_ argument.
- `:not()` takes the specificity of its argument.

```css
/* Zero-specificity defaults — a consumer's single class overrides these */
:where(h1, h2, h3) {
  margin-block: 0;
}
```

**⛔ `!important`** in application code is always a symptom. The legitimate uses: overriding
third-party styles you don't control, and utility classes in a framework (Tailwind uses it only
under `!` prefix, deliberately).

---

### 2. Container Queries ✅

**What.** Style an element based on the size (or style) of its _container_, not the viewport.

**Why this is the single biggest CSS advance for component architecture:** a media query asks
"how big is the screen?" A component doesn't care about the screen — it cares how much room _it_
has. A card in a sidebar and the same card in a main column should look different, and media
queries fundamentally cannot express that. This is what makes components truly portable.

```css
.card-grid {
  container-type: inline-size; /* establishes a query container */
  container-name: card; /* optional but recommended for nesting clarity */
  /* shorthand: container: card / inline-size; */
}

@container card (min-width: 400px) {
  .card {
    grid-template-columns: 200px 1fr;
  }
}

/* Container query units — relative to the container, not the viewport */
.card h2 {
  font-size: clamp(1rem, 5cqi, 2rem);
} /* cqi = 1% of container inline size */
```

**Container query units:** `cqw`, `cqh`, `cqi` (inline), `cqb` (block), `cqmin`, `cqmax`.

**`container-type` gotcha:** `inline-size` applies **size containment on the inline axis**, which
means the container's inline size can no longer depend on its contents. `container-type: size`
constrains both axes and will collapse a height-auto element. Use `inline-size` by default.

**Style queries** ✅ — query a container's custom property value:

```css
@container style(--theme: dark) {
  .card {
    background: #111;
  }
}
```

**Anchored container queries** 🧪 — query which fallback position an anchor-positioned element
resolved to. Part of Interop 2026; check support before shipping.

**In Tailwind v4:** `@container` on the parent, `@sm:`, `@md:` etc. as container-relative
variants:

```html
<div class="@container">
  <div class="grid @md:grid-cols-2 @lg:grid-cols-3">…</div>
</div>
```

**When to use media queries instead:** page-level layout decisions (sidebar shown/hidden),
`prefers-color-scheme`, `prefers-reduced-motion`, print. Media queries answer "what kind of
device/context is this?" Container queries answer "how much room do I have?"

---

### 3. Logical Properties ✅

**What.** Direction-agnostic properties that map to physical sides based on writing mode.

**Why.** If you support RTL languages (Arabic, Hebrew, Farsi, Urdu), logical properties mean you
write your stylesheet **once**. The alternative is a mirrored stylesheet or a `[dir="rtl"]`
override for every rule — which nobody maintains correctly.

| Physical                       | Logical                                    |
| ------------------------------ | ------------------------------------------ |
| `margin-left` / `right`        | `margin-inline-start` / `-end`             |
| `margin-left` + `margin-right` | `margin-inline`                            |
| `margin-top` + `margin-bottom` | `margin-block`                             |
| `padding-left` …               | `padding-inline-start` …                   |
| `border-left` …                | `border-inline-start` …                    |
| `top`/`bottom`/`left`/`right`  | `inset-block-start` / `inset-inline-end` … |
| `width` / `height`             | `inline-size` / `block-size`               |
| `text-align: left`             | `text-align: start`                        |

```css
/* One rule, correct in LTR and RTL */
.callout {
  padding-inline: 1rem;
  border-inline-start: 4px solid var(--accent);
  margin-block-end: 1.5rem;
}
```

Tailwind v4 uses logical properties for `ps-*`/`pe-*`/`ms-*`/`me-*` and `start-*`/`end-*`. Use
those rather than `pl-*`/`pr-*` in any app that will be localized.

**When physical properties are still correct:** genuinely physical things — a drop shadow's
offset, a decorative element pinned to the visual top-right regardless of language.

---

### 4. Grid & Flexbox — the decision

**Flexbox** — one dimension, content-driven sizing. Items size themselves and the container
distributes remaining space.
**Grid** — two dimensions, container-driven sizing. You define the tracks; items go into them.

**Practical rule:** _content-out_ → flex. _Layout-in_ → grid.

```css
/* Flex: a nav bar. Items size to content; space distributed. */
.nav {
  display: flex;
  align-items: center;
  gap: 1rem;
}
.nav__spacer {
  margin-inline-start: auto;
}

/* Grid: a responsive card grid with NO media queries at all */
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
  gap: 1.5rem;
}
/* min(300px, 100%) prevents overflow on viewports narrower than 300px — the classic bug */

/* Grid: the holy grail app shell */
.app {
  display: grid;
  min-block-size: 100dvh;
  grid-template:
    "header header" auto
    "side   main" 1fr
    "footer footer" auto / 250px 1fr;
}

/* Subgrid: children align to the PARENT grid's tracks — solves the
   "make all card titles line up regardless of content length" problem */
.card {
  display: grid;
  grid-row: span 3;
  grid-template-rows: subgrid;
}
```

**Modern sizing tools:**

```css
/* Fluid type without media queries — the clamp() pattern */
font-size: clamp(1rem, 0.75rem + 1.5vw, 2rem);
/*                min   preferred(fluid)  max  */

/* Viewport units: use dvh/svh/lvh, not vh — mobile browser chrome makes vh wrong */
min-block-size: 100dvh; /* dynamic — accounts for the collapsing URL bar */

/* Intrinsic sizing */
width: min-content | max-content | fit-content(20ch);

/* Prevent overflow from long unbreakable strings */
min-inline-size: 0; /* the flex/grid child overflow fix */
overflow-wrap: break-word;
```

**`aspect-ratio`** ✅ — replaces the padding-top hack entirely and prevents CLS:

```css
.thumb {
  aspect-ratio: 16 / 9;
  object-fit: cover;
}
```

---

### 5. Modern Selectors & Nesting

**`:has()`** ✅ — the "parent selector" that also does much more. It's a _relational_ selector:

```css
/* Style a card differently when it contains an image */
.card:has(img) {
  grid-template-columns: 120px 1fr;
}

/* Form validation styling without JS */
.field:has(input:invalid:not(:placeholder-shown)) {
  --border: var(--color-danger);
}

/* Layout responds to sibling presence */
main:has(+ aside) {
  max-inline-size: 65ch;
}

/* Quantity queries — style based on how many children there are */
.grid:has(> :nth-child(4)) {
  grid-template-columns: repeat(2, 1fr);
}
```

⚠️ `:has()` is not cheap on very large DOMs with broad selectors. Scope it (`.card:has(img)`, not
`*:has(img)`).

**Native nesting** ✅ — but keep it shallow. Nesting is how Sass codebases became unmaintainable;
the same trap exists natively.

```css
.card {
  padding: 1rem;

  & > h2 {
    font-size: 1.25rem;
  }
  &:hover {
    border-color: var(--accent);
  }

  /* Nested at-rules are the best use of nesting */
  @media (width >= 48rem) {
    padding: 2rem;
  }
  @container (min-width: 400px) {
    display: grid;
  }
}
```

**Rule: max 2–3 levels.** Deeper nesting produces high-specificity selectors that are hard to
override and impossible to grep for.

**Range syntax in media queries** ✅ — `@media (400px <= width < 800px)` is clearer than
`min-width`/`max-width` and avoids the off-by-one-pixel gap.

---

### 6. Colors & Design Tokens

**Modern color** ✅:

```css
:root {
  /* oklch: perceptually uniform. Equal lightness values LOOK equally light,
     which hsl() famously does not achieve. Use it for generating scales. */
  --brand-500: oklch(0.62 0.19 265);
  --brand-600: oklch(0.55 0.19 265); /* just lower L — the hue stays consistent */

  /* color-mix: derive colors without a build step */
  --brand-hover: color-mix(in oklch, var(--brand-500), black 12%);
  --brand-subtle: color-mix(in oklch, var(--brand-500) 12%, transparent);

  /* relative color syntax — modify a channel of an existing color */
  --brand-faded: oklch(from var(--brand-500) l c h / 0.4);
}
```

**Token architecture — three tiers.** This is the structure every mature design system converges
on:

```css
@layer tokens {
  :root {
    /* 1. PRIMITIVE — raw values, no meaning. Never used directly in components. */
    --blue-500: oklch(0.62 0.19 265);
    --gray-50: oklch(0.98 0 0);
    --gray-900: oklch(0.21 0 0);
    --space-4: 1rem;

    /* 2. SEMANTIC — meaning, not appearance. THIS is what components use. */
    --color-bg: var(--gray-50);
    --color-fg: var(--gray-900);
    --color-accent: var(--blue-500);
    --color-border: var(--gray-200);
    --color-danger: var(--red-600);

    /* 3. COMPONENT — only when a component genuinely needs its own knob */
    --button-padding-inline: var(--space-4);
    --button-radius: var(--radius-md);
  }

  /* Dark mode: ONLY the semantic tier flips. Primitives never change. */
  [data-theme="dark"] {
    --color-bg: var(--gray-950);
    --color-fg: var(--gray-50);
    --color-border: var(--gray-800);
  }
}
```

**Why the tiers matter:** if a component references `--blue-500` directly, dark mode requires
touching every component. If it references `--color-accent`, dark mode is one block of overrides.
This is the difference between a design system that scales and one that doesn't.

**`@property`** ✅ — register a custom property so it's typed, has a fallback, and **can be
animated**. Untyped custom properties cannot be transitioned:

```css
@property --gradient-angle {
  syntax: "<angle>";
  initial-value: 0deg;
  inherits: false;
}
.card {
  background: linear-gradient(var(--gradient-angle), …);
  transition: --gradient-angle 400ms;
}
.card:hover {
  --gradient-angle: 180deg;
} /* now this actually animates */
```

---

### 7. Dark Mode

**Three approaches, and when each is right:**

| Approach                          | Pros                           | Cons                                  | Use when                   |
| --------------------------------- | ------------------------------ | ------------------------------------- | -------------------------- |
| `prefers-color-scheme` only       | Zero JS, no flash, respects OS | No user override                      | Content sites, docs        |
| `class`/`data-theme` attribute ✅ | User can choose                | Needs a blocking script to avoid FOUC | Apps — the standard choice |
| `light-dark()` CSS function ✅    | Compact, native                | Still needs `color-scheme` set        | Simple token flips         |

```css
/* light-dark() — reads the computed color-scheme */
:root {
  color-scheme: light dark;
}
body {
  background: light-dark(white, #111);
}
```

**Preventing the flash (FOUC)** — the only reliable way is a synchronous, blocking inline script
in `<head>` that sets the attribute before first paint. `next-themes` ✅ (used in this repo) does
exactly this:

```html
<script>
  // Inline, blocking, before any CSS renders
  (function () {
    var t =
      localStorage.theme || (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light");
    document.documentElement.dataset.theme = t;
    document.documentElement.style.colorScheme = t;
  })();
</script>
```

**Always set `color-scheme`.** It makes form controls, scrollbars, and the default page
background match the theme. Forgetting it produces white scrollbars in dark mode.

**Dark mode design rules** (not just technical):

- Don't use pure black (`#000`) — it causes halation against white text. Use `#0a0a0a`–`#121212`.
- Reduce saturation in dark mode. Vivid colors vibrate against dark backgrounds.
- Elevation is expressed by _lighter_ surfaces in dark mode, not by shadows (shadows are
  invisible on dark).
- Re-check contrast ratios. A palette that passes AA in light mode frequently fails in dark.

---

### 8. Animations & Motion

**The performance rule:** animate `transform` and `opacity` only. Those are composited — no
layout, no paint. Everything else costs you frames. Use `will-change` sparingly and remove it
after the animation (it permanently promotes a layer and costs memory).

```css
/* Modern entry/exit animations without JS */
@starting-style {
  /* ✅ animate from an initial state on first render */
  .toast {
    opacity: 0;
    transform: translateY(1rem);
  }
}
.toast {
  opacity: 1;
  transform: translateY(0);
  transition:
    opacity 200ms,
    transform 200ms,
    display 200ms allow-discrete;
}

/* Animate to display:none — transition-behavior makes discrete properties animatable */
.modal {
  display: none;
  transition:
    display 200ms allow-discrete,
    opacity 200ms;
}
.modal[open] {
  display: block;
}
```

**Scroll-driven animations** ✅ — run entirely on the compositor, no scroll listener, no jank:

```css
@keyframes fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
.reveal {
  animation: fade-in linear both;
  animation-timeline: view(); /* driven by the element's position in the viewport */
  animation-range: entry 0% cover 30%;
}
```

**View Transitions API** ✅ — cross-document and same-document morphing transitions:

```css
@view-transition {
  navigation: auto;
} /* cross-document, MPA transitions */
.hero {
  view-transition-name: hero;
} /* this element morphs between pages */
```

React 19.2 exposes `<ViewTransition>` for the React-driven case — see [03 — React](./03-react.md).

**`prefers-reduced-motion` is not optional.** Vestibular disorders are real and motion can cause
genuine nausea. Wrap every non-essential animation:

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

Note: reduced motion means _reduce_, not _remove_. Replacing a slide with a cross-fade is often
better than removing the transition entirely — the user still gets the state-change signal.

---

### 9. Tailwind CSS v4

**What changed from v3** (this repo is on v4):

| v3                                    | v4                                                           |
| ------------------------------------- | ------------------------------------------------------------ |
| `tailwind.config.js`                  | **CSS-first**: `@theme { }` in your CSS                      |
| `@tailwind base/components/utilities` | `@import "tailwindcss";`                                     |
| PostCSS + JS engine                   | Rust (Oxide) engine, much faster                             |
| `theme()` function                    | Native CSS variables — every token is a real custom property |
| `@layer components` (Tailwind's)      | Native `@layer`                                              |
| Arbitrary variants via plugins        | `@utility` and `@variant` directives                         |

```css
/* app/globals.css */
@import "tailwindcss";

@theme {
  --color-brand-500: oklch(0.62 0.19 265);
  --font-display: "Geist", sans-serif;
  --radius-card: 0.75rem;
  --breakpoint-3xl: 120rem;
}
/* Every one of those generates utilities: bg-brand-500, font-display, rounded-card, 3xl: */

@utility scrollbar-none {
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
}

@variant hocus (&:hover, &:focus-visible);
```

**Because v4 tokens are real CSS variables**, you can read them anywhere:
`var(--color-brand-500)` in a canvas, an inline style, or a JS animation library. That was
awkward in v3.

**Tailwind best practices that hold up at scale:**

1. ✅ **Extract components, not `@apply` classes.** `@apply` recreates the problems Tailwind
   solved — indirection, dead CSS, unclear specificity. If markup repeats, make a React
   component.
2. ✅ **Use CVA (`class-variance-authority`) for variants** — this repo already does. It gives you
   typed variants with a single source of truth:

```ts
const button = cva("inline-flex items-center rounded-md font-medium transition-colors", {
  variants: {
    variant: {
      default: "bg-primary text-primary-foreground hover:bg-primary/90",
      outline: "border border-input bg-background hover:bg-accent",
      ghost: "hover:bg-accent hover:text-accent-foreground",
    },
    size: { sm: "h-8 px-3 text-sm", md: "h-10 px-4", lg: "h-12 px-6" },
  },
  defaultVariants: { variant: "default", size: "md" },
});
```

3. ✅ **`cn()` = `clsx` + `tailwind-merge`.** Without `tailwind-merge`, a `className` prop can't
   reliably override a base class — you get `p-2 p-4` and the cascade picks by source order in
   the generated stylesheet, not by your intent.

```ts
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
```

4. ✅ **Semantic token names in `@theme`**, not raw colors. `--color-primary`, not
   `--color-blue-500`, so theming is one edit.
5. ✅ **Prettier plugin for class sorting** (`prettier-plugin-tailwindcss`) — eliminates an entire
   category of pointless PR comments.
6. ⚠️ **Don't fight it with arbitrary values everywhere.** Occasional `w-[347px]` is fine; a
   codebase full of them means your token scale is wrong.
7. ⚠️ **Long class strings are the real cost.** Accept it, or use CVA + component extraction to
   contain it. Do not build a `styles.ts` object of class strings — you lose editor
   IntelliSense and the sorting plugin.

**The honest Tailwind tradeoff:** you trade readable markup for colocated, deletable, zero-runtime
styles with no naming burden and no dead CSS. Teams that value markup readability above all else
legitimately prefer CSS Modules. This repository uses Tailwind.

---

### 10. CSS Architecture — choosing an approach

| Approach                           | Runtime cost      | RSC-compatible | Type-safe                | Best for                                                            |
| ---------------------------------- | ----------------- | -------------- | ------------------------ | ------------------------------------------------------------------- |
| **Tailwind v4** ✅                 | Zero              | ✅             | Via CVA                  | Product apps, design systems, teams that want speed                 |
| **CSS Modules** ✅                 | Zero              | ✅             | With `typed-css-modules` | Teams that prefer semantic class names; framework-agnostic          |
| **vanilla-extract** ✅             | Zero (build-time) | ✅             | ✅ Fully                 | Design systems needing TS-authored tokens + variants                |
| **Panda CSS** ✅                   | Zero              | ✅             | ✅                       | Teams wanting a styled-system API with static extraction            |
| **StyleX** ✅                      | Near-zero         | ✅             | ✅                       | Very large codebases (Meta's — atomic output, strong encapsulation) |
| **Emotion / styled-components** ⚠️ | **Runtime**       | ❌ Client-only | Partial                  | Legacy. styled-components is in maintenance mode                    |
| **Plain CSS + layers** ✅          | Zero              | ✅             | ❌                       | Small projects, content sites, when you want zero tooling           |

**Why runtime CSS-in-JS lost:** it requires a client-side runtime to compute and inject styles,
which cannot run in a Server Component. Combined with the serialization cost per render and the
bundle overhead, its architectural position became untenable when RSC arrived. This isn't a taste
verdict — the maintainers of styled-components said as much when moving to maintenance mode.

**BEM / ITCSS / SMACSS** ⚠️ — still coherent methodologies, and BEM naming remains useful inside
CSS Modules. But cascade layers solve the specificity problem BEM was invented to work around,
more directly.

---

## Best Practices

- ✅ `@layer` order declared once, at the top of your entry stylesheet.
- ✅ Container queries for component-level responsiveness; media queries for page-level.
- ✅ Logical properties throughout (mandatory if you localize).
- ✅ Three-tier tokens: primitive → semantic → component.
- ✅ `oklch()` for color, `color-mix()` for derivations.
- ✅ `clamp()` for fluid type/space instead of breakpoint stacks.
- ✅ `dvh`/`svh`, never bare `vh`.
- ✅ `aspect-ratio` on every media container (prevents CLS).
- ✅ Animate only `transform`/`opacity`.
- ✅ `prefers-reduced-motion` respected globally.
- ✅ `color-scheme` set alongside any dark theme.
- ✅ `:where()` for zero-specificity defaults.
- ✅ A modern reset (Josh Comeau's or Andy Bell's), in a `reset` layer.

---

## Anti-patterns

| Anti-pattern                              | Why                                                           | Instead                              |
| ----------------------------------------- | ------------------------------------------------------------- | ------------------------------------ |
| ⛔ `!important` in app code               | Escalation war; nothing can override it                       | Cascade layers                       |
| ⛔ ID selectors for styling               | Specificity 1,0,0 — nearly unoverridable                      | Classes                              |
| ⛔ `* { transition: all }`                | Animates properties you never intended, including layout ones | Name the properties                  |
| ⛔ Fixed `px` heights on text containers  | Breaks with user font-size settings and translations          | `min-height` + intrinsic sizing      |
| ⛔ `outline: none` without a replacement  | Destroys keyboard accessibility                               | `:focus-visible` with a visible ring |
| ⚠️ Deep nesting (4+ levels)               | High specificity, ungreppable                                 | Max 2–3                              |
| ⚠️ Magic numbers (`margin-top: 37px`)     | Unexplainable, breaks on change                               | Tokens / intrinsic sizing            |
| ⚠️ `vh` on mobile                         | Mobile chrome makes it wrong                                  | `dvh`/`svh`                          |
| ⚠️ Physical properties in a localized app | Breaks RTL                                                    | Logical properties                   |
| ⚠️ `@apply` as a component abstraction    | Recreates the problems Tailwind solves                        | React components + CVA               |
| ⚠️ Raw color tokens in components         | Dark mode requires touching everything                        | Semantic tokens                      |
| ⚠️ `z-index: 9999`                        | Escalation                                                    | A documented z-index scale in tokens |

---

## Architecture

```css
/* app/globals.css — a complete, scalable entry point */
@layer reset, base, tokens, components, utilities;

@import "tailwindcss"; /* Tailwind manages its own internal layers */

@layer reset {
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }
  * {
    margin: 0;
  }
  body {
    -webkit-font-smoothing: antialiased;
    line-height: 1.5;
  }
  img,
  picture,
  video,
  canvas,
  svg {
    display: block;
    max-inline-size: 100%;
  }
  input,
  button,
  textarea,
  select {
    font: inherit;
  }
  p,
  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    overflow-wrap: break-word;
  }
  :target {
    scroll-margin-block-start: 4rem;
  }
}

@theme {
  /* tokens — see the token section */
}

@layer base {
  :root {
    color-scheme: light dark;
  }
  body {
    background: var(--color-bg);
    color: var(--color-fg);
  }
  :focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }
}
```

**File organization:**

```
styles/
  globals.css        # layer order, imports, reset, base
  tokens.css         # @theme — the design token source of truth
  utilities.css      # @utility definitions
components/ui/*.tsx  # component styles live WITH the component (Tailwind/CVA)
```

**The principle: colocate.** A style that only one component uses should live with that component
so deleting the component deletes the style. Global stylesheets accumulate dead CSS that nobody
dares remove.

---

## Performance

**Cost model:** CSS is **render-blocking**. The browser will not paint until CSSOM is built.

**The levers:**

1. **Inline critical CSS**, defer the rest. Next.js does this for you with CSS Modules and
   Tailwind's extracted output.
2. **`content-visibility: auto`** ✅ — the highest-leverage single CSS property for long pages.
   Skips rendering work for off-screen sections entirely:

```css
.section {
  content-visibility: auto;
  contain-intrinsic-size: auto 500px; /* size estimate — prevents scrollbar jumping */
}
```

3. **`contain`** — isolate layout/paint/style so a change in a subtree can't invalidate the whole
   page. `contain: layout paint` on independent widgets.
4. **Avoid expensive properties in animations:** `box-shadow`, `filter`, `backdrop-filter`, and
   large `border-radius` on animated elements are all costly. Animate a pseudo-element's opacity
   instead of animating the shadow itself.
5. **Scope broad selectors.** `*:has()`, deep descendant selectors, and `:nth-child` on huge
   lists cost style-recalculation time.
6. **Font loading:** `font-display: swap` (or `optional` for non-critical), `preload` the one
   critical font, subset it, and use `size-adjust`/`ascent-override` on the fallback to eliminate
   the layout shift when the real font swaps in. `next/font` does the last part automatically.

**Bundle size:** Tailwind's output is proportional to the _distinct utilities you use_, not to
your app size — typically 8–15KB gzipped even for large apps. Unused CSS in hand-written
stylesheets is the bigger problem, and it's invisible without tooling.

---

## Accessibility

- **Never remove focus indicators.** Use `:focus-visible` so the ring appears for keyboard users
  and not on mouse click. The ring must have 3:1 contrast against adjacent colors (WCAG 2.2
  **2.4.11 Focus Appearance**).
- **Contrast:** 4.5:1 for body text, 3:1 for large text (≥18.66px bold / 24px) and UI components.
  Verify in **both** themes.
- **Never convey information by color alone.** Add an icon, text, or pattern.
- **Respect `prefers-reduced-motion`** and `prefers-contrast`.
- **`text-align: justify`** ⚠️ creates "rivers" of whitespace that harm dyslexic readers. Avoid.
- **Minimum target size 24×24 CSS px** (WCAG 2.2 **2.5.8**). Use padding to reach it, not a
  larger visual element.
- **Don't disable zoom.** `user-scalable=no` and `maximum-scale=1` are accessibility failures.
- **`line-height ≥ 1.5`** for body text; **`max-inline-size: 65–75ch`** for readable measure.
- **Respect user font sizes** — use `rem` for type, not `px`.

Full treatment: [12 — Accessibility](./12-accessibility.md).

---

## Examples

**A fully responsive card with zero media queries:**

```css
.card-list {
  container-type: inline-size;
}

.card {
  display: grid;
  gap: 1rem;
  padding: clamp(1rem, 4cqi, 2rem);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
}

@container (min-width: 30rem) {
  .card {
    grid-template-columns: minmax(0, 1fr) 2fr;
    align-items: start;
  }
}

.card:has(.card__badge--urgent) {
  border-color: var(--color-danger);
}
.card__title {
  font-size: clamp(1rem, 3cqi, 1.5rem);
  text-wrap: balance;
}
.card__body {
  max-inline-size: 65ch;
  text-wrap: pretty;
}
```

`text-wrap: balance` ✅ (headings — evens out line lengths) and `text-wrap: pretty` ✅ (body —
prevents orphans) are small, free typography wins.

**A z-index scale that prevents escalation wars:**

```css
@theme {
  --z-base: 0;
  --z-dropdown: 1000;
  --z-sticky: 1100;
  --z-overlay: 1200;
  --z-modal: 1300;
  --z-popover: 1400;
  --z-toast: 1500;
}
```

Better still: use the top layer (`<dialog>`, `popover` attribute) and sidestep z-index entirely
for overlays.

---

## Production Example

**shadcn/ui + Radix + Tailwind + CVA** (this repository's stack) is the dominant pattern for
React design systems in 2026. The architecture:

- **Radix** provides behavior and accessibility (focus trap, keyboard nav, ARIA) with zero styles.
- **Tailwind** provides appearance.
- **CVA** provides typed variants.
- **`cn()`** (clsx + tailwind-merge) makes class overriding predictable.
- **The CLI copies source into your repo** — you own it, no upgrade treadmill.

The key architectural insight worth internalizing: **behavior and appearance are separate
concerns with separate lifecycles.** A visual redesign shouldn't risk breaking focus management.

**GitHub Primer** and **Adobe Spectrum** are the reference examples of the three-tier token
architecture at scale, both with published token specs worth reading.

**Josh Comeau's CSS reset** and **Andy Bell's modern reset** are the two resets worth using; both
are short enough to read and understand entirely, which is the point.

---

## Interview Notes

**Q: Container queries vs media queries?**
Media queries respond to the viewport; container queries respond to the parent container. Container
queries make components genuinely portable — the same card can render differently in a sidebar
and a main column without knowing where it is. Strong answer mentions `container-type: inline-size`
containment implications and `cqi` units.

**Q: How do cascade layers change specificity?**
Layer order takes precedence over specificity entirely. A class in a later layer beats an ID in an
earlier one. Unlayered styles beat all layered styles. This eliminates `!important` for
third-party overrides.

**Q: Explain the stacking context.**
A new stacking context is created by: `position` + `z-index` (not `auto`), `opacity < 1`,
`transform`, `filter`, `will-change`, `isolation: isolate`, `contain: paint`, and being in the top
layer. Inside a stacking context, `z-index` is relative to that context only — which is why
`z-index: 9999` sometimes doesn't work.

**Q: Why animate only `transform` and `opacity`?**
They're composited — the GPU handles them without layout or paint. Animating `width`/`top` forces
layout on every frame, which at 60fps means 16.6ms budget per frame gets blown.

**Q: How do you implement dark mode without a flash?**
A blocking inline script in `<head>` that reads localStorage/`prefers-color-scheme` and sets an
attribute on `<html>` before first paint, plus semantic tokens so only one block of overrides is
needed, plus `color-scheme` so native controls match.

**Q: What is `:has()` and when is it costly?**
A relational pseudo-class that styles an element based on its descendants/siblings. Costly when
unscoped (`*:has(...)`) or on very large DOMs, because the engine must re-evaluate on subtree
changes.

**Q: Why did runtime CSS-in-JS fall out of favor?**
It requires a client runtime, which is incompatible with Server Components; plus per-render
serialization cost and bundle overhead. Zero-runtime alternatives (vanilla-extract, Panda,
StyleX) or utility CSS give the same authoring ergonomics with static output.

---

## Checklist

**Architecture**

- [ ] Cascade layer order declared once
- [ ] Three-tier tokens (primitive → semantic → component)
- [ ] Component styles colocated with components
- [ ] Documented z-index scale (or top layer used)
- [ ] Modern reset in a `reset` layer

**Responsive**

- [ ] Container queries for components
- [ ] `clamp()` for fluid type/space
- [ ] `dvh`/`svh` not `vh`
- [ ] Logical properties (mandatory if localized)
- [ ] No horizontal overflow at 320px width

**Performance**

- [ ] Only `transform`/`opacity` animated
- [ ] `content-visibility: auto` on long off-screen sections
- [ ] `aspect-ratio` on media (no CLS)
- [ ] Fonts: `swap`, preloaded, subset, fallback metrics adjusted
- [ ] No unscoped `*:has()`

**Accessibility**

- [ ] `:focus-visible` ring on every interactive element, 3:1 contrast
- [ ] Text contrast ≥4.5:1 in **both** themes
- [ ] `prefers-reduced-motion` honored
- [ ] `color-scheme` set
- [ ] Targets ≥24×24px
- [ ] Zoom not disabled; `rem` for type

---

## References

**Official**

- [MDN CSS Reference](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference)
- [MDN — Container size and style queries](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_size_and_style_queries)
- [MDN — Cascade layers](https://developer.mozilla.org/en-US/docs/Web/CSS/@layer)
- [web.dev — Baseline 2026](https://web.dev/baseline/2026) · [Baseline](https://web.dev/baseline)
- [Interop 2026](https://web.dev/blog/interop-2026)
- [Chrome — What's new in web UI (I/O 2026)](https://developer.chrome.com/blog/new-in-web-ui-io26)
- [web.dev — Learn CSS](https://web.dev/learn/css)

**Tailwind**

- [Tailwind CSS v4.0](https://tailwindcss.com/blog/tailwindcss-v4) · [Upgrade guide](https://tailwindcss.com/docs/upgrade-guide)
- [Theme variables](https://tailwindcss.com/docs/configuration) · [Functions and directives](https://tailwindcss.com/docs/functions-and-directives)
- [class-variance-authority](https://cva.style/docs) · [tailwind-merge](https://github.com/dcastil/tailwind-merge)

**Practitioners**

- [Josh Comeau — CSS for JS Developers](https://css-for-js.dev/) · [Custom CSS Reset](https://www.joshwcomeau.com/css/custom-css-reset/) · [Interactive Guide to Flexbox](https://www.joshwcomeau.com/css/interactive-guide-to-flexbox/)
- [Andy Bell — A modern CSS reset](https://piccalil.li/blog/a-more-modern-css-reset/) · [Every Layout](https://every-layout.dev/)
- [Ahmad Shadeed](https://ishadeed.com/) — the best practical CSS deep dives
- [Una Kravets / Adam Argyle — Chrome CSS team](https://developer.chrome.com/blog)

**Zero-runtime CSS-in-JS**

- [vanilla-extract](https://vanilla-extract.style/) · [Panda CSS](https://panda-css.com/) · [StyleX](https://stylexjs.com/)
