# CLAUDE.md

Conventions for this repository. Every agent and skill under `.claude/` defers to this file —
where a prompt and this file disagree, this file wins. Where this file and the actual code
disagree, the code wins; fix this file.

This file is the rules. The reasoning behind each one — what it costs, what it prevents, and what
would have to change for it to be revisited — is in
[`.claude/handbook/`](./.claude/handbook/README.md), one chapter per layer. Task guides are in
[`docs/`](./docs/README.md); the feature reference is the [project README](./README.md).

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · next-intl · TanStack Query ·
Zustand · react-hook-form + zod · shadcn/ui (Radix) · Jest + Testing Library. Node ≥ 22, npm.

Frontend only. There is no `app/api/` and there are **no mocks or fixtures** — every data path is
a real HTTP request through the typed client.

## Layout of the tree

| Path                          | Holds                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------- |
| `app/[locale]/`               | Routes, grouped by chrome: `(marketing)`, `(dashboard)`, `(auth)`            |
| `components/ui/`              | Vendored shadcn primitives — read before using, don't rewrite                |
| `components/{layout,shared}/` | App-level composition                                                        |
| `server-states/services/`     | Typed service modules + their `<feature>-types.ts` contracts                 |
| `server-states/hooks/`        | TanStack Query hooks over the services                                       |
| `server-states/store/`        | Zustand stores                                                               |
| `server-states/`              | Shared infra: `client.ts`, `endpoints.ts`, `errors.ts`, `query-keys.ts`      |
| `lib/`                        | Pure helpers — `schemas/`, `icons/`, `fonts/`, `seo/`, `security/`, `env.ts` |
| `i18n/`                       | `routing.ts`, `navigation.ts`, `messages/{en,ur,ar}/`                        |
| `proxy.ts`                    | Next.js 16 middleware (the file is _not_ called `middleware.ts`)             |

Types live beside the module that produces them. There is no root `types/` directory.

## Rules

**Routing and layout.** Layout comes from the route group, never from runtime state. Every route
must be declared in `i18n/routing.ts` `pathnames` or the typed `Link` stops compiling. Protected
routes go in `PROTECTED_ROUTES` in `proxy.ts`; gated-flow steps go in `FLOW_ROUTES`. Import
`Link`/`redirect`/`useRouter` from `i18n/navigation.ts`, never from `next/link` or
`next/navigation` — the raw ones drop the locale prefix.

**Pages.** A `page.tsx` holds `generateMetadata` and one component call, nothing else. It awaits
`params`, calls `setRequestLocale(locale)`, and returns a single component; all markup, state and
fetching go in that route's `_components/`. Never put `"use client"` on a `page.tsx` — a client
page cannot export `generateMetadata`, so the route silently loses its title and hreflang tags.
`app/[locale]/(auth)/login/page.tsx` is the pattern.

**Server components by default.** `"use client"` only for state, effects, or event handlers, and
pushed to the leaf. Server components use `getTranslations`, not `useTranslations`.

**State.**

| Kind                 | Home                                               |
| -------------------- | -------------------------------------------------- |
| Server data          | TanStack Query — `server-states/{services,hooks}/` |
| Client/session state | Zustand — `server-states/store/`                   |
| Form state           | react-hook-form + zod — `lib/schemas/`             |
| Derived value        | Computed at render, never a second source          |
| Theme                | `next-themes` via `providers/theme-provider.tsx`   |

No Redux. No context provider carrying server data — `providers/` is for cross-cutting concerns
only. Read stores through their narrow selectors (`useUser`, `useIsAuthenticated`), not wholesale.
Anything auth-dependent gates on `isInitialized`, or the server HTML disagrees with the first
client render.

**Data layer.** Every URL comes from `server-states/endpoints.ts` — a literal in a service
function is a defect. One zod schema per response, passed as `schema:` so the body is validated at
the boundary; never `as SomeType` on a response. One named export per operation (`fetchX`,
`createX`) — plain async functions, no repository classes. Let `ApiError` propagate; callers
branch on `kind` and `apiErrorKey()` turns it into translated copy. Use `server-states/client.ts`
(`api.get/post/…`); do not call `fetch` directly or add an HTTP library. Query keys come from
`server-states/query-keys.ts` — inline keys silently break invalidation.

**Forms.** react-hook-form + zod, never hand-rolled `useState`. Schema in `lib/schemas/`, wired
through `authResolver` so messages resolve from the catalogue. Build fields with `Form`,
`FormField`, `FormItem`, `FormLabel`, `FormControl`, `FormMessage` from `components/ui/form.tsx` —
they wire `htmlFor`, `aria-invalid` and `aria-describedby` for you.
`app/[locale]/(auth)/login/_components/login-form.tsx` is the pattern.

**i18n.** No user-facing string outside `i18n/messages/`. Every key must exist in **all three**
locales (`en`, `ur`, `ar`) with identical key sets — `__tests__/unit/i18n-messages.test.ts` fails
the build otherwise. Clear English in `ur`/`ar` is acceptable; a missing key is not. Dates,
numbers and currency go through `next-intl` formatters or `Intl.*` with the active locale.

**RTL by construction.** Logical properties only: `ms-`/`me-`, `ps-`/`pe-`, `border-s`/`border-e`,
`start-`/`end-`, `text-start`/`text-end`, `rounded-s*`/`rounded-e*`. Never `ml-`, `mr-`, `left-`,
`right-`, `text-left`. Directional icons must mirror under RTL.

**Icons** come from `@/lib/icons/icons` under their real lucide names (`LogOut`, `Menu`, `X`) —
never `lucide-react` directly, never an invented alias. Missing icons get added to that file's
export list, alphabetically.

**Accessibility is part of "done".** Visible `<Label htmlFor>` on every input; `<button>`/`<a>`
for anything interactive, never a `div` with `onClick`; one `<h1>` per page with no skipped
levels; `aria-label` on icon-only buttons; `alt=""` on decorative images; distinct `aria-label`s
on duplicate landmarks.

**Security.** Nothing sensitive in `localStorage` — the session token lives in a cookie. Persist
only non-sensitive fields in Zustand, via `server-states/store/ssr-safe-storage.ts`.

`proxy.ts` is an **optimistic** gate, not authorization. It checks that an auth cookie is present
and redirects early; it does not validate the session, and layouts do not re-run on client-side
navigation. Never let it be the only thing standing between a user and someone else's data — the
real check belongs next to the data, in the service call that returns it. Middleware-only
authorization is bypassable (the CVE-2025-29927 class of bug).

**Dependencies.** The repo is deliberately lean. Do not add one; report that you think you need it
and let a human decide. Use `logger/`, not `console.log`.

## Gates

```bash
npm run typecheck     # tsc --noEmit, zero errors
npm run lint          # eslint --max-warnings=0, warnings fail too
npm run format:check  # prettier, no diff
npm run test:coverage # jest green and thresholds met
npm run build         # the only gate that catches server/client boundary errors
```

Coverage thresholds in `jest.config.ts` are a ratchet set just below current achievement — a drop
fails the build. Never lower one to go green. `tsc` stops early on `TS2307`, so a short error list
after a module-resolution failure is not the total.

## Working here

Read two or three neighbouring files before writing a new one — this codebase has strong
conventions and inferring them from neighbours beats inventing. Prefer fewer composable components
over one component with many boolean props. Never report success on a red build.

`.claude/` holds the automation: `/feature` builds one, `/frontend-review` reviews a diff,
`/verify` checks the repo is sound. See [`.claude/README.md`](./.claude/README.md).
