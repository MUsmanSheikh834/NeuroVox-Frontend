# Next.js Boilerplate

A lean, production-ready Next.js 16 starter. Every file in this repo is wired
into something — there are no demo pages to delete before you start.

Built with TypeScript, React 19, Tailwind CSS 4, and the App Router.

## What's included

| Area         | Choice                                                      |
| ------------ | ----------------------------------------------------------- |
| Framework    | Next.js 16 (App Router, Turbopack)                          |
| Styling      | Tailwind CSS 4 + shadcn/ui (~44 components)                 |
| Client state | Zustand — session in memory, never `localStorage`           |
| Server state | TanStack Query                                              |
| Forms        | Plain controlled inputs — no form library                   |
| i18n         | next-intl — English, Urdu, Arabic, with full RTL            |
| Auth         | Mocked end-to-end; cookie session + middleware route guards |
| Theming      | next-themes — light, dark, ocean                            |
| HTTP         | Axios instance with interceptors (scaffolding, unused)      |
| Logging      | Pino (browser + server safe)                                |
| Testing      | Jest + Testing Library                                      |
| Optional     | Firebase push notifications, Socket.IO / WebSocket clients  |

**No backend required.** The whole auth journey runs against an in-app mock and
every form is pre-filled — clone, `npm install`, `npm run dev`, and click
straight through login, signup, and password reset.

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill in the values you need
npm run dev
```

Open <http://localhost:3000> — you'll be redirected to `/en`.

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
  global-error.tsx            Root error boundary (no providers available)
  [locale]/
    layout.tsx                <html>, fonts, direction, providers
    error.tsx                 Error boundary with i18n + theming
    not-found.tsx             404
    (marketing)/              Public pages — header + footer
    (dashboard)/              Authenticated pages — sidebar + header
    (auth)/                   Login, signup, forgot, otp, reset
      _components/            AuthField, DemoHint (private, not routed)
components/
  ui/                         shadcn/ui primitives — pull from these
  layout/                     Header, sidebar, footer, nav config
  shared/                     App-wide widgets (loaders, scroll-to-top)
stores/                       Zustand stores (auth, ui)
hooks/                        useAuth, auth mutations, responsive helpers
lib/
  auth/                       Mock auth, reset-flow cookie, client guard
  axios/                      Configured HTTP client (scaffolding)
  security/                   CSP + security header construction
  cookie/ firebase/ fonts/ icons/ tailwindUtils/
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
live in `stores/ui-store.ts`.

To add a dashboard page: create it under `app/[locale]/(dashboard)/`, add the
route to `i18n/routing.ts`, add a nav entry in `components/layout/nav-items.ts`,
and add the path to `PROTECTED_ROUTES` in `proxy.ts`.

## State management

**Server state → TanStack Query.** Anything fetched from an API.

**Client state → Zustand.** Two stores ship by default:

- `stores/auth-store.ts` — the session. **Not persisted** — cookies are the
  durable copy, so no token ever reaches `localStorage`.
- `stores/ui-store.ts` — sidebar collapse (persisted; non-sensitive), mobile nav

The auth store exposes `isInitialized` (cookies read yet?) and the UI store
exposes `hasHydrated`. Gate dependent UI on them, otherwise the
server HTML and the first client render disagree and React logs a hydration
mismatch.

## Authentication

The session lives in two places on purpose:

- **Zustand store** — what components read.
- **Cookies** — what the middleware in `proxy.ts` can see, since it runs before
  any JavaScript does.

`hooks/use-auth-mutations.ts` holds the login / signup / Google mutations; each
one writes both places through a single `commitSession` helper.

Route protection is in `proxy.ts`. `lib/auth/auth-guard.tsx` is a secondary,
client-side guard for subtrees — useful when a session expires mid-session, but
not a replacement for the middleware.

Nothing is persisted to `localStorage`. The store is in-memory and rehydrates
from cookies on mount, so an XSS payload cannot read the token out of storage.

The password reset flow (`forgot → otp → reset`) is gated by an `auth_flow`
cookie managed in `lib/auth/auth-flow.ts`, so `/reset` can't be deep-linked.

### Mock mode

`lib/auth/mock-auth.ts` stands in for the auth API. It exports
`DEMO_CREDENTIALS`, which pre-fills every form:

| Field    | Value              |
| -------- | ------------------ |
| Email    | `demo@example.com` |
| Password | `password123`      |
| OTP      | `1234`             |

Google sign-in always succeeds. Each call has ~600ms of simulated latency so
loading states are visible.

**To wire a real backend:** in `hooks/use-auth-mutations.ts`, replace each
`mock*` call with a request through `lib/axios/axios-instance.ts` (already
configured with token and 401 interceptors), then delete `lib/auth/mock-auth.ts`
and the `DemoHint` component. Nothing else changes — the mutations already
handle the session.

## Forms

There is no form library. The auth pages use controlled inputs and the browser's
own validation:

```tsx
const [email, setEmail] = useState(DEMO_CREDENTIALS.email);

<form onSubmit={handleSubmit}>
  <AuthField
    id="email"
    type="email"
    label={t("emailLabel")}
    value={email}
    onChange={(event) => setEmail(event.target.value)}
    required
  />
</form>;
```

`AuthField` (in `app/[locale]/(auth)/_components/`) is just a `Label` + `Input`
pair. Reach for a form library only when a screen actually needs one.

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
since runtime-injected scripts (like Google Identity Services) never appear in
the initial HTML.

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
- **Google OAuth** — already wired into the login and signup pages. Needs
  `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.

## Environment variables

See [`.env.example`](./.env.example) for the full list with comments. The only
one you need to get started is:

```bash
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api
```

Everything else — Google OAuth, Firebase push, Socket.IO — is optional and the
app runs without it.

## Notes

- Middleware lives in `proxy.ts` — Next.js 16 renamed `middleware.ts`.
- `next lint` was removed in Next 16; `npm run lint` calls the ESLint CLI
  against `eslint.config.mjs`.
- Dependency versions are pinned exactly so installs are reproducible.
