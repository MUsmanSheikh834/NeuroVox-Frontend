# Getting Started

[← Docs index](./README.md) · Next: [Project Structure →](./02-project-structure.md)

---

## Requirements

Node 22 or newer. Nothing else to install — but note this is a frontend app with
no backend of its own, so the auth journey needs an API to talk to. Everything
that is not auth works the moment it starts.

## Install

```bash
nvm use                      # or: fnm use — reads .nvmrc
npm install
cp .env.example .env.local
npm run dev
```

Open <http://localhost:3000>. You will be redirected to `/en`.

`.env.local` can stay exactly as copied — every variable has a working default
or is optional, except `NEXT_PUBLIC_API_BASE_URL` — point that at your backend.
See [the README](../README.md#environment-variables) for the full list.

## Try the app

| Route           | What it is                                     |
| --------------- | ---------------------------------------------- |
| `/en`           | Marketing page — header and footer             |
| `/en/login`     | Login, with live validation                    |
| `/en/signup`    | Signup, with live validation                   |
| `/en/forgot`    | Starts the password reset flow                 |
| `/en/dashboard` | Sidebar layout with a paginated table          |
| `/ur` `/ar`     | The same app in Urdu and Arabic, right-to-left |
| `/sitemap.xml`  | Generated from the route config                |

There are no route handlers — this is a frontend app, so no `/api/*` route is
served from here.

### You need a backend for auth

The auth pages are wired to real HTTP requests, not a mock. With nothing running
at `NEXT_PUBLIC_API_BASE_URL`, submitting a form shows a translated "can't reach
the server" message — that is the app working correctly, not a bug.

To make the journey work, point `NEXT_PUBLIC_API_BASE_URL` at a backend
implementing the five paths in `server-states/endpoints.ts`. The request and
response shapes are in the README under **Wiring your API**.

Everything that does not need a backend — routing, locales, themes, layouts, forms
and their validation — works immediately.

Try switching locale with the globe icon in the header, and the theme with the
icon beside it. Both persist.

## Scripts

| Script                  | What it does                            |
| ----------------------- | --------------------------------------- |
| `npm run dev`           | Development server (Turbopack)          |
| `npm run build`         | Production build                        |
| `npm start`             | Serve the production build              |
| `npm run analyze`       | Build and open a treemap of the bundles |
| `npm run lint`          | ESLint — **zero warnings allowed**      |
| `npm run typecheck`     | `tsc --noEmit`                          |
| `npm test`              | Jest                                    |
| `npm run test:watch`    | Jest in watch mode                      |
| `npm run test:coverage` | Jest with the coverage ratchet          |
| `npm run format`        | Prettier, write                         |
| `npm run format:check`  | Prettier, check only                    |

Before pushing, the four that matter:

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

## The pinned toolchain

Node and npm are pinned **in this folder**, not on your machine. Nothing here
depends on your global setup.

| File / field                      | Pins                                                      |
| --------------------------------- | --------------------------------------------------------- |
| `.nvmrc` → `22`                   | `nvm use` / `fnm use` picks your newest installed Node 22 |
| `package.json` → `engines.node`   | `>=22.0.0`, enforced at install time                      |
| `package.json` → `packageManager` | `npm@10.9.3` — Corepack pins npm too                      |
| `.npmrc` → `engine-strict=true`   | Makes `engines` a hard failure, not a warning             |
| `.npmrc` → `save-exact=true`      | `npm install <pkg>` writes an exact version, no `^`       |

`.nvmrc` holds the major only (`22`), not a patch. A pinned patch like `22.18.0`
fails with `N/A: version not yet installed` for anyone on a different Node 22
build, and buys nothing — `package-lock.json` is what makes installs
reproducible, not the Node patch level.

On the wrong Node you get a clear install-time error rather than a confusing
crash later:

```
npm error code EBADENGINE
npm error engine Unsupported engine
```

## Git hooks

Installed by `npm install` via Husky.

| Hook         | Runs                                                         |
| ------------ | ------------------------------------------------------------ |
| `pre-commit` | `lint-staged` — ESLint `--fix` then Prettier on staged files |
| `pre-push`   | `npm run typecheck`                                          |

Typecheck is on push rather than commit deliberately: it is too slow to run on
every commit, and too important to leave until CI.

## What to do next

1. Skim [Project Structure](./02-project-structure.md) — 10 minutes, saves hours.
2. Point it at your backend: set `NEXT_PUBLIC_API_BASE_URL` and check the paths in
   `server-states/endpoints.ts` against your routes.
3. Delete what you do not need. `socket/` has no importers, and `lib/firebase/`
   plus `public/firebase-messaging-sw.js` come out together if you are not sending
   push notifications.
4. Set `NEXT_PUBLIC_SITE_URL` before you deploy, or search engines index the
   wrong host.

---

[← Docs index](./README.md) · Next: [Project Structure →](./02-project-structure.md)
