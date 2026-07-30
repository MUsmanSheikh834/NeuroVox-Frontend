# Project Structure

[← Getting Started](./01-getting-started.md) · [Docs index](./README.md) · Next: [Routing & Layouts →](./03-routing-and-layouts.md)

---

## The tree

```
app/                            Routes. Nothing but routing lives here.
  robots.ts  sitemap.ts         Generated from the route config
  global-error.tsx              Last-resort boundary (replaces the root layout)
  globals.css                   Design tokens, base layer, RTL fonts
  [locale]/
    layout.tsx                  <html>, fonts, direction, providers
    error.tsx                   Error boundary with i18n + theming
    not-found.tsx               404
    opengraph-image.tsx         Social card, one per locale
    (marketing)/                Public pages — header + footer
    (dashboard)/                Signed-in pages — sidebar + header
    (auth)/                     login, signup, forgot, otp, reset

components/
  ui/                           shadcn primitives (25). Vendored, editable.
  layout/                       Header, sidebar, footer, nav config, skip link
  shared/                       App-wide compositions (EmptyState, PageHeader…)

server-states/                  The whole data layer, in one place
  endpoints.ts                  ← the API contract. Edit this first.
  client.ts                     Typed fetch wrapper, server + client
  errors.ts                     ApiError + the seven ApiErrorKind values
  error-message.ts              kind → translated message key
  query-client.ts               Per-request server / singleton browser client
  query-keys.ts                 Key factories, so keys cannot drift
  types.ts                      User, AuthResponse — what the API returns
  services/                     auth.ts, posts.ts — one module per feature
  hooks/                        use-auth, use-auth-mutations
  store/                        Zustand: auth-store, ui-store, ssr-safe-storage

lib/
  auth/                         Session cookie, reset-flow cookie
  schemas/                      zod schemas + the localising resolver
  seo/                          Canonical origin, hreflang alternates
  security/                     CSP and security-header construction
  cookie/                       Cookie read/write helpers
  env.ts                        Validated environment variables
  firebase/  socket → (root)    Optional integrations
  fonts/  icons/  tailwind-utils/

hooks/                          Non-data hooks: viewport, push notifications
providers/                      React context providers
i18n/                           Routing, request config, message catalogues
logger/                         Pino, browser + server safe
socket/                         Socket.IO / WebSocket clients (optional)
__tests__/                      Jest suites + `renderWithProviders`
docs/                           You are here
proxy.ts                        Middleware — auth guards, locale, security headers
```

## What belongs where

The organising rule: **a folder holds one kind of thing, and you should be able
to guess the folder from the thing.**

### `app/` — routing only

Files here exist because Next's router requires them at that path. If a file
is not a `page`, `layout`, `loading`, `error`, `route`, or a metadata
convention, it probably belongs in `components/` or `lib/`.

The exception is a folder prefixed with `_`, which the router ignores — the right
home for a component used by exactly one route group. `(dashboard)/dashboard/
_components/` is the example: colocating it means deleting the route deletes its
components too.

**A `page.tsx` holds metadata and one component call — nothing else.** Every page
in the app follows the same shape:

```tsx
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  /* title, description, alternates, robots */
}

export default async function LoginPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <LoginForm />;
}
```

The markup, state, and data fetching live in the route's `_components/` folder.
This keeps the SEO surface of a route readable at a glance, and it is why the
auth forms are `_components/login-form.tsx` rather than the page itself: a page
that is `"use client"` cannot export `generateMetadata` at all, so putting the
form inline would silently cost the route its title, description, and hreflang
alternates.

Every file and folder name is **kebab-case**, with no exceptions beyond the ones
the frameworks impose (`[locale]`, `(auth)`, `_components`, `__tests__`).

### `components/ui/` — primitives

Vendored [shadcn/ui](https://ui.shadcn.com). These are **your** files, not a
dependency — edit them freely. They are unopinionated building blocks: a button
knows nothing about your domain.

25 ship by default. Add more with `npx shadcn@latest add <name>` rather than
writing your own — `components/ui/` holds the vendored shadcn primitives.

### `components/shared/` — compositions

Multi-primitive components that carry a decision: `EmptyState`, `PageHeader`,
`ConfirmDialog`. The line against `ui/` is opinion — `Button` has none,
`EmptyState` has several (icon above title, description below, action last).

### `components/layout/` — app chrome

Header, sidebar, footer, navigation config, skip link. These know about the
app's structure, which is why they are not in `shared/`.

### `server-states/` — the data layer

Everything between a component and the API, in one directory, because these files
only ever change together. Rename an endpoint and you touch `endpoints.ts`, maybe
a service, maybe a query key — walking three sibling folders to do it is how the
pieces drift apart.

| Inside             | Holds                                                                   |
| ------------------ | ----------------------------------------------------------------------- |
| `endpoints.ts`     | Every URL the app requests. **The one file to edit for a new backend.** |
| `client.ts`        | The typed `fetch` wrapper — auth header, timeout, zod parse             |
| `errors.ts`        | `ApiError` and the seven `ApiErrorKind` values                          |
| `error-message.ts` | Maps a kind to a translated message key                                 |
| `query-client.ts`  | Per-request client on the server, singleton in the browser              |
| `query-keys.ts`    | Key factories. Inline a key and the prefetch/`useQuery` pair desyncs    |
| `types.ts`         | `User`, `AuthResponse` — the shapes the API returns                     |
| `services/`        | One module per feature: a schema, typed functions, no `any`             |
| `hooks/`           | The TanStack Query hooks components actually call                       |
| `store/`           | Zustand — the session and UI state, plus SSR-safe persistence           |

The flat files are infrastructure shared by every feature; the three folders are
what grows as you add features. A component imports from `hooks/` and nothing else
in here.

`store/` sits inside a folder named for server state because the session is the
one piece of client state that only exists as a consequence of a server response —
splitting it off meant `use-auth` reaching across two top-level folders to do one
job.

### `lib/` — logic with no JSX and no network

Everything else that does not render: cookies, zod schemas, SEO helpers, CSP
construction, env validation. Grouped by concern, not by type — no `lib/utils.ts`,
`lib/types.ts`, `lib/constants.ts` catch-alls.

### `hooks/` — non-data hooks

What is left once the query hooks moved: `use-mobile.ts` (a viewport listener) and
`use-notifications.ts` (Firebase push). Neither touches the API. A hook used by
exactly one component belongs beside that component.

### `server-states/store/` vs `providers/`

Two ways to hold state, and they are not interchangeable:

- **`server-states/store/`** — Zustand. Global client state that many unrelated
  components read. No provider needed, and no re-render of the tree when it changes.
- **`providers/`** — libraries that genuinely require React context
  (theme, query client, notifications).

Reach for a store first. Context re-renders everything below it.

## Import paths

`@/` maps to the repo root, so imports are absolute from anywhere:

```ts
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/server-states/client";
```

Relative imports (`../`) are fine **within** a feature folder, where they
express real locality. Reaching across features relatively (`../../../lib/...`)
is a sign the code belongs somewhere else.

## Why there is no `src/`

Everything at the repo root is either a route (`app/`), source, or config, and
the config files are already visually separated by the leading dot or the
`.config` suffix. A `src/` directory would add a level of nesting to every
import path in exchange for separation the file listing already gives you.

If you prefer `src/`, move everything except `app/`, config files and `docs/`
into it and update the single `paths` entry in `tsconfig.json`.

## Files you will edit most

| To change…            | Edit                                           |
| --------------------- | ---------------------------------------------- |
| Routes                | `i18n/routing.ts` **and** the folder in `app/` |
| API paths             | `server-states/endpoints.ts`                   |
| Sidebar links         | `components/layout/nav-items.ts`               |
| Protected routes      | `proxy.ts` → `PROTECTED_ROUTES`                |
| Colours, radius       | `app/globals.css`                              |
| Copy in any language  | `i18n/messages/<locale>/`                      |
| Validation rules      | `lib/schemas/`                                 |
| Environment variables | `lib/env.ts` **and** `.env.example`            |
| Security headers      | `lib/security/csp.ts`                          |

Notice how many come in pairs. Those pairings are the main thing to remember;
each is called out again in the relevant guide.

---

[← Getting Started](./01-getting-started.md) · [Docs index](./README.md) · Next: [Routing & Layouts →](./03-routing-and-layouts.md)
