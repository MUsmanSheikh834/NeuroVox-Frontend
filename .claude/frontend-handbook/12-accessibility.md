# 12 — Accessibility

> WCAG 2.2, semantic HTML, focus, keyboard, and the practices that make a product usable by
> everyone — including the majority of engineers who will never test with a screen reader.

**Status:** Verified July 2026. Baseline: **WCAG 2.2** (W3C Recommendation). WCAG 3.0 remains a
working draft — do not plan against it yet.

---

## Overview

**Why this matters, in the order that actually motivates teams:**

1. **Users.** Roughly 1 in 6 people globally has a disability. Temporary and situational
   impairments (a broken arm, bright sunlight, holding a baby, a noisy train) affect everyone.
2. **Legal.** The **European Accessibility Act** became enforceable in June 2025 for consumer
   products and services sold in the EU. In the US, ADA Title II now has a formal WCAG 2.1 AA
   technical standard for state and local government, and private-sector litigation continues at
   high volume. This is a compliance requirement, not a nice-to-have.
3. **Quality.** Accessible markup is better markup. Semantic HTML, keyboard support, and
   meaningful labels correlate strongly with maintainable, testable code.
4. **SEO.** Semantic structure, alt text, and heading hierarchy are directly what crawlers use.

**The single most important fact:** semantic HTML gets you ~80% of accessibility for free. Most
accessibility failures come from _replacing_ native elements with divs, then failing to
reimplement what the browser gave you.

---

## Core Concepts

### 1. POUR — the four WCAG principles

| Principle          | Means                                        | Examples                                                         |
| ------------------ | -------------------------------------------- | ---------------------------------------------------------------- |
| **Perceivable**    | Users can perceive the information           | Alt text, captions, contrast, no color-only meaning              |
| **Operable**       | Users can operate the interface              | Keyboard access, enough time, no seizure triggers, visible focus |
| **Understandable** | Content and operation are comprehensible     | Clear language, predictable behavior, helpful errors             |
| **Robust**         | Works with current and future assistive tech | Valid HTML, correct ARIA, standard patterns                      |

**Conformance levels:** A (minimum) → **AA (the legal and practical target)** → AAA (aspirational;
not required for whole sites, and some criteria are impractical for most content).

**Target AA.** Every regulation and procurement standard that references WCAG references AA.

---

### 2. Semantic HTML — the highest-leverage practice

```html
<!-- ❌ Div soup: no landmarks, no roles, no keyboard, no structure -->
<div class="header">
  <div class="nav">
    <div class="link" onclick="navigate()">Home</div>
  </div>
</div>
<div class="main">
  <div class="title">Welcome</div>
</div>

<!-- ✅ Semantic: landmarks for navigation, real interactive elements, heading structure -->
<header>
  <nav aria-label="Main">
    <ul>
      <li><a href="/">Home</a></li>
    </ul>
  </nav>
</header>
<main id="main">
  <h1>Welcome</h1>
</main>
```

**What semantic elements give you for free:**

| Element                                          | Free behavior                                                                                  |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `<button>`                                       | Focusable, Enter/Space activation, `role="button"`, disabled semantics, form submission        |
| `<a href>`                                       | Focusable, Enter activation, context menu, open-in-new-tab, link role, appears in AT link list |
| `<input>`/`<label>`                              | Label association, autofill, mobile keyboard type, validation, form submission                 |
| `<nav>`/`<main>`/`<aside>`/`<header>`/`<footer>` | Landmarks — screen reader users navigate by these                                              |
| `<h1>`–`<h6>`                                    | Document outline — the primary navigation method for screen reader users                       |
| `<table>` + `<th scope>`                         | Row/column association announced with each cell                                                |
| `<dialog>`                                       | Focus trap, Escape to close, top layer, backdrop, `::backdrop`                                 |
| `<details>`/`<summary>`                          | Disclosure widget with keyboard support                                                        |
| `<fieldset>`/`<legend>`                          | Groups related controls; the legend is announced with each control                             |

**Headings are navigation.** Screen reader users jump between headings the way sighted users
scan. Rules:

- One `<h1>` per page, describing the page.
- Never skip levels (`h2` → `h4` is a bug).
- Headings describe structure, not styling. Use CSS for size.
- Every landmark region should have a heading, or an `aria-label` if there's no visible heading.

**Landmarks:** provide `<header>`, `<nav>`, `<main>`, `<aside>`, `<footer>`. Label duplicates:
`<nav aria-label="Main">` and `<nav aria-label="Breadcrumb">`.

**Skip link** — the first focusable element on the page:

```html
<a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
  Skip to main content
</a>
```

Without it, a keyboard user tabs through 40 nav links on every single page.

---

### 3. ARIA — and when not to use it

**The First Rule of ARIA: don't use ARIA.** If a native element does the job, use it. Bad ARIA is
worse than no ARIA — it actively lies to assistive technology.

**The five rules:**

1. Use native HTML if you possibly can.
2. Don't change native semantics (`<h2 role="tab">` — put the role on a wrapper instead).
3. All interactive ARIA controls must be usable by keyboard.
4. Don't put `role="presentation"` or `aria-hidden="true"` on a **focusable** element — you create
   something a keyboard user can reach but a screen reader can't see.
5. Every interactive element needs an accessible name.

**The ARIA properties that actually come up:**

```html
<!-- Naming -->
<button aria-label="Close">×</button>
<!-- when there's no visible text -->
<section aria-labelledby="sect-h"><h2 id="sect-h">…</h2></section>
<input aria-describedby="hint err" />
<!-- supplementary info -->

<!-- State -->
<button aria-expanded="false" aria-controls="menu">Menu</button>
<button aria-pressed="true">Bold</button>
<!-- toggle button -->
<div role="tab" aria-selected="true">…</div>
<input aria-invalid="true" aria-errormessage="err" />
<button aria-busy="true">Saving…</button>
<li aria-current="page"><a href="/now">Current</a></li>

<!-- Relationships -->
<div role="tabpanel" aria-labelledby="tab-1">…</div>
<ul role="listbox" aria-activedescendant="opt-3">
  …
</ul>
<!-- focus stays on the input -->

<!-- Hiding -->
<span aria-hidden="true">🎉</span>
<!-- decorative; NOT on focusable -->
<div inert>…</div>
<!-- fully non-interactive subtree -->
```

**Accessible name computation, in priority order:**
`aria-labelledby` → `aria-label` → native label (`<label for>`, `alt`, `<legend>`) → element
content → `title`.

**WCAG 2.5.3 (Label in Name):** if there's visible text, the accessible name must _contain_ it.
A button reading "Submit" with `aria-label="Send form"` breaks voice control — the user says
"click Submit" and nothing happens.

**`aria-live` regions** — for content that changes without user action:

```html
<!-- polite: announced when the user is idle. Default for status updates. -->
<div role="status" aria-live="polite">3 results found</div>

<!-- assertive: interrupts immediately. Reserve for errors and urgent info. -->
<div role="alert" aria-live="assertive">Payment failed</div>
```

**Live region gotchas:** the region must exist in the DOM **before** the content changes —
inserting a live region and its content simultaneously often announces nothing. Render an empty
live region on mount and populate it.

---

### 4. Keyboard Accessibility

**Everything must be operable by keyboard.** No exceptions. This is WCAG 2.1.1 Level A, and it's
the criterion that fails most often.

**Focus order must follow the visual order.** CSS `order`, `flex-direction: row-reverse`, and
absolute positioning can decouple DOM order from visual order — creating a focus path that jumps
around the screen. Test by tabbing.

**`tabindex` rules:**

| Value | Meaning                                                                            | Use                                               |
| ----- | ---------------------------------------------------------------------------------- | ------------------------------------------------- |
| `0`   | Focusable, in natural DOM order                                                    | Making a custom widget focusable                  |
| `-1`  | Programmatically focusable, not in tab order                                       | Roving tabindex; focus targets after route change |
| `> 0` | ⛔ **Never.** Creates a separate, higher-priority tab order that breaks everything | Never                                             |

**Roving tabindex** — the pattern for composite widgets (toolbars, tabs, menus, grids). Exactly
one item has `tabIndex={0}`; the rest `-1`. Arrow keys move focus and shift which is 0. This is
why Tab skips _past_ a toolbar rather than through all 12 buttons.

**Keyboard traps** — a user must always be able to Tab out. The only legitimate trap is a modal
dialog, and it must be escapable with Escape.

**Standard keys by widget** — from the ARIA Authoring Practices Guide:

| Widget         | Keys                                                          |
| -------------- | ------------------------------------------------------------- |
| Button         | Enter, Space                                                  |
| Link           | Enter                                                         |
| Checkbox       | Space                                                         |
| Radio group    | Arrows move **and select**; Tab enters/exits the group        |
| Select/Listbox | Arrows, Home/End, type-ahead, Enter, Escape                   |
| Tabs           | Arrows switch, Tab moves into the panel                       |
| Menu           | Arrows, Escape, type-ahead, Home/End                          |
| Dialog         | Escape closes; focus trapped inside                           |
| Combobox       | Arrows navigate, Enter selects, Escape closes, typing filters |
| Slider         | Arrows ±step, Home/End, PageUp/Down ±large step               |
| Tree           | Arrows navigate, Left/Right collapse/expand                   |

**Custom keyboard shortcuts (WCAG 2.1.4)** — a single-character shortcut must be disableable,
remappable, or active only when a component has focus. Otherwise a speech-input user saying a
word triggers it.

---

### 5. Focus Management

**Visible focus is mandatory (WCAG 2.4.7).** `outline: none` without a replacement is the most
common accessibility bug in styled applications.

```css
/* :focus-visible shows the ring for keyboard users, not on mouse click */
:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
  border-radius: 2px;
}
/* Remove the default only where you provide your own */
:focus:not(:focus-visible) {
  outline: none;
}
```

**WCAG 2.2 added 2.4.11 (Focus Appearance):** the focus indicator must have at least 3:1 contrast
against adjacent colors and be at least as large as a 2px perimeter. A 1px light-gray outline
fails.

**When to move focus programmatically:**

| Event                         | Move focus to                                                          |
| ----------------------------- | ---------------------------------------------------------------------- |
| Dialog opens                  | Into the dialog (first focusable, or the heading with `tabindex="-1"`) |
| Dialog closes                 | Back to the trigger element                                            |
| SPA route change              | The main `<h1>` (with `tabindex="-1"`) or the `<main>` landmark        |
| Form submit fails             | The first invalid field                                                |
| Item deleted from a list      | The next item, or the list container                                   |
| Content revealed by an action | Into the new content, if it's the point of the action                  |

**SPA route changes are the most-missed case.** A traditional page load announces the new page
title. Client-side routing does not — the screen reader user has no idea anything happened.

```tsx
export function RouteAnnouncer() {
  const pathname = usePathname();
  const [message, setMessage] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    setMessage(`Navigated to ${document.title}`);
    headingRef.current?.focus(); // move focus so the user's context follows
  }, [pathname]);

  return (
    <div role="status" aria-live="polite" className="sr-only">
      {message}
    </div>
  );
}
```

**`<dialog>`** ✅ — native focus trap, Escape handling, top layer, and `::backdrop`. Use
`showModal()` (not `show()`) for modal behavior. It handles what most hand-rolled modals get
wrong. Radix and React Aria remain worth using for the additional edge cases (scroll lock,
nested dialogs, pointer-down-outside semantics).

**`inert`** ✅ — make background content non-interactive and invisible to AT:

```tsx
<main inert={modalOpen ? "" : undefined}>…</main>
```

---

### 6. Forms

Forms are where accessibility failures have the highest user cost — a failed form means a failed
task.

```html
<form novalidate>
  <!-- suppress native bubbles; provide your own accessible errors -->
  <div>
    <label for="email">Email address</label>
    <input
      id="email"
      name="email"
      type="email"
      autocomplete="email"
      required
      aria-describedby="email-hint email-error"
      aria-invalid="true"
    />
    <p id="email-hint">We'll never share this.</p>
    <p id="email-error" role="alert">Enter a valid email address.</p>
  </div>

  <fieldset>
    <legend>Notification preferences</legend>
    <label><input type="radio" name="notify" value="all" /> All</label>
    <label><input type="radio" name="notify" value="none" /> None</label>
  </fieldset>
</form>
```

**The rules:**

- ✅ **Visible label on every input.** A placeholder is not a label — it disappears on focus,
  fails contrast, and breaks autofill.
- ✅ **`autocomplete`** (WCAG 1.3.5) — `email`, `current-password`, `new-password`, `given-name`,
  `postal-code`, `one-time-code`, `cc-number`. This is both a WCAG criterion and a real UX win.
- ✅ **Errors in text, adjacent to the field**, linked via `aria-describedby`, announced with
  `role="alert"`.
- ✅ **On submit failure, move focus to the first invalid field** and provide an error summary at
  the top with links to each field.
- ✅ **`<fieldset>` + `<legend>`** for radio/checkbox groups — otherwise the group's question is
  never announced.
- ✅ **Required indication in text**, not just an asterisk or a color.
- ✅ **WCAG 2.2 — 3.3.7 Redundant Entry**: don't ask for the same information twice in a process.
- ✅ **WCAG 2.2 — 3.3.8 Accessible Authentication**: don't require a cognitive test (puzzle,
  memorization, transcription) to log in. Allow paste on password and OTP fields — blocking it
  is a WCAG failure, not just an annoyance.
- ⛔ Errors conveyed by color alone.
- ⛔ Clearing the form on error.
- ⛔ Disabling submit as a validation gate — a disabled button gives no way to discover what's
  wrong. `aria-disabled="true"` with a real submit handler that shows errors is better.

---

### 7. Visual Design

**Contrast (WCAG 1.4.3, 1.4.11):**

| Element                                     | Minimum                                  |
| ------------------------------------------- | ---------------------------------------- |
| Body text                                   | **4.5:1**                                |
| Large text (≥24px, or ≥18.66px bold)        | **3:1**                                  |
| UI components and graphical objects         | **3:1**                                  |
| Focus indicator vs adjacent colors (2.4.11) | **3:1**                                  |
| Disabled elements                           | Exempt — but still make them perceivable |

Check contrast in **both** light and dark themes. A palette that passes in light mode frequently
fails in dark.

**Never use color alone (WCAG 1.4.1).** ~8% of men have some form of color vision deficiency. Add
an icon, text, underline, or pattern.

```tsx
// ❌ Color only
<span className="text-red-600">Failed</span>

// ✅ Icon + text + color
<span className="text-red-600"><XCircle aria-hidden="true" /> Failed</span>
```

**Text resizing (WCAG 1.4.4, 1.4.10):**

- Text must scale to 200% without loss of content or function → use `rem`, not `px`, for type.
- Content must reflow at 320px width without horizontal scrolling.
- Never `user-scalable=no` or `maximum-scale=1`.

**Target size (WCAG 2.5.8, new in 2.2):** minimum **24×24 CSS px**, with exceptions for inline
links in text. 44×44 is the recommended size for primary touch targets. Use padding to expand the
hit area without changing the visual size.

**Motion (WCAG 2.3.3, 2.2.2):**

- Respect `prefers-reduced-motion`.
- Anything auto-playing longer than 5 seconds needs pause/stop/hide controls.
- Nothing flashes more than 3 times per second (seizure risk — this is Level A).

**WCAG 2.2 — 2.4.11/2.4.12 Focus Not Obscured:** a focused element must not be hidden behind a
sticky header or footer. This is an extremely common bug with sticky navigation. Fix with
`scroll-margin-block-start` matching your header height.

---

### 8. Images & Media

```html
<!-- Informative: describe the INFORMATION, not the picture -->
<img src="chart.png" alt="Sales rose 40% between January and June 2026" />

<!-- Decorative: empty alt. Present the attribute — NEVER omit it -->
<img src="swirl.svg" alt="" />

<!-- Functional: describe the ACTION -->
<a href="/"><img src="logo.svg" alt="Acme home" /></a>

<!-- Complex: short alt + long description -->
<img src="complex.png" alt="Quarterly revenue chart" aria-describedby="chart-desc" />
<div id="chart-desc">Full data table or narrative description…</div>

<!-- Icon buttons: the accessible name is on the button, icon hidden -->
<button aria-label="Delete item"><TrashIcon aria-hidden="true" /></button>
```

**Alt text rules:**

- Describe the _purpose_ in context, not the appearance.
- Don't start with "Image of" — the screen reader already says "image."
- `alt=""` for decorative images. Omitting `alt` entirely makes screen readers read the filename.
- If the image is inside a link, the alt describes the link destination.

**Video and audio:**

- **Captions** for all prerecorded video with audio (1.2.2, Level A).
- **Audio descriptions** for visual information not conveyed in the audio (1.2.5, AA).
- **Transcripts** for audio-only content.
- **No autoplay with sound.**
- Custom players must be fully keyboard-accessible.

---

### 9. Testing for Accessibility

**Automated tools catch ~30–40% of issues.** Necessary, insufficient, and often mistaken for
complete coverage.

**The testing stack:**

| Layer          | Tool                                         | Catches                                                 |
| -------------- | -------------------------------------------- | ------------------------------------------------------- |
| Lint           | `eslint-plugin-jsx-a11y`                     | Missing alt, invalid ARIA, `onClick` on non-interactive |
| Unit/component | `vitest-axe` / `jest-axe` + RTL role queries | Violations per component                                |
| E2E            | `@axe-core/playwright`                       | Violations per page, in real browsers                   |
| Browser        | axe DevTools, Lighthouse, WAVE, ARC Toolkit  | Manual auditing                                         |
| Manual         | Keyboard, screen reader, zoom, high contrast | **Everything that matters most**                        |

**The manual tests that find the most, in order:**

1. **Unplug your mouse.** Complete the primary user flow with keyboard only. Can you reach
   everything? Can you see where focus is? Can you escape every overlay?
2. **Zoom to 200% and 400%.** Does content reflow, or does it clip and scroll horizontally?
3. **Screen reader.** VoiceOver (Mac: `Cmd+F5`), NVDA (Windows, free), or TalkBack (Android).
   Navigate by headings (`H`), by landmarks (`D`), by links. Does it make sense?
4. **Turn off CSS.** Does the content still read in a logical order?
5. **Simulate color vision deficiency** (Chrome DevTools → Rendering → Emulate vision
   deficiencies).

**Screen reader / browser pairings that matter** (behavior differs meaningfully):
NVDA + Firefox, JAWS + Chrome, VoiceOver + Safari, TalkBack + Chrome.

**Include disabled users in testing.** Nothing substitutes for watching an actual screen reader
user attempt your product. Organizations that do this find categories of problems no checklist
contains.

---

## Best Practices

- ✅ Semantic HTML first; ARIA only when HTML can't express it.
- ✅ Everything keyboard-operable, with visible focus at 3:1 contrast.
- ✅ One `<h1>`, no skipped heading levels, landmarks on every page.
- ✅ Skip link as the first focusable element.
- ✅ Focus managed on dialogs, route changes, and form errors.
- ✅ Every input: visible label, `autocomplete`, correct `type`.
- ✅ Errors in text, adjacent, `role="alert"`, linked with `aria-describedby`.
- ✅ Contrast ≥4.5:1 body / 3:1 UI, verified in both themes.
- ✅ Never color alone.
- ✅ Targets ≥24×24px.
- ✅ `prefers-reduced-motion` honored.
- ✅ Alt text describing purpose; `alt=""` for decorative.
- ✅ `eslint-plugin-jsx-a11y` + axe in CI, plus a manual pass per release.
- ✅ Use Radix / React Aria rather than hand-rolling complex widgets.

---

## Anti-patterns

| Anti-pattern                                           | Impact                                    | Fix                                   |
| ------------------------------------------------------ | ----------------------------------------- | ------------------------------------- |
| ⛔ `<div onClick>`                                     | Not focusable, no keyboard, no role       | `<button>`                            |
| ⛔ `outline: none` with no replacement                 | Keyboard users cannot see where they are  | `:focus-visible` ring                 |
| ⛔ `tabindex` > 0                                      | Breaks the entire tab order of the page   | `0` or `-1` only                      |
| ⛔ Placeholder as label                                | Disappears, low contrast, breaks autofill | `<label>`                             |
| ⛔ Empty links/buttons (icon only, no name)            | Announced as "button" — meaningless       | `aria-label`                          |
| ⛔ Missing `alt` attribute                             | Screen reader reads the filename          | `alt=""` or descriptive text          |
| ⛔ Color as the only signal                            | Invisible to ~8% of users                 | Icon + text                           |
| ⛔ Auto-playing audio                                  | Masks screen reader output entirely       | Never autoplay with sound             |
| ⛔ `user-scalable=no`                                  | Low-vision users cannot zoom              | Remove it                             |
| ⛔ Keyboard traps                                      | User is stuck; must reload the page       | Escape + focus restore                |
| ⛔ `aria-hidden` on a focusable element                | Focusable but invisible to AT             | `inert`, or remove from tab order too |
| ⚠️ Skipped heading levels                              | Breaks document navigation                | Sequential levels                     |
| ⚠️ Generic link text ("click here")                    | Meaningless in the AT link list           | Descriptive text                      |
| ⚠️ Live region added at the same moment as its content | Often announces nothing                   | Render the region empty on mount      |
| ⚠️ Focus obscured by a sticky header                   | User can't see the focused element        | `scroll-margin-block-start`           |
| ⚠️ Automated tools as the whole strategy               | Misses ~2/3 of issues                     | Manual keyboard + SR testing          |
| ⚠️ Hand-rolled combobox/modal/menu                     | Almost always subtly wrong                | Radix / React Aria                    |

---

## Architecture

**Make accessibility structural, not a review step:**

1. **Primitives layer.** All interactive components come from Radix/React Aria. Accessibility is
   implemented once, correctly, and every consumer inherits it.
2. **Lint.** `eslint-plugin-jsx-a11y` in `recommended` or `strict`, as an error.
3. **CI.** axe checks on key pages/components; fail the build on new violations.
4. **Storybook.** `@storybook/addon-a11y` gives per-story feedback during development, when it's
   cheapest to fix.
5. **Definition of Done.** Keyboard-operable + visible focus + accessible names + contrast
   verified, before a PR is approved.
6. **Templates.** A PR template with an accessibility checkbox catches more than any audit.
7. **Ownership.** Someone owns accessibility. Otherwise everyone assumes someone else checked.

**The accessibility debt problem:** retrofitting is 10–100× more expensive than building it in.
An audit that produces 400 issues on an existing app is a project, not a sprint. The only
sustainable approach is preventing new violations while paying down old ones opportunistically.

---

## Performance

Accessibility and performance overlap more than people expect:

- **Semantic HTML is smaller** than div soup with ARIA patches.
- **INP is an accessibility metric.** A UI that doesn't respond for 500ms is harder to use for
  people with motor or cognitive impairments — they may click again, causing duplicate actions.
- **`prefers-reduced-motion` reduces work** — you skip animations entirely.
- **`prefers-reduced-data`** 🧪 lets you serve lighter assets to users on metered connections.
- **Virtualized lists break screen reader navigation and Ctrl+F.** This is a genuine
  performance/accessibility tension. Mitigate with `aria-setsize`/`aria-posinset` and by always
  providing search/filter as an alternative to scrolling.
- **Skeleton screens need `role="status"`** or the loading state is silent to AT.

---

## Examples

**An accessible modal (native `<dialog>`):**

```tsx
function Modal({ open, onClose, title, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open)
      dialog.showModal(); // showModal, not show — gives the focus trap
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose} // fires on Escape too
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }} // backdrop click
      aria-labelledby="modal-title"
      className="backdrop:bg-black/50 rounded-lg p-6"
    >
      <h2 id="modal-title">{title}</h2>
      {children}
      <button onClick={onClose} aria-label="Close dialog">
        ×
      </button>
    </dialog>
  );
}
```

Native `<dialog>` gives you: focus trap, Escape, focus restore, top layer, and `::backdrop`.

**An accessible data table:**

```tsx
<table>
  <caption className="sr-only">Invoices, sorted by date, newest first</caption>
  <thead>
    <tr>
      <th scope="col" aria-sort={sort === 'date' ? 'descending' : 'none'}>
        <button onClick={() => setSort('date')}>
          Date <SortIcon aria-hidden="true" />
        </button>
      </th>
      <th scope="col">Amount</th>
    </tr>
  </thead>
  <tbody>
    {invoices.map(inv => (
      <tr key={inv.id}>
        <th scope="row">{inv.date}</th>   {/* row header — announced with every cell in the row */}
        <td>{inv.amount}</td>
      </tr>
    ))}
  </tbody>
</table>
<div role="status" aria-live="polite" className="sr-only">
  {`Sorted by ${sort}, ${invoices.length} invoices`}
</div>
```

**The `sr-only` utility** (visually hidden but available to screen readers):

```css
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
/* Reveal on focus — essential for skip links */
.focus\:not-sr-only:focus {
  position: static;
  width: auto;
  height: auto;
  margin: 0;
  overflow: visible;
  clip-path: none;
  white-space: normal;
}
```

⚠️ Do **not** use `display: none`, `visibility: hidden`, or `width: 0` for this — those hide
content from screen readers too.

---

## Production Example

**GOV.UK Design System** is the gold standard for publicly-documented accessible components. Every
component page includes research findings, known issues, and the specific assistive-technology
combinations tested. It is the single best free resource for "how should this component actually
behave."

**Adobe React Aria / React Spectrum** is the most thoroughly tested accessibility implementation
in the React ecosystem. It handles internationalization of dates and numbers, platform-specific
touch and pointer behavior, screen-reader quirks per browser+AT pair, and accessible
drag-and-drop. If accessibility is a compliance requirement, this is the most defensible choice.

**Radix UI** is the pragmatic default for most React teams — excellent accessibility, unstyled,
and the foundation of shadcn/ui (this repository's stack).

**Deque, TetraLogical, and Scott O'Hara** publish the most reliable practical writing. Scott
O'Hara's articles on individual elements (`<dialog>`, `<details>`, buttons, `inert`) are
definitive and frequently update as browser behavior changes.

**Microsoft's Inclusive Design toolkit** reframes disability as a mismatch between a person and
their environment, including temporary and situational impairments — the framing that most
effectively gets engineering teams to care.

---

## Interview Notes

**Q: How do you make a custom dropdown accessible?**
`role="combobox"` with `aria-expanded`, `aria-controls`, `aria-activedescendant`; listbox with
`role="option"`/`aria-selected`; arrow keys move the active option without moving DOM focus;
Escape closes; type-ahead; results count in a live region. Then the honest answer: use React Aria
or Radix, because getting this right across AT combinations is a specialist job.

**Q: What does semantic HTML buy you?**
Free keyboard support, correct roles, landmark navigation, form association, mobile keyboard
types, and the document outline screen reader users navigate by. Replacing `<button>` with
`<div>` means reimplementing all of it — and missing something.

**Q: Explain `aria-live` and its failure mode.**
`polite` announces when idle, `assertive` interrupts. The failure mode: inserting the live region
and its content at the same time often announces nothing — the region must exist first.

**Q: What are the WCAG contrast requirements?**
4.5:1 body text, 3:1 large text and UI components, 3:1 for focus indicators (2.4.11). Check both
themes.

**Q: How do you handle focus in an SPA?**
Announce the route change via a live region and move focus to the main heading (with
`tabindex="-1"`). Without this, screen reader users get no indication that anything changed.

**Q: What can automated accessibility testing NOT catch?**
Whether alt text is meaningful, whether focus order is logical, whether error messages are
understandable, whether a keyboard user can complete the task, whether an announcement makes
sense. ~60–70% of issues require manual testing.

**Q: `aria-label` vs `aria-labelledby` vs a visible label?**
Visible `<label>` is best — it helps everyone, including cognitive and voice-control users.
`aria-labelledby` references existing visible text. `aria-label` is a last resort for
icon-only controls, and if there's visible text the accessible name must contain it (2.5.3).

**Q: What's new in WCAG 2.2?**
Focus Not Obscured (2.4.11/2.4.12), Focus Appearance (2.4.13), Dragging Movements (2.5.7),
Target Size Minimum (2.5.8), Consistent Help (3.2.6), Redundant Entry (3.3.7), and Accessible
Authentication (3.3.8/3.3.9) — the last of which means don't block paste on password fields.

---

## Checklist

**Structure**

- [ ] Semantic elements, not div soup
- [ ] One `<h1>`; no skipped levels
- [ ] Landmarks present and labelled where duplicated
- [ ] Skip link as the first focusable element
- [ ] Page `<title>` unique and descriptive
- [ ] `<html lang>` set (and per-element `lang` on foreign phrases)

**Keyboard**

- [ ] Every interaction keyboard-operable
- [ ] Focus order matches visual order
- [ ] Visible focus at ≥3:1 contrast
- [ ] No `tabindex` > 0
- [ ] No keyboard traps (except escapable modals)
- [ ] Focus not obscured by sticky elements

**Focus management**

- [ ] Dialogs: focus in, trapped, Escape, restored on close
- [ ] Route changes: announced + focus moved
- [ ] Form errors: focus to first invalid field
- [ ] Background `inert` when a modal is open

**Forms**

- [ ] Visible label on every input
- [ ] `autocomplete` set
- [ ] Errors in text, adjacent, `role="alert"`, `aria-describedby`
- [ ] `<fieldset>`/`<legend>` for grouped controls
- [ ] Paste allowed on password/OTP fields
- [ ] Required state communicated in text

**Visual**

- [ ] Contrast ≥4.5:1 / 3:1, verified in both themes
- [ ] Never color alone
- [ ] Zoom to 200% works; reflow at 320px
- [ ] Targets ≥24×24px
- [ ] `prefers-reduced-motion` honored
- [ ] No content flashing >3×/second

**Content**

- [ ] Meaningful alt text; `alt=""` for decorative
- [ ] Descriptive link text
- [ ] Captions and transcripts for media
- [ ] Plain language; expand abbreviations on first use

**Process**

- [ ] `eslint-plugin-jsx-a11y` as an error
- [ ] axe in CI
- [ ] Manual keyboard pass per release
- [ ] Screen reader pass on primary flows
- [ ] Accessibility in the definition of done

---

## References

**Standards**

- [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [How to Meet WCAG (Quick Reference)](https://www.w3.org/WAI/WCAG22/quickref/)
- [ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/) ← the pattern reference
- [WAI-ARIA 1.2](https://www.w3.org/TR/wai-aria-1.2/)
- [ARIA in HTML](https://www.w3.org/TR/html-aria/) — which roles are allowed on which elements
- [European Accessibility Act](https://ec.europa.eu/social/main.jsp?catId=1202)

**Learning**

- [MDN — Accessibility](https://developer.mozilla.org/en-US/docs/Web/Accessibility)
- [web.dev — Learn Accessibility](https://web.dev/learn/accessibility)
- [GOV.UK Design System](https://design-system.service.gov.uk/) ← best component documentation anywhere
- [Inclusive Components (Heydon Pickering)](https://inclusive-components.design/)
- [Scott O'Hara's blog](https://www.scottohara.me/) — definitive per-element writing
- [A11y Project Checklist](https://www.a11yproject.com/checklist/)
- [Deque University](https://dequeuniversity.com/)

**Tools**

- [axe DevTools](https://www.deque.com/axe/devtools/) · [WAVE](https://wave.webaim.org/) · [ARC Toolkit](https://www.tpgi.com/arc-platform/arc-toolkit/)
- [eslint-plugin-jsx-a11y](https://github.com/jsx-eslint/eslint-plugin-jsx-a11y)
- [`@axe-core/playwright`](https://playwright.dev/docs/accessibility-testing) · [vitest-axe](https://github.com/chaance/vitest-axe)
- [`@storybook/addon-a11y`](https://storybook.js.org/addons/@storybook/addon-a11y)
- [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/)
- [NVDA](https://www.nvaccess.org/) (free) · VoiceOver (built into macOS/iOS)

**Libraries**

- [React Aria](https://react-spectrum.adobe.com/react-aria/) · [Radix UI](https://www.radix-ui.com/primitives) · [Ark UI](https://ark-ui.com/)
