# 07 — Styling & the Design System

**Anchors:** `app/globals.css` · `components/ui/` · `components.json` ·
`lib/tailwind-utils/utils.ts` · `providers/theme-provider.tsx`

Tailwind CSS v4, configured entirely in CSS. There is no `tailwind.config.js` — v4 reads its theme
from `@theme` in `app/globals.css`, and `components.json:7` records the empty config path so the
shadcn CLI does not go looking for one.

## Tokens, not colours

Every colour is a CSS custom property in `oklch`, declared per theme class and exposed to Tailwind
through `@theme inline`:

```
:root { --primary: oklch(0.205 0 0); … }     ← light
.dark { --primary: oklch(0.985 0 0); … }     ← dark
.ocean { --primary: oklch(0.58 0.15 210); … } ← a custom theme

@theme inline { --color-primary: var(--primary); … }  ← makes `bg-primary` resolve
```

**Use the semantic utility, never a raw colour.** `bg-primary`, `text-muted-foreground`,
`border-border`, `bg-destructive`. A literal `bg-neutral-900` or `text-[#111]` is correct in
exactly one theme and wrong in the other three, and nothing will tell you.

**Colours come in pairs.** Every surface token has a matching `-foreground` guaranteed to have
sufficient contrast on it. Use `bg-card text-card-foreground` together; mixing a surface from one
pair with text from another is how contrast failures get shipped.

**`oklch` is deliberate.** It is perceptually uniform, so `--primary/90` in a hover state darkens by
the same visual amount at every hue — which `hsl` does not do.

## Theming

`color-scheme` is set on every theme class (`globals.css:12`, `:52`, `:89`). This is what tells the
browser to render _its own_ surfaces to match — form controls, scrollbars, the canvas behind
overscroll, the caret. Theme tokens alone reach none of those, so without it a dark page still
flashes a white canvas and draws light-styled native widgets.

**A custom theme is a sibling of `light` or of `dark`, not a third thing.** `.ocean` is a
light-scheme theme (`globals.css:84-87`), which is why the `dark:` utilities inside the shadcn
components correctly do not apply under it. If you add a dark variant of a custom theme, give it
its own class **and** `color-scheme: dark`.

Theme switching is `next-themes` via `providers/theme-provider.tsx`. Do not reimplement it — it
runs a pre-paint script to set the class before first paint, which is what prevents the flash of
the wrong theme. A `useEffect`-based version cannot.

## `components/ui/` is vendored, not a dependency

These are shadcn primitives copied into the repo. That is the point: they are yours to edit, and
they are not going to change under you on a `npm update`.

**Read the file before using one.** They carry more behaviour than their name suggests —
`button.tsx:8` alone handles focus-visible rings, `aria-invalid` styling, disabled state, and icon
sizing for any `svg` child.

**Edit the primitive rather than wrapping it.** A wrapper that adds one variant fragments the
system: two components now decide what a button looks like. Add the variant to the `cva` block
instead — that is why `cva` is there.

**An unused primitive is inventory, not dead code.** Do not delete `components/ui/popover.tsx`
because nothing imports it yet.

**Composition over configuration.** A component with fourteen boolean props is a design failure
that compounds. Radix primitives compose (`Form` + `FormField` + `FormItem`) for exactly this
reason; follow the shape when you build app-level components.

## Where a style belongs

| Kind of style                          | Home                                           |
| -------------------------------------- | ---------------------------------------------- |
| One-off layout for one component       | Tailwind utilities in the JSX                  |
| A variant of a shared component        | The `cva` block in `components/ui/<thing>.tsx` |
| A new colour or radius                 | A token in `globals.css`, all theme classes    |
| Genuinely global (resets, `dir` rules) | `globals.css` base layer                       |

`cn()` (`lib/tailwind-utils/utils.ts`) merges class names with conflict resolution — later classes
win. Always use it when accepting a `className` prop; plain template interpolation leaves both
conflicting utilities in the string and the winner is whichever Tailwind emitted last.

## RTL

Logical properties only. This belongs to [06](./06-i18n-and-rtl.md), and it applies to every class
you write here: `ms-`/`me-`, `ps-`/`pe-`, `start-`/`end-`, `text-start`/`text-end`,
`border-s`/`border-e`, `rounded-s*`/`rounded-e*`.

## Extending it

**Adding a token:** add the variable to `:root`, `.dark` **and** every custom theme class, then map
it in `@theme inline`. Miss a theme and that theme inherits nothing — the variable is simply
undefined there.

**Adding a primitive:** use the shadcn CLI so it lands in `components/ui/` with the repo's aliases
(`components.json:13-19`), then read what it generated before using it.

**Adding a theme:** copy the full token block, set `color-scheme` to match the scheme it is a
sibling of, and give it a class name. Every token must be present — there is no fallback.

## Anti-patterns

| Pattern                                    | What goes wrong                                              |
| ------------------------------------------ | ------------------------------------------------------------ |
| `bg-neutral-900`, `text-[#111]`            | Correct in one theme, wrong in the others                    |
| Mixing surface and foreground across pairs | Contrast failures                                            |
| New theme class without `color-scheme`     | Native controls, scrollbars and canvas stay the wrong scheme |
| Token added to `:root` only                | Undefined in `.dark` and `.ocean`                            |
| Wrapping a primitive to add a variant      | Two sources of truth for one component's appearance          |
| Template-string `className` merging        | Conflicting utilities both survive; last-emitted wins        |
| Reimplementing theme switching             | Flash of wrong theme on first paint                          |
| Deleting an unused `components/ui/` file   | Removing inventory, not dead code                            |
| Physical direction utilities               | Breaks `ur` and `ar`                                         |

## Cost & when to revisit

**The cost is that every new token is an edit in every theme block** — currently four places. That
is the price of themes being data rather than conditionals in components.

**Revisit if** the number of themes grows past three or four. At that point generating the theme
blocks from a token source beats maintaining them by hand.

**Note:** `--destructive-foreground` in `:root` (`globals.css`) is set to a red rather than a
contrasting light colour. It works because `button.tsx` uses `text-white` explicitly on the
destructive variant rather than the token. If you start relying on that token pair generally,
check its contrast first.

## Checklist

- [ ] Semantic tokens only; no raw colour utilities or arbitrary hex values
- [ ] Surface and foreground used as matching pairs
- [ ] New tokens added to every theme class and mapped in `@theme inline`
- [ ] Custom theme classes set `color-scheme`
- [ ] Variants added to the primitive's `cva` block, not to a wrapper
- [ ] `cn()` used wherever a `className` prop is merged
- [ ] Logical properties only
- [ ] Primitive read before use; unused primitives left in place
