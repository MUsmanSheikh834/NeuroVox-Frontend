# 08 — Accessibility

**Anchors:** `components/layout/skip-link.tsx` · `components/layout/route-announcer.tsx` ·
`components/ui/form.tsx` · `__tests__/components/a11y.test.tsx`

Accessibility here is structural, not a pass at the end. Three pieces of infrastructure do most of
the work — a skip link, a route announcer, and form primitives that wire ARIA for you — and the
rules below are mostly about not defeating them.

## What the app already does for you

### Skip link

`SkipLink` renders as the first child of `<body>` (`app/[locale]/layout.tsx:90`), visually hidden
until focused. It is the WCAG 2.4.1 "Bypass Blocks" requirement: a keyboard user can jump past the
header and sidebar on every route instead of tabbing through them.

It targets `MAIN_CONTENT_ID` (`skip-link.tsx:6`), which is the id **every layout must put on its
`<main>`**. Export and import that constant rather than typing `"main-content"` — a layout whose
`<main>` has a different id silently breaks the link, and no test catches it.

Note `focus:start-4` rather than `focus:left-4` (`skip-link.tsx:15`) — even the skip link is
RTL-correct.

### Route announcer

This one fixes a bug every client-side-routed app has and few notice.

On a full page load the browser resets focus to the top of the document. **A client-side route
change does not.** React swaps the DOM and focus stays on whatever link was clicked — which may no
longer exist. A keyboard user then tabs from a stale position, and a screen reader announces
nothing at all, because as far as it is concerned the page never changed.

`RouteAnnouncer` (`route-announcer.tsx:23`) moves focus to `<main>` after each navigation, which
fixes both. Two details that matter if you touch it:

- **Every layout's `<main>` needs `tabIndex={-1}`**, making it focusable programmatically without
  entering the tab order.
- It **skips the first render** deliberately — the initial load already behaves correctly.

### Form primitives

`Form` / `FormField` / `FormItem` / `FormLabel` / `FormControl` / `FormMessage` wire `htmlFor`,
`aria-invalid` and `aria-describedby` between label, control and error message. Build a field by
hand with a bare `<label>` and `<input>` and you lose all three — the field looks identical and is
unusable with a screen reader. See [03](./03-forms-and-validation.md).

## Rules

**Semantic HTML first.** It gets you most of the way for free. ARIA is for what HTML genuinely
cannot express — not a substitute for the right element.

**Interactive elements are `<button>` or `<a>`.** Never a `div` with `onClick`. A div is not
focusable, does not fire on Enter or Space, has no role, and is invisible to assistive technology.
If it navigates, it is an `<a>`; if it acts, it is a `<button>`.

**Every input has a visible `<Label htmlFor>`.** A placeholder is not a label — it disappears on
focus and is not announced reliably.

**One `<h1>` per page, no skipped levels.** Heading structure is how screen-reader users navigate;
`h1 → h3` reads as a missing section.

**Icon-only buttons carry `aria-label`.** The icon is decorative; the label is the only name.

**Decorative images get `alt=""`.** Not a missing `alt` — an empty one, which tells assistive tech
to skip it. A missing `alt` makes it announce the filename.

**Duplicate landmarks get distinct `aria-label`s.** Two `<nav>` elements are indistinguishable
otherwise.

**Focus must stay visible.** The primitives ship `focus-visible` rings (`button.tsx:8`). Never
`outline: none` without a replacement indicator.

**Respect `prefers-reduced-motion`** for anything that moves more than a few pixels.

**Colour is never the only signal.** Pair it with text, an icon, or a shape — see the token pairs
in [07](./07-styling.md) for contrast.

## Testing it

`__tests__/components/a11y.test.tsx` runs `jest-axe` over rendered components and asserts no
violations. Add a case when you build a component with meaningful structure — a form, a dialog, a
data table.

**Know what axe covers.** It catches the mechanical failures: an input with no label, insufficient
contrast, a broken `aria-describedby` reference, a skipped heading level. It **cannot** judge
whether the experience is usable — whether focus order makes sense, whether a modal traps focus,
whether an error is announced when it appears. Those need a manual keyboard pass.

**The five-minute manual check**, worth doing on any new interactive surface:

1. Tab through it. Is the order sensible? Is focus always visible?
2. Operate everything with the keyboard alone — Enter, Space, Escape, arrows.
3. Open a dialog. Is focus moved in, trapped, and restored on close?
4. Trigger a validation error. Is it announced, and can you get to the field?
5. Zoom to 200%. Does anything overlap or get cut off?

## Extending it

- New layout → `<main id={MAIN_CONTENT_ID} tabIndex={-1}>`, importing the constant.
- New form → build from the `ui/form.tsx` primitives; add an axe case.
- New dialog → use the Radix primitive, which handles focus trap, restore and Escape. Do not
  hand-roll one.
- New icon-only control → `aria-label` from the message catalogue, not a hardcoded string.

## Anti-patterns

| Pattern                               | What goes wrong                                           |
| ------------------------------------- | --------------------------------------------------------- |
| `<div onClick>`                       | Not focusable, no keyboard activation, no role            |
| Placeholder used as a label           | Disappears on focus; unreliably announced                 |
| Hand-built label + input              | `aria-describedby` / `aria-invalid` silently missing      |
| Icon-only button with no `aria-label` | Announced as "button", with no indication of what it does |
| Missing `alt` on a decorative image   | Filename announced                                        |
| `outline: none` with no replacement   | Keyboard users lose their position entirely               |
| Skipped heading level                 | Reads as a missing section                                |
| `<main>` without `tabIndex={-1}`      | Route announcer cannot focus it; navigation is silent     |
| `<main>` with a different id          | Skip link silently broken                                 |
| Two `<nav>`s without labels           | Indistinguishable in a landmark list                      |
| Custom dialog without focus trap      | Focus escapes behind the overlay                          |

## Cost & when to revisit

**The cost is small and front-loaded** — the infrastructure already exists, and using the
primitives is less work than not using them. The recurring cost is the manual keyboard pass, which
automation cannot replace.

**Revisit if** you add a complex widget axe cannot meaningfully check — a drag-and-drop reorder, a
virtualised grid, a rich text editor. Those need explicit keyboard interaction tests, not just an
axe assertion.

## Checklist

- [ ] `<main id={MAIN_CONTENT_ID} tabIndex={-1}>` in every layout
- [ ] Interactive elements are `<button>`/`<a>`, never a `div` with a handler
- [ ] Every input has a visible associated label
- [ ] One `<h1>`; no skipped heading levels
- [ ] Icon-only buttons have a translated `aria-label`
- [ ] Decorative images have `alt=""`
- [ ] Duplicate landmarks have distinct `aria-label`s
- [ ] Focus is visible everywhere; no bare `outline: none`
- [ ] Dialogs trap and restore focus (use the Radix primitive)
- [ ] New structural components have an axe case
- [ ] Manual keyboard pass done on new interactive surfaces
