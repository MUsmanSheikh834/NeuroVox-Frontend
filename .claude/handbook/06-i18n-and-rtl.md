# 06 — i18n & RTL

**Anchors:** `i18n/routing.ts` · `i18n/navigation.ts` · `i18n/messages/{en,ur,ar}/` ·
`__tests__/unit/i18n-messages.test.ts` · `app/[locale]/layout.tsx`

Three locales: `en` (default, LTR), `ur` and `ar` (both RTL). This is not a feature bolted on
later — RTL is load-bearing in the CSS, the fonts and the layout, and two of the three locales use
it. A change that works only in English is a change that works for one user in three.

## The contract

**Locales and routes are declared in one file.** `routing.ts:13` defines the locales, the default,
and `pathnames` — every route in the app. That list is what makes `Link` and `redirect` type-safe:
a typo in an `href` becomes a compile error. Add an entry whenever you add a route.

**Navigation comes from `i18n/navigation.ts`.** `createNavigation(routing)` (`navigation.ts:4`)
exports locale-aware `Link`, `redirect`, `usePathname`, `useRouter` and `getPathname`. Importing
from `next/link` or `next/navigation` in `app/` or `components/` drops the locale prefix and
bounces the user to the default locale — the page still renders, so this is easy to ship.

**Messages are split by domain** — `api`, `auth`, `common`, `dashboard`, `layout`, `metadata`,
`navigation`, `pages` — and re-exported from `index.ts`. Never import a leaf file directly; lookup
is by dotted key through the namespace.

**All three catalogues must have identical key sets.** `__tests__/unit/i18n-messages.test.ts`
enforces this: it flattens each catalogue to dotted paths and asserts set equality both ways, plus
no empty string values. Adding a key in one locale and forgetting the others is the single most
common way translations rot, and this test is the reason it cannot happen silently here.

**Clear English in `ur`/`ar` is acceptable; a missing key is not.** If you cannot translate
properly, ship English and flag those keys for a translator. A missing key fails the build.

## Rules

**No user-facing string outside `i18n/messages/`.** That includes button labels, headings,
placeholders, `aria-label`, `alt`, `title`, toast text, error messages and every `metadata` field.
`className`, `data-*`, test ids and log strings are not user-facing and stay inline.

**Server components use `getTranslations`; client components use `useTranslations`.** Mixing them
is a runtime error, not a type error.

**Formatting goes through the locale.** Dates, times, numbers, currency and relative times use
next-intl's formatters or `Intl.*` with the active locale. `toLocaleDateString()` with no argument,
`toFixed()` for display, and hand-concatenated date strings all render wrong in `ar` and `ur`.

**ICU placeholders must match across locales.** `{count}` present in `en` and missing in `ar`
throws at render time — in Arabic only. The parity test checks keys, not placeholders, so this one
is on the reviewer.

## RTL by construction

**Logical properties only.** Not a style preference — a physical property is simply wrong in half
the supported locales.

| Never                      | Always                     |
| -------------------------- | -------------------------- |
| `ml-`, `mr-`               | `ms-`, `me-`               |
| `pl-`, `pr-`               | `ps-`, `pe-`               |
| `left-`, `right-`          | `start-`, `end-`           |
| `text-left`, `text-right`  | `text-start`, `text-end`   |
| `border-l`, `border-r`     | `border-s`, `border-e`     |
| `rounded-l*`, `rounded-r*` | `rounded-s*`, `rounded-e*` |

**Directional icons must mirror.** Chevrons, arrows and back buttons point the wrong way in RTL
unless flipped. A "next" arrow pointing left in Arabic is correct; pointing right is a bug.

**`dir` is set once, on `<html>`, by the root layout** (`layout.tsx:86`) from `isRtlLocale`. A
hand-rolled `dir` attribute deeper in the tree fights it and usually loses.

**Fonts switch with the locale** (`layout.tsx:82-83`): Geist for Latin, and a dedicated face for
Urdu and Arabic from `lib/fonts/`. Latin text keeps Geist through the CSS variables, so a mixed-script
page renders both correctly.

**Judge the rendered direction, not the class name.** `mr-2` on a centred, non-directional element
is a nit. `me-2` on a row of buttons is the difference between a working layout and a broken one.

## Extending it

**Adding a message:** add the key to `en`, then to `ur` and `ar`, in the domain file that fits.
Run the parity test before assuming you got all three.

**Adding a route:** add it to `routing.pathnames` — see [05](./05-rendering-and-routing.md).

**Adding a locale:** add it to `routing.locales`; create `i18n/messages/<locale>/` with every domain
file; add it to `RTL_LOCALES` if it renders right-to-left; add a font in `lib/fonts/` and wire it in
the root layout. `alternatesFor` and `generateStaticParams` pick it up automatically. Extend the
parity test's `it.each` list — it names `ur` and `ar` explicitly.

**Localising a path:** swap the string in `pathnames` for an object —
`"/about": { en: "/about", ar: "/من-نحن" }`. Alternates follow automatically (`routing.ts:11`).

## Anti-patterns

| Pattern                                 | What goes wrong                                       |
| --------------------------------------- | ----------------------------------------------------- |
| String literal in JSX                   | Renders English in every locale                       |
| `next/link` in `app/` or `components/`  | Locale prefix dropped; user bounced to default locale |
| Key added to `en` only                  | Build fails — or worse, is force-pushed and rots      |
| `useTranslations` in a server component | Runtime error                                         |
| `ml-`/`text-left` in layout code        | Layout breaks in two of three locales                 |
| Icon that never mirrors                 | Arrows point the wrong way in RTL                     |
| `toLocaleDateString()` with no locale   | Wrong calendar and numerals in `ar`/`ur`              |
| `{count}` in `en` but not `ar`          | Throws at render, in Arabic only                      |
| `dir` attribute inside a component      | Fights the root layout                                |

## Cost & when to revisit

**The cost is that every string costs three edits**, and two of them are in a language you probably
do not read. That is the price of the locales being genuinely equal rather than English-plus-two.

**The parity test is the load-bearing piece.** It converts a class of silent rot into a build
failure. Do not weaken it to unblock a merge — ship clear English in the missing slot instead.

**Revisit if** a fourth locale arrives that shares a script with an existing one, or if translations
move to a TMS. Both change the "edit three files" workflow, and the parity test would need to check
the exported catalogue rather than the source files.

## Checklist

- [ ] No user-facing string outside `i18n/messages/`
- [ ] Key present in `en`, `ur` _and_ `ar`; parity test passes
- [ ] ICU placeholders identical across all three
- [ ] `getTranslations` in server components, `useTranslations` in client components
- [ ] Route declared in `routing.pathnames`
- [ ] Navigation imported from `i18n/navigation.ts`, never `next/link`
- [ ] Logical properties only; no `ml-`/`mr-`/`left-`/`right-`/`text-left` in layout code
- [ ] Directional icons mirror under RTL
- [ ] Dates, numbers and currency formatted through the active locale
- [ ] No hand-rolled `dir` attribute
