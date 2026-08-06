# Styling & Theming

[← Internationalisation](./04-internationalisation.md) · [Docs index](./README.md)

---

Tailwind CSS 4, configured in CSS rather than JavaScript. There is no
`tailwind.config.js` — everything lives in `app/globals.css`.

## How `globals.css` is organised

| Section                  | What it holds                                              |
| ------------------------ | ---------------------------------------------------------- |
| `@import`                | Tailwind and `tw-animate-css`                              |
| `@custom-variant`        | Defines the `dark:` variant                                |
| `:root` `.dark` `.ocean` | The design tokens for each theme                           |
| `@theme inline`          | Maps tokens onto Tailwind utility names                    |
| `@layer base`            | Element defaults and the RTL font rules                    |
| Scrollbars               | Scoped to `html`, not `*`                                  |
| RTL                      | Only what direction cannot express — the Urdu/Arabic faces |
| Reduced motion           | `prefers-reduced-motion` handling                          |

## Design tokens

Every colour is an [oklch](https://oklch.com) value on a CSS custom property.
oklch is perceptually uniform, so `oklch(0.6 …)` and `oklch(0.7 …)` differ by the
same _apparent_ amount regardless of hue — which hex does not give you, and which
is what makes a generated palette look even.

```css
:root {
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --primary: oklch(0.205 0 0);
  --destructive: oklch(0.577 0.245 27.325);
  --radius: 0.625rem;
  /* …plus card, popover, muted, accent, border, input, ring, chart-1..5, sidebar-* */
}
```

`@theme inline` turns each into a utility:

```css
@theme inline {
  --color-background: var(--background);
  --color-primary: var(--primary);
}
```

which is what makes `bg-background`, `text-primary` and `border-border` work.

### Use semantic tokens, not raw colours

```tsx
<div className="bg-background text-foreground border-border" />  // ✅ themes with the app
<div className="bg-white text-black border-gray-200" />           // ❌ breaks in dark mode
```

The token names come in `x` / `x-foreground` pairs — `primary` and
`primary-foreground` are guaranteed to have adequate contrast against each other.
Pair them and contrast is handled.

### Changing the palette

Edit the values in `:root`, `.dark` and `.ocean`. Change all three or a theme
falls out of sync. Nothing else needs updating — every component reads the token.

## Themes

Three ship, via [next-themes](https://github.com/pacocoursey/next-themes),
registered in `providers/providers.tsx`:

| Theme    | Class      | Scheme |
| -------- | ---------- | ------ |
| `light`  | _(none)_   | light  |
| `dark`   | `.dark`    | dark   |
| `ocean`  | `.ocean`   | light  |
| `system` | follows OS | —      |

`ThemeToggle` in the header switches between them; the choice persists.

### `color-scheme` matters

Each theme block declares `color-scheme`. This is what tells the **browser** to
render its own surfaces to match — form controls, scrollbars, the canvas behind
overscroll, the text caret. Design tokens do not reach any of those, so without
it a dark page still flashes a white canvas and draws light-styled native
widgets.

### `ocean` is a light theme

It is a sibling of `light`, not of `dark`. The `dark:` utilities inside the
shadcn components correctly do **not** apply under `.ocean` — that is intended,
not a bug.

### Adding a theme

1. Add a class block in `globals.css` with the full token set and a
   `color-scheme` declaration.
2. Register the name in `providers/providers.tsx`.
3. Add it to the `themes` array in `components/layout/theme-toggle.tsx` with an
   icon and a `labelKey`.
4. Add the label to all three message catalogues.

If your theme is dark, give it its own class **and** `color-scheme: dark`, and
be aware that `dark:` utilities key off `.dark` specifically — extend the
`@custom-variant` if you want them to apply.

### Avoiding the flash

`suppressHydrationWarning` on `<html>` plus `disableTransitionOnChange` on the
provider. next-themes writes the class before first paint; the suppression stops
React complaining that the server HTML had no class. Do not remove either.

## Utilities

### `cn()`

```tsx
import { cn } from "@/lib/tailwind-utils/utils";

<div className={cn("p-4", isActive && "bg-accent", className)} />;
```

`clsx` for conditionals plus `tailwind-merge` for conflicts. The merge is the
important half: `cn("p-2", "p-4")` yields `p-4`, so a `className` prop can
override a component's defaults instead of producing two competing classes whose
winner depends on stylesheet order.

Always run a `className` prop through `cn()` when forwarding it.

### `cva` for variants

```tsx
const buttonVariants = cva("inline-flex items-center …", {
  variants: {
    variant: { default: "bg-primary …", destructive: "bg-destructive …" },
    size: { default: "h-9 px-4", sm: "h-8 px-3", lg: "h-10 px-6" },
  },
  defaultVariants: { variant: "default", size: "default" },
});
```

Variants become typed props automatically via `VariantProps<typeof …>`.

## Responsive design

Mobile-first. An unprefixed utility applies everywhere; `md:` and up override.

| Prefix | Min width |
| ------ | --------- |
| `sm`   | 640px     |
| `md`   | 768px     |
| `lg`   | 1024px    |
| `xl`   | 1280px    |
| `2xl`  | 1536px    |

`hooks/use-mobile.ts` mirrors these in JavaScript for the cases CSS cannot
express — `hooks/use-mobile.ts` exposes those. Prefer CSS: a
media query costs nothing and renders correctly on the server.

### Use `dvh`, not `vh`

```tsx
<div className="min-h-dvh" />   // ✅
<div className="min-h-screen" /> // ❌ overflows on mobile
```

`100vh` on mobile means the viewport _without_ the browser chrome, so a full
height element overflows by the height of the address bar. `dvh` tracks the
actual visible area.

## Motion

`tw-animate-css` provides the enter/exit animations Radix components use.

A `prefers-reduced-motion` block reduces animations to near-instant. Note it
reduces rather than removes: `animation: none` can leave components that wait on
an `animationend` event — Radix exit transitions among them — stuck open.

For a bespoke animation, add `motion-reduce:` variants:

```tsx
<div className="animate-pulse motion-reduce:animate-none" />
```

## Scrollbars

Styled on `html` only, not `*`. Scoping them globally overrides every internal
scroll container, including ones that style themselves.

## Rules worth keeping

1. Semantic tokens, never raw colours.
2. Logical properties (`ms-`, `pe-`, `start-`), never physical — see
   [Internationalisation](./04-internationalisation.md#right-to-left).
3. `dvh`, not `vh`.
4. Forward `className` through `cn()`.
5. Utilities in the markup; reach for `globals.css` only for genuinely global
   things.
6. Pair `x` with `x-foreground` and contrast takes care of itself.

---

[← Internationalisation](./04-internationalisation.md) · [Docs index](./README.md)
