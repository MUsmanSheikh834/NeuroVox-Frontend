# Routing & Layouts

[← Project Structure](./02-project-structure.md) · [Docs index](./README.md) · Next: [Internationalisation →](./04-internationalisation.md)

---

## Every URL is locale-prefixed

There is one dynamic segment at the top — `app/[locale]/` — so every page lives
under `/en`, `/ur` or `/ar`. Visiting `/` redirects to the default locale.

`app/[locale]/layout.tsx` is the only place that renders `<html>`. It sets
`lang` and `dir`, loads the fonts, and mounts the providers.

## Route groups decide the chrome

A folder in parentheses groups routes without appearing in the URL. Which shell
a page gets is decided by **which group it lives in** — not by runtime state.
Move a page between groups and its layout follows.

| Group         | Chrome                    | Example URL     |
| ------------- | ------------------------- | --------------- |
| `(marketing)` | Header + footer           | `/en`           |
| `(dashboard)` | Sidebar + header          | `/en/dashboard` |
| `(auth)`      | Split panel, centred card | `/en/login`     |

This is why there is no `isLoggedIn ? <AppShell> : <PublicShell>` anywhere: the
router already answers that question, statically, before any JavaScript runs.

## Special files

Next assigns meaning by filename. What each one gives you here:

| File              | Effect                                                          |
| ----------------- | --------------------------------------------------------------- |
| `page.tsx`        | The route becomes reachable                                     |
| `layout.tsx`      | Wraps every page below it; **does not re-render** on navigation |
| `loading.tsx`     | Wraps the segment in Suspense; shown while the page resolves    |
| `error.tsx`       | Error boundary for the segment. Must be a Client Component      |
| `not-found.tsx`   | Rendered by `notFound()` and for unmatched paths                |
| `route.ts`        | An HTTP endpoint instead of a page                              |
| `opengraph-image` | Generates the social preview image                              |
| `_folder`         | Ignored by the router — safe for colocated components           |

### Error boundaries, in layers

Three, and they catch different things:

| File                         | Catches                     | Has providers? |
| ---------------------------- | --------------------------- | -------------- |
| `app/global-error.tsx`       | Failures in the root layout | **No**         |
| `app/[locale]/error.tsx`     | Failures in any page below  | Yes            |
| `app/[locale]/not-found.tsx` | 404s                        | Yes            |

`global-error.tsx` _replaces_ the root layout when it renders, so no provider is
mounted — no i18n, no theme, no design tokens. That is why its copy is hardcoded
English and its styles are inline. It is not an oversight; anything else would
throw a second error while handling the first.

To scope errors more tightly, add an `error.tsx` inside a group so a failure in
one page does not blank the whole locale shell.

### Loading states

Each group has a `loading.tsx` that renders a skeleton matched to that group's
layout. The presence of the file is what wraps the segment in a Suspense
boundary — so the sidebar and header stay interactive while the page resolves.

Match the real layout roughly. A skeleton that shifts everything when the real
content swaps in is worse than no skeleton.

## Adding a route

Four steps. They are separate because the router, the type-safe link layer, the
navigation UI and the auth guard are genuinely different concerns — but forget
step 2 and `Link` will not compile, which is the point.

**1. Create the page** in the right group:

```tsx
// app/[locale]/(dashboard)/settings/page.tsx
import { setRequestLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";

type Props = { params: Promise<{ locale: string }> };

export default async function SettingsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale); // required — see the warning below
  const t = await getTranslations("settings");

  return <PageHeader title={t("title")} />;
}
```

**2. Declare it** in `i18n/routing.ts`:

```ts
pathnames: {
  "/dashboard": "/dashboard",
  "/settings": "/settings",   // ← add
}
```

This is what makes `<Link href="/settings">` type-check. A typo is now a compile
error instead of a 404 in production.

**3. Add a nav entry** (dashboard routes only) in `components/layout/nav-items.ts`:

```ts
export const DASHBOARD_NAV: NavItem[] = [
  { href: "/dashboard", labelKey: "dashboard", icon: BarChart3 },
  { href: "/settings", labelKey: "settings", icon: Settings },
];
```

`href` is typed against the routes you declared in step 2. `labelKey` resolves
against the `navigation.main` namespace — add it to all three locales.

**4. Protect it** if it needs a session, in `proxy.ts`:

```ts
const PROTECTED_ROUTES = ["/dashboard", "/settings"];
```

Then add metadata and a translation for the title (see `generateMetadata` in any
existing page, and `lib/seo/alternates.ts` for the canonical + hreflang tags).

> **`setRequestLocale` is not optional.**
> Any page or layout that translates on the server must call it before
> `getTranslations`. Miss it and next-intl marks the route request-scoped, which
> silently drops it from static rendering — the build output flips from `●` to
> `ƒ`. Check the build output after adding a route.

## Calling an API

There is no `app/api/` and no Route Handler in this project — it is a frontend
app, and requests go to a backend you run. Adding one means two edits, neither in
`app/`:

1. Add the path to `server-states/endpoints.ts`.
2. Add a typed function in `server-states/`, following `posts.ts`.

```ts
// server-states/services/posts.ts
export async function fetchPosts({ page = 1 } = {}): Promise<PostList> {
  return apiFetch(endpoints.posts.list, { query: { page }, schema: postListSchema });
}
```

If you do add a Route Handler later it will work — `proxy.ts` excludes `/api` from
its matcher for exactly that reason — but know that it is **not** locale-prefixed,
gets none of the security headers `proxy.ts` sets, and that any auth check has to
happen inside the handler itself.

## Navigation

Always import from `@/i18n/navigation`, never from `next/link` or
`next/navigation`:

```tsx
import { Link, useRouter, usePathname, redirect } from "@/i18n/navigation";
```

These wrappers keep the current locale on every navigation and type-check the
href. Using `next/link` directly drops the locale prefix and sends the user to a 404.

The exception is `useRouter` for a **non**-route action such as `router.refresh()`
— but if you are pushing a path, use the i18n one.

## The rendering modes

`npm run build` prints one of these per route:

| Symbol | Mode    | Meaning                                     |
| ------ | ------- | ------------------------------------------- |
| `○`    | Static  | Prerendered, no params                      |
| `●`    | SSG     | Prerendered for each `generateStaticParams` |
| `ƒ`    | Dynamic | Rendered per request                        |

Every page route here should be `●`. If one becomes `ƒ`, the usual cause is a
missing `setRequestLocale` call — see the note above.

---

[← Project Structure](./02-project-structure.md) · [Docs index](./README.md) · Next: [Internationalisation →](./04-internationalisation.md)
