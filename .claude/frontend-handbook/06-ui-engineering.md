# 06 — UI Engineering

> Design systems, component APIs, forms, loading and error UX, and motion — the craft layer
> between "it works" and "it's good."

**Status:** Verified July 2026.

---

## Overview

UI engineering is where most frontend codebases actually rot. Not in the framework choice — in
the component that started with 3 props and now has 27, the form that reimplements validation
for the fifth time, and the loading state that nobody tested with a screen reader.

**The organizing principle for this entire file:** _separate behavior from appearance._ Behavior
(focus management, keyboard navigation, ARIA, state machines) is hard, high-stakes, and changes
rarely. Appearance changes constantly. Coupling them means every redesign risks breaking
accessibility.

This is why the headless-primitive model (Radix, React Aria, Ark UI, Base UI) won: you get
behavior from people who specialize in it, and you own the pixels.

---

## Core Concepts

### 1. Component API Design

**The single most important rule: composition over configuration.**

A component with many props is expressing "I anticipated every use case." You didn't. Every new
requirement adds a prop, props interact combinatorially, and eventually nobody can reason about
the component.

```tsx
// ❌ Configuration — 27 props and growing. Every new design need adds one.
<Modal
  title="Delete" description="Are you sure?" icon={<Trash />}
  confirmText="Delete" cancelText="Cancel" confirmVariant="danger"
  showCloseButton hideFooter size="sm" footerAlign="right" …
/>

// ✅ Composition — the consumer arranges the pieces. Zero new props for new layouts.
<Dialog>
  <Dialog.Trigger asChild><Button variant="danger">Delete</Button></Dialog.Trigger>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Delete project?</Dialog.Title>
      <Dialog.Description>This cannot be undone.</Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Dialog.Close asChild><Button variant="ghost">Cancel</Button></Dialog.Close>
      <Button variant="danger" onClick={onDelete}>Delete</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog>
```

**The prop-count heuristic:** past ~7 props, ask whether some of them should be children.
Especially suspect: any prop named `*Text`, `*Content`, `*Icon`, `show*`, `hide*`.

**Controlled vs uncontrolled — support both.** This is what distinguishes a library-quality
component from an app component:

```tsx
function useControllableState<T>({
  value, // controlled value (undefined = uncontrolled)
  defaultValue, // initial value for uncontrolled mode
  onChange,
}: {
  value?: T;
  defaultValue: T;
  onChange?: (v: T) => void;
}) {
  const [internal, setInternal] = useState(defaultValue);
  const isControlled = value !== undefined;
  const current = isControlled ? value : internal;

  const setValue = useCallback(
    (next: T) => {
      if (!isControlled) setInternal(next);
      onChange?.(next);
    },
    [isControlled, onChange]
  );

  return [current, setValue] as const;
}
```

**Other API rules:**

- ✅ **Forward the rest.** `{...props}` onto the root element so consumers can add `data-*`,
  `aria-*`, `id`, handlers.
- ✅ **Accept `className`** and merge it with `cn()` — otherwise consumers can't do one-off
  adjustments and will resort to wrapper divs or `!important`.
- ✅ **Support `asChild`** for anything that might need to be a different element (a Button that
  is really a Link).
- ✅ **Name booleans positively.** `disabled`, not `enabled={false}`. `open`, not `isNotClosed`.
- ⚠️ **Avoid render props for simple cases.** Children or a component slot is usually clearer.
- ⛔ **Never accept a `style` object as your styling API.** It defeats the design system.

---

### 2. Design Systems

**The layers, and who owns each:**

```
Design Tokens        ← designers + engineers. The contract. Lives in code AND Figma.
  ↓
Primitives           ← Radix / React Aria. Behavior + a11y. Rarely changes.
  ↓
Styled Components    ← your design system. Tokens + primitives. shadcn/ui shape.
  ↓
Patterns             ← composed, opinionated: DataTable, PageHeader, EmptyState, FormField
  ↓
Product Features     ← app teams
```

**Atomic Design** (Brad Frost) ⚠️ — atoms/molecules/organisms/templates/pages. Useful as a
_conceptual_ vocabulary, poor as a _directory structure_. In practice nobody agrees whether a
search bar is a molecule or an organism, and the argument wastes time. Real codebases converge
on: `ui/` (primitives) + feature-colocated components. Use Atomic Design's vocabulary to talk
about granularity; don't build folders from it.

**Distribution models:**

| Model                            | Example                   | Pros                                                | Cons                                                |
| -------------------------------- | ------------------------- | --------------------------------------------------- | --------------------------------------------------- |
| **Copy-in (registry)** ✅        | shadcn/ui                 | You own the code, edit freely, no version treadmill | No automatic upgrades; drift across projects        |
| **npm package** ✅               | MUI, Mantine, Chakra      | Centralized updates, versioned                      | Override wars, bundle weight, customization ceiling |
| **Headless + your styles** ✅    | Radix, React Aria, Ark UI | Full visual control, expert a11y                    | You write all the CSS                               |
| **Monorepo internal package** ✅ | Most large companies      | Versioned + owned                                   | Requires monorepo tooling and a dedicated team      |

**Recommendation by context:**

- Startup / product team, needs velocity and a custom look → **shadcn/ui** (copy-in, Radix-based).
- Enterprise with many apps and a platform team → **internal package** built on Radix or React
  Aria, published to a private registry.
- Internal tools where speed >> brand → **Mantine** or **MUI**. Don't build a design system for
  an admin panel.
- Maximum a11y rigor (government, healthcare, finance) → **React Aria** (Adobe) — the most
  thoroughly tested accessibility implementation available.

**Documentation is not optional.** A design system without docs is a folder of components.
**Storybook** ✅ (not installed here) is the standard. Document: every variant, every state
(default/hover/focus/disabled/loading/error/empty), do's and don'ts, and the a11y notes.

---

### 3. Accessibility in Components

Full treatment in [12 — Accessibility](./12-accessibility.md). The component-level essentials:

**The first rule of ARIA: don't use ARIA.** A native `<button>` gives you keyboard activation
(Enter and Space), focusability, the correct role, and disabled semantics — for free. A
`<div role="button" tabIndex={0}>` requires you to reimplement all of that, and you will miss
something.

**When you genuinely need ARIA, the five rules:**

1. Prefer native HTML.
2. Don't change native semantics (`<button role="heading">` is wrong).
3. All interactive ARIA controls must be keyboard-operable.
4. Don't use `role="presentation"` or `aria-hidden="true"` on a focusable element — you create
   an element that's focusable but invisible to screen readers.
5. Every interactive element needs an accessible name.

**Focus management — the highest-value, most-often-broken area:**

```tsx
// Dialog focus contract (Radix does all of this for you):
// 1. On open: move focus INTO the dialog (first focusable, or the heading)
// 2. While open: trap focus — Tab cycles within, never escapes to the page behind
// 3. Escape closes
// 4. On close: restore focus to the element that opened it
// 5. Background content gets aria-hidden or inert
```

**`inert`** ✅ — the native way to make a subtree non-interactive and invisible to AT:

```tsx
<main inert={isModalOpen ? "" : undefined}>…</main>
```

**Keyboard patterns you must get right** (from the ARIA Authoring Practices Guide):

| Component        | Keys                                                                   |
| ---------------- | ---------------------------------------------------------------------- |
| Button           | Enter, Space                                                           |
| Link             | Enter only                                                             |
| Checkbox         | Space                                                                  |
| Radio group      | Arrows move _and select_; Tab enters/exits the group (roving tabindex) |
| Select / Listbox | Arrows, Home/End, type-ahead, Enter/Escape                             |
| Tabs             | Arrows switch (with `aria-selected`), Tab moves to panel               |
| Menu             | Arrows, Escape, type-ahead, Home/End                                   |
| Dialog           | Escape closes, focus trapped                                           |
| Combobox         | Arrows navigate options, Enter selects, Escape closes, typing filters  |
| Slider           | Arrows (±step), Home/End, PageUp/Down (±large step)                    |

**Roving tabindex** — the pattern for composite widgets. Only one item in the group has
`tabIndex={0}`; the rest have `tabIndex={-1}`. Arrow keys move focus and update which one is 0.
This is why Tab skips _past_ a toolbar rather than through each of its 12 buttons.

**Accessible names, in priority order:** `aria-labelledby` > `aria-label` > native label
(`<label for>`) > content > `title`. Prefer visible text as the label wherever possible — an
`aria-label` that differs from the visible text breaks voice control users
(WCAG **2.5.3 Label in Name**).

---

### 4. Forms

Forms are where the most bugs and the most accessibility failures live.

**Library choice:**

| Library                        | When                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| **React Hook Form** ✅         | The default. Uncontrolled by design → no re-render per keystroke. Best perf on large forms |
| **TanStack Form** ✅           | Framework-agnostic, excellent TS inference, growing fast. Strong choice for new projects   |
| **Native + Server Actions** ✅ | Simple forms in Next.js. Progressive enhancement for free                                  |
| **Formik** ⚠️                  | Legacy. Controlled-by-default causes re-render issues on large forms                       |

**Always pair with a schema** (Zod / Valibot) so validation rules and types come from one source:

```tsx
const Schema = z
  .object({
    email: z.string().email("Enter a valid email"),
    password: z.string().min(8, "At least 8 characters"),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, {
    message: "Passwords don't match",
    path: ["confirm"], // ← attaches the error to the right field
  });
type FormValues = z.infer<typeof Schema>;

const form = useForm<FormValues>({
  resolver: zodResolver(Schema),
  mode: "onTouched", // validate after blur, not on every keystroke
});
```

**Validation timing — this is a UX decision, not a technical one:**

| Timing                    | Feel                       | Use for                                                               |
| ------------------------- | -------------------------- | --------------------------------------------------------------------- |
| `onSubmit`                | Least interruptive         | Short forms                                                           |
| `onTouched` / `onBlur` ✅ | The right default          | Most forms                                                            |
| `onChange`                | Aggressive; can be hostile | Only _after_ a field has already errored (re-validate as they fix it) |

The pattern users like: validate on blur, then switch that field to `onChange` once it has an
error, so they see it clear as they type. RHF's `reValidateMode: 'onChange'` does this.

**Accessible form field — the complete contract:**

```tsx
function Field({ label, error, hint, children, required }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  return (
    <div>
      <label htmlFor={id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
        {required && <span className="sr-only"> (required)</span>}
      </label>
      {hint && (
        <p id={hintId} className="text-muted">
          {hint}
        </p>
      )}
      {cloneElement(children, {
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby":
          [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined,
        "aria-required": required || undefined,
      })}
      {error && (
        <p id={errorId} role="alert" className="text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
```

**Form rules that matter:**

- ✅ Every input has a **visible** label. Placeholder is not a label — it disappears on input,
  fails contrast, and breaks autofill.
- ✅ `autoComplete` on everything (`email`, `current-password`, `new-password`,
  `given-name`, `postal-code`, `one-time-code`). This is both UX and accessibility.
- ✅ Correct `inputMode` / `type` — `type="email"`, `inputMode="numeric"` change the mobile
  keyboard.
- ✅ Errors adjacent to the field, in text, with `role="alert"`. Never color-only.
- ✅ On submit failure, **move focus to the first invalid field** and announce a summary.
- ✅ Disable the submit button only _during_ submission, never as a validation gate — a disabled
  button gives the user no way to discover what's wrong.
- ✅ Preserve user input on failure. Losing a filled form is the worst form bug.
- ⛔ Never clear a password field on error.
- ⛔ Never block paste on password/OTP fields — it breaks password managers.
- ⚠️ Multi-step forms: persist state (URL, localStorage, or server draft) so a refresh doesn't
  destroy progress.

---

### 5. Loading States

**A hierarchy, best to worst:**

```
1. No loading state       — data already there (server-rendered, prefetched, cached)
2. Optimistic UI          — show the result immediately, reconcile after
3. Skeleton               — layout-accurate placeholder; no layout shift when content arrives
4. Inline spinner         — scoped to the thing that's loading
5. Full-page spinner      — last resort; you've lost all context
6. Blank screen           — a bug
```

**Skeleton rules:**

- Match the **real layout dimensions**, or you've traded a spinner for CLS.
- Don't animate aggressively — a subtle pulse, not a shimmer racing across the screen.
- Skeleton only what's actually loading. A skeleton for content already in cache is a lie.
- Wrap in `role="status"` with a label, or it's silent to screen readers:

```tsx
<div role="status" aria-live="polite" aria-busy="true">
  <span className="sr-only">Loading posts…</span>
  <SkeletonRows count={5} aria-hidden="true" />
</div>
```

**Avoid loading flashes.** A spinner that appears for 80ms is worse than no spinner — it reads as
a glitch. Two techniques:

- **Delay showing** the spinner by ~200–300ms (if the data arrives first, no spinner ever shows).
- **Minimum display duration** of ~400ms once shown, so it doesn't flash out.

```tsx
function useDelayedLoading(isLoading: boolean, delay = 250) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!isLoading) {
      setShow(false);
      return;
    }
    const t = setTimeout(() => setShow(true), delay);
    return () => clearTimeout(t);
  }, [isLoading, delay]);
  return show;
}
```

**Keep stale data visible during refetch.** TanStack Query's `isFetching` vs `isPending`
distinction exists for exactly this: don't tear down the table to show a spinner when you already
have data — dim it slightly and show a subtle indicator.

---

### 6. Error & Empty UX

**Four distinct states that are constantly conflated:**

| State          | Meaning                                | UI                                       |
| -------------- | -------------------------------------- | ---------------------------------------- |
| **Loading**    | We're fetching                         | Skeleton                                 |
| **Empty**      | Succeeded, no data yet                 | Illustration + explanation + primary CTA |
| **No results** | Succeeded, filters excluded everything | "No matches" + clear-filters action      |
| **Error**      | Failed                                 | What happened + what to do + retry       |

Conflating empty and error is the most common mistake. "No projects yet — create your first one"
is a completely different experience from "Couldn't load projects. Retry."

**A good error message answers three questions:**

1. What happened? (in user language, not "Error 500")
2. Why? (if you can say something useful)
3. What can I do? (retry / go back / contact support with a reference ID)

```tsx
<ErrorState
  title="We couldn't load your projects"
  description="This is usually temporary. If it keeps happening, contact support."
  action={<Button onClick={retry}>Try again</Button>}
  reference={errorId} // correlate with your logs — enormously helpful for support
/>
```

**Never show a raw stack trace or a database error to a user.** Beyond being unhelpful, it leaks
implementation details that assist attackers.

**Toast vs inline error:**

- **Inline** for anything tied to a specific element (form fields, a failed row action). The user
  needs to see it _where the problem is_.
- **Toast** for background/async outcomes ("Changes saved", "Upload failed"). Toasts must be
  dismissible, must not auto-dismiss if they contain an action, and must be announced via a live
  region.
- ⛔ Never put a critical error in a 3-second toast. If the user missed it, it's gone.

**Empty state checklist:** explain what goes here, show the primary action, consider sample data
or a template, and don't just render an illustration with the word "Empty."

---

### 7. Responsive UX

**Beyond breakpoints.** Real responsive design in 2026 means responding to:

| Signal            | Query                                         |
| ----------------- | --------------------------------------------- |
| Container size    | `@container`                                  |
| Viewport          | `@media (width >= …)`                         |
| Input type        | `@media (pointer: coarse)` / `(hover: hover)` |
| Motion preference | `prefers-reduced-motion`                      |
| Color scheme      | `prefers-color-scheme`                        |
| Contrast          | `prefers-contrast`                            |
| Transparency      | `prefers-reduced-transparency`                |
| Data saver        | `prefers-reduced-data`                        |

**The `hover` trap:** hover-only interactions are unusable on touch. Always provide a
touch-accessible path:

```css
@media (hover: hover) and (pointer: fine) {
  .card__actions {
    opacity: 0;
  }
  .card:hover .card__actions,
  .card:focus-within .card__actions {
    opacity: 1;
  }
}
/* On touch, actions are always visible */
```

**Target sizes:** minimum 24×24 CSS px (WCAG 2.2 AA), 44×44 recommended for primary touch
targets. Use padding to expand the hit area without changing the visual size.

**Mobile specifics:**

- `dvh` not `vh` (URL bar collapse).
- `font-size: 16px` minimum on inputs, or iOS Safari zooms on focus.
- `env(safe-area-inset-*)` for notches and home indicators.
- `touch-action: manipulation` removes the 300ms tap delay on some setups.
- Test with a real thumb, not a mouse cursor. Reachability matters — put primary actions in the
  bottom third on mobile.

---

### 8. Motion

**Motion has a job.** Every animation should do one of these; if it does none, delete it:

1. **Orient** — show where a thing came from or went (a modal scaling from its trigger).
2. **Provide feedback** — confirm an action registered.
3. **Direct attention** — draw the eye to a change.
4. **Express brand** — sparingly, and never at the cost of the above.

**Duration guidelines:**

| Interaction                           | Duration  |
| ------------------------------------- | --------- |
| Micro (hover, focus, button press)    | 100–150ms |
| Small transitions (tooltip, dropdown) | 150–250ms |
| Medium (modal, drawer, page section)  | 250–400ms |
| Large (full page transition)          | 400–600ms |

Anything over 500ms feels slow. Anything under 100ms isn't perceived as motion.

**Easing:**

- **Entering** → `ease-out` (fast start, gentle settle). Feels responsive.
- **Exiting** → `ease-in` (gentle start, fast finish). Gets out of the way.
- **Moving between states** → `ease-in-out`.
- ⛔ **`linear` for anything spatial** — nothing in the physical world moves linearly.

**Spring physics** (Framer Motion / Motion, React Spring) 🟡 — better for interruptible,
gesture-driven motion because springs handle velocity handoff naturally. CSS transitions are
better for simple state changes and cost nothing.

**Library choice:**

| Need                                  | Tool                                                     |
| ------------------------------------- | -------------------------------------------------------- |
| Simple state transitions              | CSS `transition` + `@starting-style` ✅                  |
| Scroll-linked reveals                 | CSS scroll-driven animations ✅ (compositor-only, no JS) |
| Page/element morphing                 | View Transitions API ✅ / React `<ViewTransition>`       |
| Complex orchestration, gestures, drag | **Motion** (formerly Framer Motion) ✅                   |
| Timeline choreography                 | GSAP 🟡 (powerful, but check licensing and bundle)       |

**Always:** honor `prefers-reduced-motion`, animate `transform`/`opacity` only, and never block
interaction while an animation plays.

---

## Best Practices

- ✅ Composition over configuration; children over `*Text` props.
- ✅ Headless primitives (Radix / React Aria) for behavior; your styles for appearance.
- ✅ Forward `className` (merged with `cn()`) and `...props`.
- ✅ Support controlled and uncontrolled modes on stateful components.
- ✅ `asChild`/Slot for element polymorphism.
- ✅ Every input: visible label, `autoComplete`, correct `type`/`inputMode`, `aria-describedby`
  for hints and errors.
- ✅ Distinguish loading / empty / no-results / error.
- ✅ Delay spinners ~250ms; keep stale data visible during refetch.
- ✅ Announce async state in a live region.
- ✅ Document every state in Storybook, including error and empty.
- ✅ `prefers-reduced-motion` honored globally.

---

## Anti-patterns

| Anti-pattern                                 | Why                                         | Instead                                                             |
| -------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------- |
| ⛔ `<div onClick>`                           | No keyboard, no role, no focus              | `<button>`                                                          |
| ⛔ Placeholder as label                      | Disappears, fails contrast, breaks autofill | Visible `<label>`                                                   |
| ⛔ `outline: none` with no replacement       | Keyboard users are lost                     | `:focus-visible` ring                                               |
| ⛔ Disabled submit as a validation gate      | User can't discover what's wrong            | Enable it; show errors on submit                                    |
| ⛔ Errors conveyed by color only             | Invisible to color-blind users              | Icon + text                                                         |
| ⛔ Critical errors in auto-dismissing toasts | User misses it, no recovery                 | Inline, persistent                                                  |
| ⛔ Clearing the form on error                | Destroys user work                          | Preserve values                                                     |
| ⛔ Blocking paste in password/OTP            | Breaks password managers                    | Allow it                                                            |
| ⚠️ 20-prop components                        | Combinatorial complexity                    | Compound components                                                 |
| ⚠️ Full-page spinner for a partial update    | Loses all context                           | Scoped skeleton                                                     |
| ⚠️ Hover-only affordances                    | Unusable on touch                           | `@media (hover: hover)` guard                                       |
| ⚠️ Hand-rolled modal/select/combobox         | You will get focus and keyboard wrong       | Radix / React Aria                                                  |
| ⚠️ Animating `height`/`width`/`top`          | Layout on every frame                       | `transform`/`opacity` (or `grid-template-rows: 0fr→1fr` for height) |
| ⚠️ No empty state                            | Users think it's broken                     | Explain + CTA                                                       |

---

## Architecture

```
components/
  ui/                  # primitives — no business logic, no data fetching, no app imports
    button.tsx
    dialog.tsx
    form-field.tsx
  patterns/            # composed, opinionated, still app-agnostic
    data-table.tsx
    page-header.tsx
    empty-state.tsx
    error-state.tsx
features/
  billing/components/  # feature-specific — CAN import from ui/ and patterns/
```

**The one-way dependency rule:** `ui/` never imports from `features/` or `patterns/`. If a
primitive needs app knowledge, it isn't a primitive. Enforce with an ESLint boundary rule
(see [11 — Architecture](./11-architecture.md)).

**Deciding where a component lives:**

- Used by 1 feature, contains domain knowledge → `features/x/components/`
- Used by 2+ features, no domain knowledge → `patterns/`
- Pure presentational, no domain knowledge, would make sense in any app → `ui/`

Don't promote to `ui/` on the _second_ use. Wait for the third — premature generalization
produces primitives with feature-shaped holes in them.

---

## Performance

- **Virtualize long lists.** TanStack Virtual ✅ for anything over ~100 rows. It handles dynamic
  heights and is framework-agnostic.
- **Lazy-load heavy widgets.** Rich text editors, charts, date pickers, map components. Use
  `next/dynamic` with `ssr: false` where they're client-only.
- **Don't animate during scroll.** Use scroll-driven CSS animations or `IntersectionObserver`,
  never a `scroll` listener that does layout reads.
- **`content-visibility: auto`** on long off-screen sections.
- **Debounce inputs that trigger network calls**; use `useDeferredValue`/transitions for
  render-heavy filtering. They solve different problems — see [03](./03-react.md).
- **Images:** correct `sizes`, `loading="lazy"` below the fold, `priority` on the LCP image,
  explicit dimensions always.
- **Icon libraries:** import individual icons. `import { Trash } from 'lucide-react'` is fine
  with `optimizePackageImports`; without it, verify in the bundle analyzer.

---

## Accessibility

Everything in this file assumes accessibility is a component-level responsibility, not a QA pass.
See [12 — Accessibility](./12-accessibility.md) for the full standard. Component-level essentials:

- Semantic elements first.
- Keyboard-operable, per the ARIA APG patterns.
- Visible focus, always.
- Accessible name on every interactive element.
- State changes announced (live regions).
- Focus managed in dialogs, drawers, and after route changes.
- Test with keyboard only, then with a screen reader (VoiceOver/NVDA), then with automated tools
  (axe). In that order — automated tools catch roughly a third of issues.

---

## Examples

**A compound component with context, controlled/uncontrolled, and full a11y** (the shape Radix
uses):

```tsx
const TabsContext = createContext<{
  value: string;
  setValue: (v: string) => void;
  baseId: string;
} | null>(null);

function useTabs() {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error("Tabs.* must be used within <Tabs>");
  return ctx;
}

export function Tabs({ value, defaultValue, onValueChange, children }: TabsProps) {
  const [current, setCurrent] = useControllableState({
    value,
    defaultValue: defaultValue!,
    onChange: onValueChange,
  });
  const baseId = useId();
  const ctx = useMemo(
    () => ({ value: current, setValue: setCurrent, baseId }),
    [current, setCurrent, baseId]
  );
  return <TabsContext.Provider value={ctx}>{children}</TabsContext.Provider>;
}

Tabs.List = function TabsList({ children, ...props }: ComponentProps<"div">) {
  // Roving tabindex: arrows move focus, Tab exits the group
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const tabs = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')];
    const i = tabs.indexOf(document.activeElement as HTMLElement);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    tabs[(next + tabs.length) % tabs.length]?.focus();
  };
  return (
    <div role="tablist" onKeyDown={onKeyDown} {...props}>
      {children}
    </div>
  );
};

Tabs.Trigger = function TabsTrigger({ value, children }: { value: string; children: ReactNode }) {
  const { value: current, setValue, baseId } = useTabs();
  const selected = current === value;
  return (
    <button
      role="tab"
      id={`${baseId}-tab-${value}`}
      aria-selected={selected}
      aria-controls={`${baseId}-panel-${value}`}
      tabIndex={selected ? 0 : -1} // roving tabindex
      onClick={() => setValue(value)}
      onFocus={() => setValue(value)} // automatic activation; omit for manual
    >
      {children}
    </button>
  );
};

Tabs.Content = function TabsContent({ value, children }: { value: string; children: ReactNode }) {
  const { value: current, baseId } = useTabs();
  if (current !== value) return null;
  return (
    <div
      role="tabpanel"
      id={`${baseId}-panel-${value}`}
      aria-labelledby={`${baseId}-tab-${value}`}
      tabIndex={0} // panel is focusable so Tab from the tab lands here
    >
      {children}
    </div>
  );
};
```

> In production, use Radix's `<Tabs>` rather than this. The value of writing it once is
> understanding what the library is doing for you — and knowing what you'd break by rolling
> your own.

**A complete async UI state component:**

```tsx
function AsyncBoundary<T>({ query, children, empty }: Props<T>) {
  const showSpinner = useDelayedLoading(query.isPending);

  if (query.isPending) {
    return showSpinner ? (
      <div role="status" aria-live="polite">
        <span className="sr-only">Loading…</span>
        <Skeleton aria-hidden="true" />
      </div>
    ) : null;
  }

  if (query.isError) {
    return (
      <ErrorState
        title="Couldn't load this"
        description={query.error.message}
        action={<Button onClick={() => query.refetch()}>Try again</Button>}
      />
    );
  }

  if (Array.isArray(query.data) && query.data.length === 0) return empty;

  return (
    <div aria-busy={query.isFetching} className={query.isFetching ? "opacity-70" : undefined}>
      {children(query.data)}
    </div>
  );
}
```

---

## Production Example

**Radix UI** is the reference implementation for behavior/appearance separation. Read the source
of `@radix-ui/react-dialog` — the focus trap, scroll lock, `aria-hidden` management, and pointer
handling are far more involved than they look. This is exactly why hand-rolling a modal is a bad
trade.

**React Aria (Adobe)** goes further: it handles internationalization of date/number formats,
touch/pointer/keyboard differences across platforms, screen reader quirks per browser+AT
combination, and drag-and-drop accessibility. If accessibility is a compliance requirement, this
is the most defensible choice available.

**shadcn/ui** demonstrated that the _distribution_ model matters as much as the components: by
shipping source rather than a package, it eliminated the customization ceiling that pushes teams
to abandon component libraries. Its registry format is now being adopted by other projects.

**GitHub Primer**, **Adobe Spectrum**, and **Atlassian Design System** all publish their token
architecture and component guidelines publicly — the best available reading on how design systems
work at organizational scale.

**Base UI** (from the Material UI and Radix teams) is worth watching as a next-generation
headless library consolidating lessons from both.

---

## Interview Notes

**Q: How do you design a component API that scales?**
Composition over configuration; compound components with context; support controlled and
uncontrolled; forward `className` and rest props; `asChild` for polymorphism. Name the failure
mode you're avoiding: the 27-prop modal.

**Q: What's wrong with `<div onClick={...}>`?**
Not focusable, no keyboard activation, no role, no disabled semantics, invisible to screen
readers as an interactive element. Fixing it means reimplementing everything `<button>` gives you.

**Q: Walk me through the focus contract for a modal.**
Move focus in on open, trap it while open, Escape closes, restore focus to the trigger on close,
`inert`/`aria-hidden` the background. Bonus: mention `<dialog>` and the top layer, and why you'd
still use Radix.

**Q: How do you handle loading states well?**
The hierarchy (none → optimistic → skeleton → spinner), delayed spinner to avoid flash, keep
stale data during refetch, and announce state via a live region. Distinguish loading from empty
from no-results from error.

**Q: Controlled vs uncontrolled inputs?**
Controlled: React owns the value, re-renders per keystroke, needed for real-time validation and
derived UI. Uncontrolled: the DOM owns it, read on submit, far fewer re-renders — which is why
React Hook Form is uncontrolled by default and why it wins on large forms.

**Q: How would you make an autocomplete accessible?**
`role="combobox"` with `aria-expanded`, `aria-controls`, `aria-activedescendant`; listbox with
`role="option"` and `aria-selected`; arrow keys move the active option without moving DOM focus;
Escape closes; results count announced in a live region. Then say: use React Aria's
`useComboBox`, because getting this right across AT combinations is a specialist job.

---

## Checklist

**Component API**

- [ ] Composition used where the prop count is climbing
- [ ] `className` accepted and merged
- [ ] Rest props forwarded
- [ ] Controlled + uncontrolled supported (stateful components)
- [ ] Booleans named positively

**Accessibility**

- [ ] Semantic elements
- [ ] Keyboard support matches the ARIA APG pattern
- [ ] Visible `:focus-visible` indicator
- [ ] Accessible name on every interactive element
- [ ] Focus managed in overlays
- [ ] State changes announced

**Forms**

- [ ] Visible labels
- [ ] `autoComplete`, `type`, `inputMode` set
- [ ] Errors adjacent, in text, with `role="alert"`
- [ ] `aria-describedby` links hints and errors
- [ ] Focus moves to first error on submit
- [ ] Input preserved on failure
- [ ] Paste allowed everywhere

**States**

- [ ] Loading, empty, no-results, and error are distinct
- [ ] Spinners delayed; stale data kept during refetch
- [ ] Error messages actionable, no stack traces
- [ ] Every state documented in Storybook

**Motion**

- [ ] Only `transform`/`opacity` animated
- [ ] Durations within guidelines; correct easing direction
- [ ] `prefers-reduced-motion` honored
- [ ] Interaction never blocked by animation

---

## References

**Standards**

- [ARIA Authoring Practices Guide (APG)](https://www.w3.org/WAI/ARIA/apg/) ← the reference for every widget pattern
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [MDN — ARIA](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA)

**Libraries**

- [Radix UI](https://www.radix-ui.com/primitives) · [React Aria](https://react-spectrum.adobe.com/react-aria/) · [Ark UI](https://ark-ui.com/) · [Base UI](https://base-ui.com/)
- [shadcn/ui](https://ui.shadcn.com/) · [React Hook Form](https://react-hook-form.com/) · [TanStack Form](https://tanstack.com/form) · [TanStack Virtual](https://tanstack.com/virtual)
- [Motion](https://motion.dev/) · [Storybook](https://storybook.js.org/)

**Design Systems**

- [GitHub Primer](https://primer.style/) · [Adobe Spectrum](https://spectrum.adobe.com/) · [Atlassian Design System](https://atlassian.design/)
- [Brad Frost — Atomic Design](https://atomicdesign.bradfrost.com/)
- [Design Tokens Community Group](https://www.w3.org/community/design-tokens/)

**Practitioners**

- [Adam Wathan / Tailwind Labs on component composition](https://tailwindcss.com/blog)
- [Sam Selikoff — Build UI](https://buildui.com/) — animation and interaction craft in React
- [Emil Kowalski — Animations on the Web](https://animations.dev/) — the best modern motion resource
