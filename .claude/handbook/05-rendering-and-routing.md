# 05 — Rendering & Routing

**Anchors:** `app/[locale]/layout.tsx` · `app/[locale]/(auth)/login/page.tsx` ·
`app/[locale]/(dashboard)/layout.tsx` · `lib/seo/alternates.ts` · `app/sitemap.ts` · `app/robots.ts`

## Route groups decide layout

Three groups, three chromes. The URL is unaffected — a group in parentheses is a layout boundary,
not a path segment.

| Group         | Chrome           | Layout                                |
| ------------- | ---------------- | ------------------------------------- |
| `(marketing)` | header + footer  | `app/[locale]/(marketing)/layout.tsx` |
| `(dashboard)` | sidebar + header | `app/[locale]/(dashboard)/layout.tsx` |
| `(auth)`      | centred card     | `app/[locale]/(auth)/layout.tsx`      |

**Layout never branches on runtime state.** No `{isLoggedIn ? <Sidebar/> : <Header/>}`. That
pattern re-renders the entire chrome on a state change, cannot be server-rendered without knowing
the session, and makes every layout a client component. Putting the route in the right group
instead means the chrome is decided statically, at build time, per URL.

A page needing different chrome belongs in a different group. That is the whole decision.

## The `page.tsx` contract

`login/page.tsx` is the shape every page follows — 25 lines, and none of them are markup:

```tsx
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.pages.auth.login" });
  return {
    title: t("title"),
    description: t("description"),
    alternates: alternatesFor("/login", locale as Locale),
  };
}

export default async function LoginPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LoginForm />;
}
```

Three obligations, in order:

1. **`generateMetadata`** — title, description, `alternatesFor(...)`, and `robots: { index: false }`
   on signed-in routes.
2. **`await params`** — dynamic params are promises in Next 16.
3. **`setRequestLocale(locale)`** — required for the static rendering `generateStaticParams`
   enables. Omit it and the route silently opts out of static generation.

Then one component call. All markup, state and data fetching live in that route's `_components/`
folder, which is excluded from routing by the underscore.

**Never put `"use client"` on a `page.tsx`.** A client component cannot export `generateMetadata`,
so the route loses its title, description and hreflang tags — and nothing errors. The page stays a
server component; the interactive part is a child that carries the directive itself.

## Server by default

`"use client"` only for state, effects, or event handlers, and pushed to the leaf. A page that
renders data stays a server component and uses `getTranslations`; only client components use
`useTranslations`.

The practical test: if the directive is on a component that renders more than the interactive part
itself, it is too high. `login/page.tsx` stays a server component even though the form beneath it
is entirely interactive.

## The root layout

`app/[locale]/layout.tsx` does the work no page should repeat:

- **`generateStaticParams`** (`:25`) pre-renders every locale at build time.
- **`metadataBase`** (`:38`) — without it, Open Graph image URLs are emitted relative and every
  scraper fails to fetch them.
- **A title `template`** (`:42`) so child pages set a bare title and get the site name appended.
- **`dir` and the font** chosen from the locale (`:83-86`) — see [06](./06-i18n-and-rtl.md).
- **An unknown locale is a 404** (`:71-73`), not a silent fallback to English.
- **`SkipLink` and `RouteAnnouncer`** as the first children — see [08](./08-accessibility.md).

## SEO

`alternatesFor(href, locale)` (`lib/seo/alternates.ts`) emits `canonical` plus `hreflang` for all
three locales and `x-default`. It derives URLs from `routing.pathnames`, so localising a path
updates the alternates automatically instead of leaving hand-written links pointing at routes that
no longer exist.

A multi-locale site without hreflang leaves search engines to guess whether `/en/login`,
`/ur/login` and `/ar/login` are three pages or three duplicates. They usually guess duplicates.
This is the highest-value SEO signal the app emits, and it is one function call per page.

Signed-in routes set `robots: { index: false }`.

## Boundaries

Each group has a `loading.tsx` — the Suspense fallback shown while the segment streams. Add an
`error.tsx` for a segment whose failure should not take down the whole page; it must be a client
component, since it receives a `reset` function.

## Extending it

Adding a route:

1. Create `app/[locale]/(group)/<route>/page.tsx` following the contract above.
2. Put the markup in `<route>/_components/`.
3. **Declare it in `i18n/routing.ts` `pathnames`** — otherwise the typed `Link` stops compiling.
4. If it needs a session, add it to `PROTECTED_ROUTES` in `proxy.ts` — see
   [04](./04-auth-and-session.md).
5. Add the metadata keys to all three message catalogues under `metadata.pages.*`.
6. If it should appear in search results, confirm `app/sitemap.ts` covers it.

## Anti-patterns

| Pattern                                   | What goes wrong                                                       |
| ----------------------------------------- | --------------------------------------------------------------------- |
| `"use client"` on a `page.tsx`            | `generateMetadata` silently dropped — no title, no hreflang           |
| Layout chosen by runtime state            | Whole chrome re-renders; layout becomes a client component            |
| Markup directly in `page.tsx`             | Page grows until it needs `"use client"`, and then loses its metadata |
| Missing `setRequestLocale`                | Route silently opts out of static rendering                           |
| Route not in `routing.pathnames`          | Typed `Link` fails to compile                                         |
| `next/link` instead of `i18n/navigation`  | Locale prefix dropped; user bounced to the default locale             |
| Page without `alternates`                 | Locales compete as duplicates in search results                       |
| `"use client"` above the interactive leaf | Ships a subtree to the browser for no reason                          |

## Cost & when to revisit

**The cost is ceremony**: five lines of `generateMetadata` and a `_components/` folder for what
could be one file. It buys correct metadata on every route by default rather than by memory.

**Revisit if** Next's Cache Components / `use cache` model lands in this codebase — the
`setRequestLocale` + `generateStaticParams` pairing is the current mechanism for static locale
rendering and may be superseded.

**Revisit if** a fourth chrome appears. Three groups is comfortable; beyond about five, nested
groups or a shared shell component parameterised by slot is usually cleaner than more top-level
groups.

## Checklist

- [ ] Route is in the group matching its chrome; layout does not branch on runtime state
- [ ] `page.tsx` exports `generateMetadata` and calls one component; no `"use client"`
- [ ] `params` awaited; `setRequestLocale(locale)` called
- [ ] Markup lives in `_components/`
- [ ] `"use client"` is at the leaf, not above it
- [ ] Route declared in `i18n/routing.ts`; protected routes also in `PROTECTED_ROUTES`
- [ ] `alternatesFor(...)` set; signed-in routes set `robots: { index: false }`
- [ ] Navigation imports come from `i18n/navigation.ts`
- [ ] Metadata keys exist in all three catalogues
