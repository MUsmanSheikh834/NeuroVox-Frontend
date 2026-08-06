# Internationalisation

[← Routing & Layouts](./03-routing-and-layouts.md) · [Docs index](./README.md) · Next: [Styling & Theming →](./05-styling-and-theming.md)

---

Three locales ship: **English**, **Urdu** and **Arabic**. The last two are
right-to-left, which is deliberate — RTL is the thing that is painful to retrofit,
so the boilerplate proves it works from the start.

Built on [next-intl](https://next-intl.dev).

## The moving parts

| File                      | Role                                                        |
| ------------------------- | ----------------------------------------------------------- |
| `i18n/routing.ts`         | Locales, default, and **every route in the app**            |
| `i18n/navigation.ts`      | Locale-aware `Link`, `useRouter`, `redirect`, `getPathname` |
| `i18n/request.ts`         | Loads the right catalogue per request                       |
| `i18n/messages/<locale>/` | The copy, one file per namespace                            |
| `proxy.ts`                | Adds the locale prefix to incoming URLs                     |

## Messages

TypeScript modules, not JSON — so a missing key is a type error and the editor
autocompletes namespaces.

```
i18n/messages/en/
  index.ts        Re-exports all namespaces
  api.ts          ApiErrorKind → user-facing request failure messages
  auth.ts         Login, signup, reset, validation messages
  common.ts       Shared UI strings
  dashboard.ts    Dashboard copy
  layout.ts       Header, sidebar, footer, a11y labels
  metadata.ts     Page titles and descriptions
  navigation.ts   Nav item labels
  pages.ts        Marketing page copy
```

### Reading a message

In a **Server Component**:

```tsx
import { getTranslations, setRequestLocale } from "next-intl/server";

export default async function Page({ params }) {
  const { locale } = await params;
  setRequestLocale(locale); // before getTranslations — always
  const t = await getTranslations("pages.home");
  return <h1>{t("title")}</h1>;
}
```

In a **Client Component**:

```tsx
"use client";
import { useTranslations } from "next-intl";

export function Widget() {
  const t = useTranslations("common");
  return <p>{t("loading")}</p>;
}
```

With a placeholder — define it as `"Page {page} of {total}"`:

```tsx
t("pageStatus", { page: 1, total: 3 });
```

### Adding a message

Add the key to **all three** catalogues. `__tests__/unit/i18n-messages.test.ts`
fails if they drift, which is the usual way translations rot — one locale gets
the new key and the others silently render the key name to users.

```bash
npm test -- i18n-messages
```

The same suite also fails on empty strings, so a placeholder you meant to fill
in cannot ship.

## Type-safe routes

`i18n/routing.ts` lists every route:

```ts
export const routing = defineRouting({
  locales: ["en", "ur", "ar"] as const,
  defaultLocale: "en",
  pathnames: {
    "/": "/",
    "/dashboard": "/dashboard",
    "/login": "/login",
    // …
  },
});
```

That list is what makes navigation type-safe:

```tsx
import { Link } from "@/i18n/navigation";

<Link href="/dashboard">Go</Link>   // ✅
<Link href="/dashbord">Go</Link>    // ❌ compile error
```

It also feeds the sitemap and the hreflang alternates, so declaring a route once
gets it indexed correctly. **Always import navigation from `@/i18n/navigation`**
— `next/link` drops the locale prefix.

### Localising the URLs themselves

Swap the string for a per-locale object:

```ts
pathnames: {
  "/about": {
    en: "/about",
    ar: "/من-نحن",
    ur: "/تعارف",
  },
}
```

`Link href="/about"` then resolves to the right path per locale automatically,
and the sitemap and hreflang tags follow.

## Right-to-left

`app/[locale]/layout.tsx` sets `dir="rtl"` and swaps the font for Arabic and
Urdu. Everything else follows from CSS logical properties.

**Use logical utilities, not physical ones.** This is the single rule that keeps
RTL working:

| Instead of              | Use                     | Meaning             |
| ----------------------- | ----------------------- | ------------------- |
| `ml-4` / `mr-4`         | `ms-4` / `me-4`         | margin start / end  |
| `pl-4` / `pr-4`         | `ps-4` / `pe-4`         | padding start / end |
| `left-0` / `right-0`    | `start-0` / `end-0`     | inset start / end   |
| `border-l` / `border-r` | `border-s` / `border-e` | border start / end  |
| `text-left`             | `text-start`            | alignment           |
| `rounded-l-md`          | `rounded-s-md`          | corner radius       |

For the rare case that must flip, Tailwind has an `rtl:` variant:

```tsx
<ChevronRight className="h-4 w-4 rtl:rotate-180" />
```

Chevrons and arrows are the usual candidates: an arrow meaning "forward" must
point the other way in RTL.

`app/globals.css` holds only what direction alone cannot express — the Urdu and
Arabic typefaces, and their looser line height (Nastaliq needs the room). Resist
adding `[dir="rtl"] .my-class { … }` rules; a logical utility is almost always
the better answer.

### Fonts

| Locale | Font               | Loaded by          |
| ------ | ------------------ | ------------------ |
| `en`   | Geist Sans / Mono  | `geist` package    |
| `ur`   | Noto Nastaliq Urdu | `next/font/google` |
| `ar`   | Noto Naskh Arabic  | `next/font/google` |

Defined in `lib/fonts/fonts.ts`, applied as CSS variables in the root layout.
All are self-hosted by `next/font` — no request to Google at runtime.

## Adding a locale

1. **`i18n/routing.ts`** — add the code to `locales`. If it is RTL, add it to
   `RTL_LOCALES` too.
2. **`i18n/messages/<code>/`** — copy the `en` folder and translate. Keep the
   filenames and the key structure identical.
3. **`i18n/request.ts`** — import and register the catalogue in `messagesMap`.
4. **`components/layout/language-switcher.tsx`** — add the name and flag.
5. **`lib/fonts/fonts.ts`** — add a font if the script needs one, and wire it in
   the root layout's `bodyFont`.
6. Run `npm test` — the parity test tells you exactly which keys you missed.

The sitemap, hreflang tags and locale routing all derive from `routing.ts`, so
there is nothing else to update.

## Testing

`__tests__/test-utils.tsx` renders components with the **real** English
catalogue, so a missing key fails the test rather than silently rendering the key
name:

```tsx
import { renderWithProviders, screen } from "../test-utils";

renderWithProviders(<Widget />);
expect(screen.getByText("Loading")).toBeInTheDocument();
```

Pass `locale` to test another language:

```tsx
renderWithProviders(<Widget />, { locale: "ar" });
```

---

[← Routing & Layouts](./03-routing-and-layouts.md) · [Docs index](./README.md) · Next: [Styling & Theming →](./05-styling-and-theming.md)
