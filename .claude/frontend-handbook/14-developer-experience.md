# 14 — Developer Experience

> Linting, formatting, hooks, editor setup, and automation — the tooling that removes an entire
> category of decisions from your team's day.

**Status:** Verified July 2026. ESLint 9 flat config is the standard; ESLint 10 drops legacy
`.eslintrc` support.

---

## Overview

**Why DX is an engineering concern, not a comfort concern:** every second of friction is
multiplied by every developer, every day. A 3-minute dev server startup costs a 10-person team
roughly 100 hours a year. A lint rule that catches a bug class costs zero once configured. Format
debates in code review cost trust.

**The DX principle:** _make the right thing the easy thing, and make the wrong thing impossible._
Every rule you enforce mechanically is a rule nobody has to remember, argue about, or catch in
review.

**The 2026 tooling landscape:**

| Concern         | Standard ✅                           | Challenger              | Notes                                             |
| --------------- | ------------------------------------- | ----------------------- | ------------------------------------------------- |
| Bundler         | **Vite** (SPA) / **Turbopack** (Next) | Rspack, Farm            | webpack ⚠️ legacy for new projects                |
| Formatter       | **Prettier**                          | **Biome** (much faster) | Both fine; pick one                               |
| Linter          | **ESLint 9** (flat config)            | **Biome**, **oxlint**   | ESLint still has the deepest plugin ecosystem     |
| Type checker    | **TypeScript 7** (`tsgo`)             | —                       | 8–12× faster than the JS compiler                 |
| Test runner     | **Vitest**                            | Jest                    | Vitest for new projects                           |
| Package manager | **pnpm**                              | npm, Bun, Yarn          | pnpm for monorepos                                |
| Runtime         | **Node 22 LTS**                       | Bun, Deno               | Node for production; Bun is excellent for scripts |

---

## Core Concepts

### 1. ESLint 9 — Flat Config

**Flat config (`eslint.config.js`) is the standard.** ESLint 10 drops `.eslintrc` support
entirely, so migrate if you haven't. It's a plain JS array — no cascading config resolution, no
`extends` string magic, real imports.

> **Note for this repository:** it currently uses `.eslintrc.json`. Migration to flat config is a
> ~30-minute job (`npx @eslint/migrate-config .eslintrc.json`) and is required before ESLint 10.

```js
// eslint.config.js
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y";
import importPlugin from "eslint-plugin-import";
import next from "@next/eslint-plugin-next";

export default tseslint.config(
  { ignores: [".next/**", "dist/**", "coverage/**", "node_modules/**"] },

  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked, // ← type-aware rules; worth the build cost
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },

  reactHooks.configs["recommended-latest"], // includes React Compiler rules
  jsxA11y.flatConfigs.recommended,

  {
    plugins: { react, "@next/next": next, import: importPlugin },
    rules: {
      // ── Correctness: these catch real bugs ──────────────────────────────
      "@typescript-eslint/no-floating-promises": "error", // unhandled rejections
      "@typescript-eslint/no-misused-promises": "error", // async fn where void expected
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/no-unnecessary-condition": "warn", // finds dead branches
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "no-console": ["warn", { allow: ["warn", "error"] }],

      // ── Style-adjacent but meaningful ───────────────────────────────────
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],

      // ── Architecture enforcement ────────────────────────────────────────
      "import/no-cycle": ["error", { maxDepth: 5 }],
      "import/no-restricted-paths": [
        "error",
        {
          zones: [
            {
              target: "./src/features/*/!(index.ts)",
              from: "./src/features",
              message: "Import features through index.ts, not internals.",
            },
            {
              target: "./src/components/ui",
              from: "./src/features",
              message: "UI primitives must not depend on features.",
            },
          ],
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "lodash", message: "Use lodash-es with named imports." },
            { name: "moment", message: "Use date-fns or Intl." },
          ],
        },
      ],

      // ── React ───────────────────────────────────────────────────────────
      "react/jsx-key": "error",
      "react/no-unstable-nested-components": "error", // the remount bug from ch. 03
      "react/jsx-no-target-blank": "error",
    },
  },

  // Relax rules in tests
  {
    files: ["**/*.test.{ts,tsx}", "test/**"],
    rules: { "@typescript-eslint/no-explicit-any": "off", "no-console": "off" },
  },

  // Prettier must be LAST — it disables all formatting rules
  eslintConfigPrettier
);
```

**The rules that earn their keep** (as opposed to rules that just generate noise):

| Rule                            | Catches                                                 |
| ------------------------------- | ------------------------------------------------------- |
| `no-floating-promises`          | Silently swallowed async errors                         |
| `no-misused-promises`           | `onClick={async () => ...}` where the rejection is lost |
| `exhaustive-deps`               | Stale closures — never disable this                     |
| `no-unstable-nested-components` | The remount/state-loss bug                              |
| `switch-exhaustiveness-check`   | Unhandled union variants                                |
| `import/no-cycle`               | Circular deps → `undefined` at module init              |
| `jsx-a11y/*`                    | A real slice of accessibility bugs, for free            |
| `no-restricted-imports`         | Bundle bloat (`moment`, whole `lodash`)                 |
| `import/no-restricted-paths`    | Architecture erosion                                    |

**Type-aware linting** (`recommendedTypeChecked`) is slower but catches a genuinely different
class of bug — the floating-promise and misused-promise rules alone justify it. Use
`projectService: true` (TS-ESLint v8+) rather than listing `project` paths; it's faster and
handles monorepos properly.

**Run with `--max-warnings=0` in CI.** A warning nobody fixes is noise that hides real signal.

---

### 2. Prettier vs Biome

**Prettier** ✅ — the incumbent. Universal ecosystem support, every editor, every plugin.

```js
// prettier.config.js
export default {
  semi: true,
  singleQuote: true,
  trailingComma: "all",
  printWidth: 100,
  plugins: [
    "prettier-plugin-tailwindcss", // ← sorts Tailwind classes. Removes a whole PR comment genre
  ],
};
```

**Biome** ✅ — Rust-based, formats _and_ lints, roughly 20–35× faster than Prettier, ~97%
Prettier-compatible output, and zero-config.

**The decision:**

|                                               | Prettier + ESLint        | Biome               |
| --------------------------------------------- | ------------------------ | ------------------- |
| Speed                                         | Fine for most repos      | Dramatically faster |
| Plugin ecosystem                              | Enormous                 | Growing but limited |
| Tailwind class sorting                        | ✅ Official plugin       | ⚠️ Limited          |
| Type-aware lint rules                         | ✅ via typescript-eslint | ❌ Not yet          |
| Config complexity                             | Two tools                | One tool            |
| Framework-specific rules (Next.js, Storybook) | ✅                       | ⚠️ Partial          |

**Recommendation:** **Prettier + ESLint** for React/Next.js apps in 2026 — you need
`prettier-plugin-tailwindcss`, `eslint-plugin-jsx-a11y`, `@next/eslint-plugin-next`, and
type-aware rules, and Biome doesn't cover all of them yet. **Biome** is compelling for large
monorepos where lint/format time is a real bottleneck, or for projects without heavy plugin needs.

**oxlint** 🧪 is worth watching — extremely fast, designed to run _alongside_ ESLint as a
fast-feedback pass. Some teams run oxlint on save and ESLint in CI.

**Do not run both formatters.** Pick one. And always include `eslint-config-prettier` last so
ESLint doesn't fight the formatter.

---

### 3. Git Hooks — Husky + lint-staged

**The principle: hooks must be fast.** Anything over ~5 seconds and developers start using
`--no-verify`, which defeats the entire mechanism.

```bash
# .husky/pre-commit
npx lint-staged

# .husky/commit-msg
npx --no -- commitlint --edit "$1"
```

```jsonc
// package.json
{
  "lint-staged": {
    "*.{ts,tsx}": ["eslint --fix --max-warnings=0", "prettier --write"],
    "*.{js,jsx,json,md,css,yml,yaml}": ["prettier --write"],
  },
}
```

**What belongs where:**

| Check                 | Pre-commit      | CI             |
| --------------------- | --------------- | -------------- |
| Format staged files   | ✅              | ✅ (verify)    |
| Lint staged files     | ✅              | ✅ (all files) |
| Commit message format | ✅ (commit-msg) | —              |
| Type check            | ❌ too slow     | ✅             |
| Unit tests            | ❌ too slow     | ✅             |
| E2E                   | ❌              | ✅             |
| Build                 | ❌              | ✅             |

**Alternative:** `simple-git-hooks` is a lighter-weight Husky replacement if you want fewer
dependencies. Native `core.hooksPath` works too.

---

### 4. Editor Setup

**Commit shared editor config; gitignore personal preferences.**

```jsonc
// .vscode/settings.json — COMMIT this
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit",
    "source.organizeImports": "never", // let ESLint handle import order, not two tools
  },
  "typescript.tsdk": "node_modules/typescript/lib", // ← use the WORKSPACE TS version
  "typescript.enablePromptUseWorkspaceTsdk": true,
  "typescript.preferences.importModuleSpecifier": "non-relative",
  "typescript.tsserver.maxTsServerMemory": 8192,
  "files.exclude": { "**/.next": true, "**/node_modules": true },
  "search.exclude": { "**/package-lock.json": true, "**/.next": true },
  "tailwindCSS.experimental.classRegex": [
    ["cva\\(([^)]*)\\)", "[\"'`]([^\"'`]*).*?[\"'`]"], // IntelliSense inside cva()
    ["cn\\(([^)]*)\\)", "[\"'`]([^\"'`]*).*?[\"'`]"],
  ],
}
```

**`typescript.tsdk` pointing at the workspace version matters** — otherwise every developer's
editor uses whatever TypeScript version VS Code bundles, and you get errors that don't reproduce
in CI (or vice versa).

```jsonc
// .vscode/extensions.json — recommend, don't mandate
{
  "recommendations": [
    "dbaeumer.vscode-eslint",
    "esbenp.prettier-vscode",
    "bradlc.vscode-tailwindcss",
    "usernamehw.errorlens", // inline errors — genuinely changes the feedback loop
    "yoavbls.pretty-ts-errors", // makes TS errors readable
    "ms-playwright.playwright",
  ],
}
```

**`.editorconfig`** ✅ — the editor-agnostic baseline that works in JetBrains, Vim, and everything
else:

```ini
root = true
[*]
charset = utf-8
end_of_line = lf
insert_final_newline = true
trim_trailing_whitespace = true
indent_style = space
indent_size = 2
[*.md]
trim_trailing_whitespace = false
```

---

### 5. Project Bootstrap & Onboarding

**The target: `git clone` → running app in under 5 minutes, with one command.**

```jsonc
// package.json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "typecheck": "tsc --noEmit",
    "lint": "eslint . --max-warnings=0",
    "lint:fix": "eslint . --fix",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "validate": "npm-run-all --parallel typecheck lint format:check test",
    "setup": "npm ci && cp -n .env.example .env.local || true && npm run db:migrate",
    "prepare": "husky",
  },
}
```

**`npm run validate` running everything in parallel** is the single most useful script — one
command that answers "will CI pass?"

**Engine pinning** — prevents "works on my Node version":

```jsonc
{
  "engines": { "node": ">=22.0.0", "npm": ">=10.0.0" },
  "packageManager": "pnpm@9.12.0", // Corepack enforces this
}
```

Also commit a `.nvmrc` / `.node-version` so `nvm use` / `fnm` picks the right version
automatically.

**`.env.example`** ✅ — commit it with every variable and a comment explaining what it's for and
where to get it. New developers should never have to ask which env vars exist.

```bash
# .env.example
# App
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Database — get a local one with `docker compose up db`
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/app

# Auth — generate with: openssl rand -base64 32
AUTH_SECRET=

# Stripe — use test keys from https://dashboard.stripe.com/test/apikeys
STRIPE_SECRET_KEY=sk_test_...
```

**Dev containers / Docker Compose** 🟡 for services (Postgres, Redis, MinIO). Full dev containers
for the app itself are heavier than most teams need; Compose for dependencies plus native Node is
the pragmatic middle ground.

---

### 6. Templates & Code Generation

**Consistency beats creativity for boilerplate.** Generators mean every feature has the same
shape, which makes the codebase navigable.

```bash
npx plop feature    # or hygen, or nx generate
```

```js
// plopfile.js
export default function (plop) {
  plop.setGenerator("feature", {
    prompts: [{ type: "input", name: "name", message: "Feature name (kebab-case):" }],
    actions: [
      "components/{{pascalCase name}}.tsx",
      "components/{{pascalCase name}}.test.tsx",
      "components/{{pascalCase name}}.stories.tsx",
      "api/queries.ts",
      "lib/index.ts",
      "schemas.ts",
      "types.ts",
      "index.ts",
    ].map((path) => ({
      type: "add",
      path: `src/features/{{kebabCase name}}/${path}`,
      templateFile: `templates/feature/${path.replace(/\{\{.*?\}\}/g, "component")}.hbs`,
    })),
  });
}
```

**What's worth generating:** feature scaffolds, components with their test + story, API route
handlers, and ADR files. **What isn't:** anything you'd write once, or anything where the
generated code needs heavy editing (that's a sign the abstraction is wrong).

**A repository template** (GitHub template repo, or `create-*` CLI) pays for itself if your org
starts more than 2–3 projects a year.

---

### 7. Documentation

**Docs that stay current are docs that live next to the code.**

| Doc                          | Location         | Purpose                                                  |
| ---------------------------- | ---------------- | -------------------------------------------------------- |
| `README.md`                  | Root             | What is this, how do I run it, where do I go next        |
| `CONTRIBUTING.md`            | Root             | Workflow, conventions, how to get a PR merged            |
| `docs/adr/`                  | Repo             | Why decisions were made (see [11](./11-architecture.md)) |
| `CLAUDE.md` / `.cursorrules` | Root             | Context for AI coding agents                             |
| Storybook                    | Colocated        | Component behavior, states, and a11y notes               |
| JSDoc/TSDoc                  | In code          | Non-obvious function contracts                           |
| Runbooks                     | `docs/runbooks/` | On-call: what to do when X breaks                        |

**A README that actually helps:**

````markdown
# Project Name

One sentence: what this is and who it's for.

## Quick start

```bash
npm run setup     # installs, copies env, migrates
npm run dev       # http://localhost:3000
```
````

## Architecture

Two paragraphs + a link to `docs/`. Where does code go and why.

## Common tasks

- Add a feature: `npx plop feature`
- Run one test: `npm test -- path/to/test`
- Reset the DB: `npm run db:reset`

## Troubleshooting

The three things that most often go wrong, with fixes.

````

**Comments:** explain *why*, not *what*. The code shows what.

```ts
// ❌ Restates the code
// Loop through users
users.forEach(...)

// ✅ Explains a non-obvious decision
// Stripe's API rate-limits at 100 req/s. Batch to stay well under it — we've
// seen 429s at ~80 during month-end billing runs.
const BATCH_SIZE = 50;
````

**`CLAUDE.md` / AI agent context** ✅ — increasingly worth maintaining. A short file describing
your conventions, architecture, and the commands to run makes AI-assisted changes match your
codebase instead of generic patterns.

---

### 8. Automation Worth Building

| Automation                          | Effort                  | Payoff                                  |
| ----------------------------------- | ----------------------- | --------------------------------------- |
| Format + lint on save               | 5 min                   | Eliminates a whole genre of PR comment  |
| Pre-commit hooks                    | 15 min                  | Broken code never reaches CI            |
| Dependabot/Renovate with grouping   | 20 min                  | Dependencies stay current without noise |
| PR preview deploys                  | Varies (free on Vercel) | Design/PM review before merge           |
| Bundle size check in CI             | 20 min                  | Prevents silent bloat                   |
| Lighthouse CI                       | 1 hour                  | Prevents performance regression         |
| Codegen from OpenAPI/DB schema      | 2 hours                 | Eliminates type drift permanently       |
| Feature scaffolding generator       | 2 hours                 | Consistent structure, faster starts     |
| Changelog from Conventional Commits | 30 min                  | Release notes write themselves          |
| Auto-labeling PRs by path           | 15 min                  | Routing and metrics                     |

**The rule: automate anything you've explained twice.** If you've told two different people the
same convention, it should be a lint rule, a generator, or a template.

---

## Best Practices

- ✅ ESLint 9 flat config with type-aware rules; `--max-warnings=0` in CI.
- ✅ One formatter, configured once, run on save and verified in CI.
- ✅ `eslint-config-prettier` last so the two don't fight.
- ✅ Fast pre-commit hooks (staged files only, < 5s).
- ✅ Commit `.vscode/settings.json`, `.vscode/extensions.json`, `.editorconfig`.
- ✅ Workspace TypeScript version pinned in editor settings.
- ✅ `engines` + `packageManager` + `.nvmrc`.
- ✅ `.env.example` with comments for every variable.
- ✅ One-command setup and a `validate` script.
- ✅ Generators for repeated structure.
- ✅ ADRs for decisions; runbooks for operations.
- ✅ Automate anything explained twice.

---

## Anti-patterns

| Anti-pattern                              | Why                                      | Instead                            |
| ----------------------------------------- | ---------------------------------------- | ---------------------------------- |
| ⛔ Formatting arguments in code review    | Wastes everyone's time, creates friction | Automated formatter                |
| ⛔ Slow pre-commit hooks                  | Developers use `--no-verify`             | Staged files only                  |
| ⛔ Committing personal editor settings    | Fights teammates' setups                 | Shared settings only               |
| ⛔ No `.env.example`                      | Every new developer has to ask           | Commit it, with comments           |
| ⚠️ Running Prettier and Biome both        | They fight                               | Pick one                           |
| ⚠️ Warnings that nobody fixes             | Hides real signal                        | `--max-warnings=0`                 |
| ⚠️ 50 disabled lint rules                 | The config is fighting your codebase     | Fix the code or delete the rule    |
| ⚠️ Editor TS version ≠ project TS version | Errors that don't reproduce              | `typescript.tsdk`                  |
| ⚠️ Documentation in a wiki nobody updates | Goes stale in weeks                      | Docs in the repo, next to the code |
| ⚠️ Multi-page manual setup instructions   | Onboarding takes days                    | `npm run setup`                    |
| ⚠️ Over-generating scaffolds              | Generated code that needs heavy editing  | Generate only stable structure     |

---

## Architecture

**A complete DX file layout:**

```
.
├── .vscode/
│   ├── settings.json          # committed
│   └── extensions.json
├── .husky/
│   ├── pre-commit
│   └── commit-msg
├── .github/
│   ├── workflows/
│   ├── dependabot.yml
│   ├── CODEOWNERS
│   └── PULL_REQUEST_TEMPLATE.md
├── docs/
│   ├── adr/
│   └── runbooks/
├── templates/                 # plop/hygen templates
├── .editorconfig
├── .env.example
├── .nvmrc
├── .gitignore
├── .prettierignore
├── eslint.config.js
├── prettier.config.js
├── commitlint.config.js
├── plopfile.js
├── CLAUDE.md                  # AI agent context
├── CONTRIBUTING.md
└── README.md
```

**Onboarding target:** a new engineer opens their first PR on day one. Measure it — if it takes a
week, the friction is in your setup, not in their ability.

**Tooling ownership:** someone owns the tooling. Without an owner, configs drift, rules get
disabled one by one to unblock a PR, and nobody upgrades anything. It doesn't need to be a
full-time role, but it needs to be a named responsibility.

---

## Performance

**Developer feedback loop targets:**

| Loop                       | Target             | Investigate |
| -------------------------- | ------------------ | ----------- |
| Editor: type error appears | < 500ms            | > 2s        |
| Save → HMR update visible  | < 200ms            | > 1s        |
| Dev server cold start      | < 5s               | > 20s       |
| Lint (full)                | < 30s              | > 2 min     |
| Typecheck (full)           | < 30s (TS 7: < 5s) | > 2 min     |
| Unit tests                 | < 60s              | > 3 min     |
| Production build           | < 3 min            | > 10 min    |
| CI (PR feedback)           | < 10 min           | > 20 min    |

**Speeding up the slow ones:**

- **Editor lag:** `typescript.tsserver.maxTsServerMemory`, exclude build dirs from `include`,
  kill barrel files, simplify recursive types. See [02](./02-typescript.md).
- **Dev server:** Turbopack (default in Next 16) + `turbopackFileSystemCacheForDev`.
- **Lint:** `--cache`, `--cache-location .eslintcache`, and consider oxlint for the fast pass.
- **Typecheck:** `incremental: true`, project references, and TS 7 / `tsgo`.
- **Tests:** Vitest parallelism, `--changed` locally.
- **CI:** see [13 — Git & CI/CD](./13-git-and-ci.md).

---

## Security

- ✅ `.env*` gitignored (except `.env.example`); secret scanning in a pre-commit hook (`gitleaks`).
- ✅ Dependency scanning: `npm audit` in CI, Dependabot/Renovate, and behavioral scanning
  (Socket.dev) which catches malicious _behavior_ that CVE scanners miss.
- ✅ **`npm config set ignore-scripts true`** and explicitly allow the few packages that genuinely
  need post-install scripts. Post-install scripts are a primary malware vector.
- ✅ Lockfile committed; `npm ci` everywhere.
- ⚠️ **Editor extensions execute arbitrary code with your file-system access.** Vet what you
  recommend in `extensions.json`.
- ⚠️ **AI coding assistants send your code to a third party.** Know your organization's policy,
  and configure ignore files (`.aiexclude`, `.cursorignore`) for sensitive paths.
- ⚠️ Never put real credentials in `.env.example`, in README snippets, or in test fixtures.

---

## Examples

**A pragmatic `validate` script setup:**

```jsonc
{
  "scripts": {
    "validate": "npm-run-all --parallel typecheck lint format:check test",
    "typecheck": "tsc --noEmit",
    "lint": "eslint . --max-warnings=0 --cache",
    "format:check": "prettier --check . --cache",
    "test": "vitest run",
  },
}
```

Note `--cache` on both ESLint and Prettier — on a repeat run over an unchanged tree this is the
difference between 25 seconds and 2.

**A `CLAUDE.md` for AI agent context:**

```markdown
# Project context

## Stack

Next.js 16 (App Router), React 19.2, TypeScript, Tailwind v4, shadcn/ui, TanStack Query, Zod.

## Conventions

- Feature-first: business code lives in `src/features/<name>/`, exported via `index.ts`.
- `app/` contains routing only — pages compose feature components.
- Server Components by default. `"use client"` only at interactive leaves.
- Authorization lives in `lib/dal.ts`. Never authorize in `proxy.ts` alone.
- Validate all external input with Zod; infer types from schemas.
- Tests colocated as `*.test.tsx`. Query by role, use `userEvent`.

## Commands

- `npm run dev` — dev server
- `npm run validate` — typecheck + lint + format + test (run before proposing a PR)
- `npm run test -- <path>` — single test file

## Don't

- Don't use `useEffect` for data fetching.
- Don't add barrel files inside `src/`.
- Don't use `any`; use `unknown` and narrow.
- Don't disable `exhaustive-deps`.
```

**Migrating this repo's ESLint config:**

```bash
npx @eslint/migrate-config .eslintrc.json   # generates eslint.config.mjs
rm .eslintrc.json
npx eslint . --max-warnings=0                # fix what surfaces
```

---

## Production Example

**Vercel's `create-next-app`** is the reference for a well-tuned default project: App Router,
TypeScript-first config, Tailwind, and ESLint, with nothing extra. The Next.js 16 redesign
deliberately _removed_ options — a good instinct, since most scaffolding options are decisions
you're making before you have information.

**The T3 Stack (`create-t3-app`)** popularized the type-safety-end-to-end setup: Next.js +
TypeScript + tRPC + Prisma + Tailwind + NextAuth, with `@t3-oss/env-nextjs` for validated
environment variables. Its env-validation approach in particular has been widely adopted
independently of the rest of the stack.

**Biome** deserves credit for demonstrating how much of the Prettier/ESLint experience was
accidental complexity rather than essential — a single fast binary covering both concerns changed
expectations even for teams that didn't adopt it.

**Nx generators** are the most developed example of scaffolding-as-architecture: generated code
carries the conventions, and `nx migrate` upgrades your configs automatically when the tooling
changes. Even on Turborepo, the concept is worth stealing.

**Storybook** (not installed here) remains the standard for component documentation. The pattern
that makes it stick: a story is documentation, a visual regression baseline, and an interaction
test simultaneously — so it isn't a separate artifact that goes stale.

---

## Interview Notes

**Q: How do you set up a new frontend project?**
TypeScript strict, ESLint 9 flat config with type-aware rules, one formatter, fast pre-commit
hooks, shared editor settings, `.env.example`, one-command setup, and a `validate` script. Then
CI that fails fast. The point is removing decisions, not maximizing tooling.

**Q: Prettier or Biome?**
Prettier + ESLint for React/Next in 2026 — you need `prettier-plugin-tailwindcss`, `jsx-a11y`,
Next rules, and type-aware linting. Biome if lint/format speed is a real bottleneck and your
plugin needs are simple. Never both.

**Q: What lint rules would you consider essential?**
`exhaustive-deps` (never disable), `no-floating-promises`, `no-misused-promises`,
`no-unstable-nested-components`, `import/no-cycle`, `jsx-a11y/*`, and `no-restricted-imports` for
bundle-hostile packages. Each catches a real bug class, not style.

**Q: Should pre-commit hooks run tests?**
No. Hooks must be under ~5 seconds or developers bypass them. Format and lint staged files only;
let CI run typecheck, tests, and build.

**Q: How do you make onboarding fast?**
`npm run setup` doing everything, `.env.example` with comments, committed editor settings, a
README with the three most common failure modes, and a `validate` script so a new person can
check their own work. Measure days-to-first-PR.

**Q: How do you keep a large codebase consistent?**
Mechanical enforcement over documentation: formatter, lint rules encoding architecture
constraints, generators for repeated structure, and CODEOWNERS on sensitive paths. Anything you've
explained twice becomes automation.

---

## Checklist

**Linting & formatting**

- [ ] ESLint 9 flat config (migrated off `.eslintrc`)
- [ ] Type-aware rules enabled
- [ ] `eslint-config-prettier` last
- [ ] One formatter, run on save and checked in CI
- [ ] `--max-warnings=0` in CI
- [ ] `--cache` on lint and format

**Hooks**

- [ ] Pre-commit under 5 seconds
- [ ] lint-staged on staged files only
- [ ] commitlint on commit-msg

**Editor**

- [ ] `.vscode/settings.json` and `extensions.json` committed
- [ ] `.editorconfig` present
- [ ] Workspace TypeScript version pinned
- [ ] Tailwind IntelliSense configured for `cva`/`cn`

**Project**

- [ ] `engines` + `packageManager` + `.nvmrc`
- [ ] `.env.example` with comments
- [ ] One-command setup
- [ ] `validate` script running everything in parallel
- [ ] README with quick start and troubleshooting

**Automation**

- [ ] Dependabot/Renovate with grouping
- [ ] Bundle size check in CI
- [ ] PR preview deployments
- [ ] Generators for repeated structure
- [ ] `CLAUDE.md` for AI agent context

**Security**

- [ ] Secret scanning pre-commit and in CI
- [ ] `ignore-scripts` with an explicit allowlist
- [ ] Lockfile committed; `npm ci` everywhere
- [ ] Recommended extensions vetted

---

## References

**Tools**

- [ESLint — Flat config](https://eslint.org/docs/latest/use/configure/configuration-files) · [Migration guide](https://eslint.org/docs/latest/use/configure/migration-guide)
- [typescript-eslint](https://typescript-eslint.io/) · [Type-aware linting](https://typescript-eslint.io/getting-started/typed-linting/)
- [Prettier](https://prettier.io/) · [prettier-plugin-tailwindcss](https://github.com/tailwindlabs/prettier-plugin-tailwindcss)
- [Biome](https://biomejs.dev/) · [oxlint](https://oxc.rs/docs/guide/usage/linter.html)
- [Husky](https://typicode.github.io/husky/) · [lint-staged](https://github.com/lint-staged/lint-staged) · [commitlint](https://commitlint.js.org/)
- [Plop](https://plopjs.com/) · [Hygen](https://www.hygen.io/)
- [EditorConfig](https://editorconfig.org/)

**Plugins**

- [eslint-plugin-react-hooks](https://www.npmjs.com/package/eslint-plugin-react-hooks) — includes React Compiler rules
- [eslint-plugin-jsx-a11y](https://github.com/jsx-eslint/eslint-plugin-jsx-a11y)
- [eslint-plugin-import](https://github.com/import-js/eslint-plugin-import) · [eslint-plugin-boundaries](https://github.com/javierbrea/eslint-plugin-boundaries)

**Templates**

- [create-next-app](https://nextjs.org/docs/app/api-reference/cli/create-next-app)
- [create-t3-app](https://create.t3.gg/) · [`@t3-oss/env-nextjs`](https://env.t3.gg/)
- [Bulletproof React](https://github.com/alan2207/bulletproof-react)
