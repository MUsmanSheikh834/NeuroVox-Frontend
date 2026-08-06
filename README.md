# Next.js Boilerplate

A lean, production-ready Next.js 16 starter. Every file in this repo is wired
into something — there are no demo pages to delete before you start.

Built with TypeScript, React 19, Tailwind CSS 4, and the App Router.

## What's included

| Area         | Choice                                                        |
| ------------ | ------------------------------------------------------------- |
| Framework    | Next.js 16 (App Router, Turbopack)                            |
| Styling      | Tailwind CSS 4 + shadcn/ui (25 curated components)            |
| Client state | Zustand — session in memory, never `localStorage`             |
| Server state | TanStack Query                                                |
| Forms        | react-hook-form + zod, accessible `<Form>` primitives         |
| i18n         | next-intl — English, Urdu, Arabic, with full RTL              |
| Auth         | Full journey wired to your API; cookie session + route guards |
| Theming      | next-themes — light, dark, ocean                              |
| HTTP         | Typed `fetch` client — zod-parsed, works server + client      |
| Logging      | Pino (browser + server safe)                                  |
| Testing      | Jest + Testing Library                                        |
| Optional     | Firebase push notifications, Socket.IO / WebSocket clients    |

**Frontend only.** There are no route handlers and no `app/api/` — this app owns
no backend. Every request leaves it for the API at `NEXT_PUBLIC_API_BASE_URL`,
and every path it asks for is declared in one file:
[`server-states/endpoints.ts`](server-states/endpoints.ts).

Point that at a backend implementing those five auth routes and the whole journey
— login, signup, forgot, OTP, reset — works with no code changes. There are no
mocks to find and delete first.

## Getting started

```bash
nvm use                      # or: fnm use — reads .nvmrc
npm install
cp .env.example .env.local   # then fill in the values you need
npm run dev
```

Open <http://localhost:3000> — you'll be redirected to `/en`.

### Toolchain

The Node and npm versions are pinned **in this folder**, not on your machine — nothing here
depends on your global setup.

| File / field                      | Pins                                                      |
| --------------------------------- | --------------------------------------------------------- |
| `.nvmrc` → `22`                   | `nvm use` / `fnm use` picks your newest installed Node 22 |
| `package.json` → `engines.node`   | `>=22.0.0`, enforced at install time                      |
| `package.json` → `packageManager` | `npm@10.9.3` — Corepack pins npm too                      |
| `.npmrc` → `engine-strict=true`   | Makes `engines` a hard failure, not a warning             |
| `.npmrc` → `save-exact=true`      | `npm install <pkg>` writes an exact version, no `^`       |

`.nvmrc` holds the major only (`22`), not a patch. A pinned patch like `22.18.0` fails with
`N/A: version not yet installed` for anyone on a different Node 22 build, and buys nothing —
`package-lock.json` is what makes installs reproducible, not the Node patch level.

On the wrong Node you get a clear install-time error rather than a confusing crash later:

```
npm error code EBADENGINE
npm error engine Unsupported engine
```

### Scripts

| Script              | Purpose                    |
| ------------------- | -------------------------- |
| `npm run dev`       | Development server         |
| `npm run build`     | Production build           |
| `npm start`         | Serve the production build |
| `npm run lint`      | ESLint (flat config)       |
| `npm run typecheck` | `tsc --noEmit`             |
| `npm test`          | Jest                       |
| `npm run format`    | Prettier write             |

## Project structure

```
app/
  [locale]/
    layout.tsx                <html>, fonts, direction, providers
    (marketing)/              Public pages — header + footer
    (dashboard)/              Authenticated pages — sidebar + header
    (auth)/                   Login, signup, forgot, otp, reset
components/
  ui/                         shadcn/ui primitives — pull from these
  layout/                     Header, sidebar, footer, nav config
  shared/                     App-wide compositions (EmptyState, PageHeader…)
server-states/                Everything between the app and the API
  endpoints.ts                ← the API contract. Edit this first.
  client.ts                   Typed fetch wrapper (server + client)
  errors.ts  error-message.ts ApiError kinds → translated copy
  query-client.ts             Per-request on the server, singleton in browser
  query-keys.ts               Key factories — never inline a key
  types.ts                    User / AuthResponse schemas
  services/                   One module per feature (auth, posts)
  hooks/                      TanStack Query hooks over the services
  store/                      Zustand (auth session, ui) + SSR-safe storage
hooks/                        Non-data hooks (viewport, push notifications)
lib/
  auth/                       Session cookie, reset-flow cookie
  schemas/                    zod schemas shared by forms and requests
  seo/                        metadataBase, canonical + hreflang helpers
  security/                   CSP + security header construction
  cookie/ firebase/ fonts/ icons/ tailwind-utils/
i18n/                         Routing, request config, message catalogues
proxy.ts                      Middleware: auth guards + locale routing
```

## Layouts

Which chrome a page gets is decided by **which route group it lives in** — not
by runtime state. Move a page between groups and its layout follows.

| Route group   | Chrome             | Example URL     |
| ------------- | ------------------ | --------------- |
| `(marketing)` | Header + footer    | `/en`           |
| `(dashboard)` | Sidebar + header   | `/en/dashboard` |
| `(auth)`      | Centred split card | `/en/login`     |

The dashboard shell is flexbox-based, so RTL works through logical properties
(`border-e`, `ms-*`) with no width calculations to keep in sync. Sidebar
collapse and the mobile drawer are the only interactive layout state, and they
live in `server-states/store/ui-store.ts`.

To add a dashboard page: create it under `app/[locale]/(dashboard)/`, add the
route to `i18n/routing.ts`, add a nav entry in `components/layout/nav-items.ts`,
and add the path to `PROTECTED_ROUTES` in `proxy.ts`.

### Pages hold metadata, not markup

Every `page.tsx` in this app has the same shape — `generateMetadata`, then a
default export that awaits `params`, calls `setRequestLocale`, and renders **one**
component. The markup, state and data fetching live in that route's `_components/`
folder (`login/_components/login-form.tsx`, `dashboard/_components/dashboard-content.tsx`).

This is not only tidiness. A page marked `"use client"` **cannot export
`generateMetadata`**, so an interactive form written directly into `page.tsx`
silently costs the route its title, description and hreflang alternates. Keeping
pages thin keeps the SEO surface of every route visible in one screenful.

Every file and folder name is **kebab-case**, without exception beyond the ones
the frameworks impose (`[locale]`, `(auth)`, `_components`, `__tests__`).

## State management

Everything in this section lives under `server-states/` — the services, the query
hooks, the query client and keys, and the Zustand stores. One directory, because
these files change together.

**Server state → TanStack Query.** Anything fetched from an API. Hooks in
`server-states/hooks/`, requests in `server-states/services/`.

**Client state → Zustand.** Two stores ship by default, in `server-states/store/`:

- `server-states/store/auth-store.ts` — the session. **Not persisted** — cookies are the
  durable copy, so no token ever reaches `localStorage`.
- `server-states/store/ui-store.ts` — sidebar collapse (persisted; non-sensitive), mobile nav

The auth store exposes `isInitialized` (cookies read yet?) and the UI store
exposes `hasHydrated`. Gate dependent UI on them, otherwise the
server HTML and the first client render disagree and React logs a hydration
mismatch.

## Authentication

The session lives in two places on purpose:

- **Zustand store** — what components read.
- **Cookies** — what the middleware in `proxy.ts` can see, since it runs before
  any JavaScript does.

`server-states/hooks/use-auth-mutations.ts` holds the login and signup mutations; each one
writes both places through a single `commitSession` helper.

Route protection is in `proxy.ts`, and only there. A client-side guard component
would run after the page has already been sent, so it can hide UI but cannot
protect anything — the middleware is the boundary.

Nothing is persisted to `localStorage`. The store is in-memory and rehydrates
from cookies on mount, so an XSS payload cannot read the token out of storage.

The password reset flow (`forgot → otp → reset`) is gated by an `auth_flow`
cookie managed in `lib/auth/auth-flow.ts`, so `/reset` can't be deep-linked.

### Wiring your API

Two things to set, and auth works:

1. `NEXT_PUBLIC_API_BASE_URL` in `.env.local` — the origin.
2. `server-states/endpoints.ts` — the paths, if yours differ from the defaults.

```ts
export const endpoints = {
  auth: {
    login: "/auth/login",
    signup: "/auth/signup",
    forgotPassword: "/auth/forgot-password",
    verifyOtp: "/auth/verify-otp",
    resetPassword: "/auth/reset-password",
  },
  posts: { list: "/posts" },
} as const;
```

Nothing else in the app hardcodes a URL, so `/sign-in` instead of `/login` is a
one-line change here — not a grep through five pages.

What the endpoints must return:

| Endpoint         | Request                     | Response          |
| ---------------- | --------------------------- | ----------------- |
| `login`          | `{ email, password }`       | `{ token, user }` |
| `signup`         | `{ name, email, password }` | `{ token, user }` |
| `forgotPassword` | `{ email }`                 | `204`, or any 2xx |
| `verifyOtp`      | `{ code }`                  | `{ resetToken }`  |
| `resetPassword`  | `{ password, resetToken }`  | `204`, or any 2xx |

`user` is `{ id, name, email, avatar? }` — the shape in `server-states/types.ts`.
Responses are zod-parsed on arrival, so a renamed field fails once, at the
boundary, naming the field, instead of surfacing later as a blank user menu.

The request layer lives in `server-states/services/auth.ts`; `server-states/hooks/use-auth-mutations.ts`
wraps it in TanStack Query mutations and writes the session to cookies and the
Zustand store on success. The forms call the hooks and know nothing about HTTP.

### Error messages

A failed request throws an `ApiError` carrying a `kind` — `network`, `timeout`,
`auth`, `validation`, `client`, `server`, `parse`. `apiErrorKey()` in
`server-states/error-message.ts` maps it to a translated sentence from the `api`
message namespace, so a user sees their own language rather than whatever the
backend wrote for its developers.

Login and OTP override the `auth` kind: a 401 there means "wrong credentials",
not "your session expired".

## Forms and validation

**react-hook-form + zod**, wired through the primitives in
`components/ui/form.tsx`:

```tsx
const form = useForm<LoginInput>({
  resolver: authResolver<LoginInput>(loginSchema, vt),
  mode: "onBlur",
  defaultValues: { email: "", password: "" },
});

<Form {...form}>
  <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
    <FormField
      control={form.control}
      name="email"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t("emailLabel")}</FormLabel>
          <FormControl>
            <Input type="email" autoComplete="email" {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  </form>
</Form>;
```

Route every field through `FormField`. It is not a style preference: `FormItem`
generates the ids and `FormControl` sets `aria-describedby` and `aria-invalid`,
so the error is actually announced. An error rendered as a loose `<p>` beside an
input is invisible to a screen reader.

### Schemas

`lib/schemas/auth.ts` holds one schema per form. The same schema validates the
form _and_ the request payload sent by `server-states/services/auth.ts`, so the two cannot
disagree about what a valid password is. `OTP_LENGTH` lives here too — the schema
and the OTP input both read it, so changing 6 to 4 is one edit.

Client-side validation is a usability feature, never a security boundary. Your
backend must validate independently.

Validation messages in a schema are **translation keys**, not sentences — a
schema is built once at import time, when no locale exists. `authResolver`
resolves them per render through `auth.validation`, so add a key to all three
catalogues (the parity test will fail if you miss one).

## Internationalisation

Messages are TypeScript modules under `i18n/messages/<locale>/`, one file per
namespace, re-exported from `index.ts`.

`i18n/routing.ts` declares every route in the app. That's what makes `Link`,
`redirect` and `useRouter` from `i18n/navigation.ts` type-safe — an href typo
becomes a compile error. **Add an entry there whenever you add a route.**

Arabic and Urdu render RTL automatically: the root layout sets `dir` and swaps
in the right font. Use Tailwind's logical properties (`ms-`, `me-`, `ps-`,
`pe-`, `border-s`, `border-e`) rather than left/right ones.

`__tests__/unit/i18n-messages.test.ts` fails the build if the locales drift
apart, which is the usual way translations rot.

## Security headers

Set per-request in `proxy.ts` from `lib/security/csp.ts` — CSP, HSTS,
`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and COOP.
HSTS is skipped in development so `localhost` never gets pinned to HTTPS.

**Known gap:** `script-src` allows `'unsafe-inline'`. The stronger policy is a
per-request nonce with `'strict-dynamic'`, which Next.js supports by reading the
nonce from the `Content-Security-Policy` request header — but only when that
header arrives via `NextResponse.next({ request: { headers } })`. `next-intl`'s
middleware builds its own rewrite response and drops those headers; with a nonce
policy in place Next emitted 29 script tags and nonced none of them, which would
block the whole bundle. The reasoning and the migration path are documented in
`lib/security/csp.ts`.

The other directives are unaffected and still do real work: `frame-ancestors
'none'` (clickjacking), `base-uri 'self'` (base-tag hijacking), `form-action
'self'` (form exfiltration), plus `connect-src`/`img-src` allowlists.

If you add a third-party script, add its origin to `script-src` — and test it,
since runtime-injected scripts never appear in the initial HTML and so are easy
to miss until the feature is actually exercised.

## Accessibility

- Skip link is the first focusable element on every page (`components/layout/skip-link.tsx`)
- Each layout marks its `<main id="main-content" tabIndex={-1}>` as the target
- `<html lang>` and `dir` are set per locale
- Sidebar and mobile-drawer `<nav>` landmarks are individually labelled

## Optional integrations

These ship wired but unused — delete the folder and the dependency if you
don't need them.

- **Firebase push** — `lib/firebase/`, `providers/firebase-notification-provider.tsx`,
  `hooks/use-notifications.ts`, `public/firebase-messaging-sw.js`. Needs the
  `NEXT_PUBLIC_FIREBASE_*` env vars.
- **Socket.IO / WebSocket** — `socket/`. Point it at your server and call it
  from a client component.

## Environment variables

See [`.env.example`](./.env.example) for the full list with comments. The only
one you need to get started is:

```bash
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api
```

Everything else — Firebase push, Socket.IO — is optional and the app runs
without it.

## Data fetching

`server-states/client.ts` is a typed `fetch` wrapper that runs in Server Components
_and_ the browser. Pass a zod schema and the response is validated at the
boundary:

```ts
const posts = await apiFetch(endpoints.posts.list, {
  query: { page: 1 },
  schema: postListSchema,
  next: { revalidate: 60, tags: ["posts"] },
});
```

Paths come from `endpoints.ts`, never inline — that is what keeps the API contract
readable in one file.

Every failure throws an `ApiError` with a `kind` (`network`, `timeout`, `auth`,
`validation`, `client`, `server`, `parse`), so a caller can branch instead of
string-matching a message. `isRetryable` is what the query client uses to decide
whether to retry — a 422 never is.

**The reference pattern** is on the dashboard: the Server Component prefetches
into a per-request `QueryClient`, `HydrationBoundary` streams that cache to the
browser, and `PostsTable` calls `useQuery` with the same key — so the first
paint has data and there is no duplicate request. Keys come from
`server-states/query-keys.ts`; they must match exactly, which is why they are not
written inline.

`server-states/services/posts.ts` is that example end to end — a schema, a typed function,
a path from `endpoints.ts`. Copy its shape for real features and delete it.

## How environment variables are validated

`lib/env.ts` parses `process.env` with zod at import, and `next.config.mjs`
imports it — so a missing or malformed variable fails **the build**, naming the
variable, instead of surfacing as a runtime error in production:

```
Error: Invalid environment variables:
  NEXT_PUBLIC_SITE_URL: must be an absolute URL, e.g. https://example.com
```

Read values from `env`, not `process.env`, so they are typed and defaulted in
one place. Everything is currently `NEXT_PUBLIC_*`; when you add a server-only
secret, put it in a separate schema — a `NEXT_PUBLIC_` variable is inlined into
the client bundle and is therefore public.

## SEO

Handled centrally so it cannot drift from the routes:

- `metadataBase` + a title template in the root layout
- **hreflang** for all three locales plus `x-default`, built from
  `routing.pathnames` by `lib/seo/alternates.ts`
- `app/sitemap.ts` and `app/robots.ts`, also derived from the route config
- `opengraph-image.tsx` — a social card rendered per locale at build time
- Signed-in and mid-flow routes are `noindex` and disallowed in robots.txt

Every route prerenders. If one flips to dynamic (`ƒ` in the build output), the
usual cause is a server-side `getTranslations` in a layout or page that does not
call `setRequestLocale` first.

## Testing

```bash
npm test              # jest
npm run test:coverage # with the coverage ratchet
```

`__tests__/test-utils.tsx` exports `renderWithProviders`, which wraps a
component in the providers it actually runs under (next-intl with the real
English catalogue, TanStack Query). Use it rather than bare `render` — a
component calling `useTranslations` throws without it.

Tests assert through accessible queries (`getByLabelText`, `getByRole`), so a
broken label/input association fails the suite. `jest-axe` covers the mechanical
a11y rules; it does not replace a keyboard pass.

Coverage thresholds are a **ratchet**: they sit just below current coverage so a
drop fails the build. Raise them as you add suites; do not lower them to make a
red build green.

## Notes

- Middleware lives in `proxy.ts` — Next.js 16 renamed `middleware.ts`.
- `next lint` was removed in Next 16; `npm run lint` calls the ESLint CLI
  against `eslint.config.mjs`.
- Dependency versions are pinned exactly so installs are reproducible.
