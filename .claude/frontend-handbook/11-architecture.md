# 11 — Architecture

> Folder structures, boundaries, monorepos, and the API layer — how to keep a codebase coherent
> after the fifth engineer joins.

**Status:** Verified July 2026.

---

## Overview

**The failure mode architecture prevents:** every codebase starts clean and degrades. The
degradation is always the same shape — everything imports everything, a change to one feature
breaks three others, nobody can delete anything because they can't tell what depends on it, and
onboarding takes a month.

**The single principle that prevents this: explicit boundaries with enforced dependency
direction.** Not conventions in a wiki — rules the build fails on.

**Three things that matter more than the specific folder structure you pick:**

1. **Can you delete a feature by deleting its folder?** If not, your boundaries are fake.
2. **Can a new engineer find where a feature lives in under a minute?** If not, your structure
   is organized for the wrong reader.
3. **Do dependencies flow in one direction?** Cycles are where maintainability goes to die.

---

## Core Concepts

### 1. Feature-First vs Type-First

**Type-first** (organizing by what a file _is_) is what most tutorials show and what most
codebases start with:

```
src/
  components/     # 200 files
  hooks/          # 80 files
  utils/          # 60 files
  services/       # 40 files
  types/          # 30 files
```

**Why it fails at scale:** working on one feature means touching five directories. Nothing is
colocated. You can't tell what's used by what. Deleting a feature means grepping the entire
codebase. The structure tells you _nothing_ about what the application does.

**Feature-first** (organizing by what a file is _about_) ✅:

```
src/
  features/
    checkout/
      components/
      hooks/
      api/
      lib/
      types.ts
      index.ts        ← the ONLY public surface
    billing/
    auth/
  components/ui/      ← genuinely shared primitives
  lib/                ← genuinely shared utilities
  hooks/              ← genuinely shared hooks
  app/                ← routing only
```

**Why it works:** high cohesion (related code together), low coupling (features don't reach into
each other), deletable (`rm -rf features/checkout` and fix the imports), and the directory listing
documents what the product does.

**The pragmatic reality:** you need both. Feature-first for domain code, type-first _within_ a
feature and for genuinely shared infrastructure. The mistake is applying type-first at the top
level.

**When type-first is fine:** small apps (<20 components), prototypes, and libraries where the
"features" concept doesn't apply.

---

### 2. The Public API Rule

**The rule that makes feature-first actually work:** a feature exposes exactly one entry point.
Everything else is private.

```ts
// features/checkout/index.ts — the public contract
export { CheckoutForm } from "./components/checkout-form";
export { useCheckout } from "./hooks/use-checkout";
export type { CheckoutState } from "./types";
// Everything not exported here is internal and may change freely
```

```ts
// ✅ Allowed
import { CheckoutForm } from "@/features/checkout";

// ⛔ Forbidden — reaching into internals
import { validateCard } from "@/features/checkout/lib/validate-card";
```

**Enforce it, don't document it.** A rule that isn't enforced is a rule that will be broken
within a month:

```js
// eslint.config.js
import boundaries from "eslint-plugin-boundaries";

export default [
  {
    plugins: { boundaries },
    settings: {
      "boundaries/elements": [
        { type: "app", pattern: "app/*" },
        { type: "feature", pattern: "features/*", capture: ["name"] },
        { type: "ui", pattern: "components/ui/*" },
        { type: "shared", pattern: "lib/*" },
      ],
    },
    rules: {
      "boundaries/element-types": [
        "error",
        {
          default: "disallow",
          rules: [
            { from: "app", allow: ["feature", "ui", "shared"] },
            { from: "feature", allow: ["ui", "shared", ["feature", { name: "${from.name}" }]] },
            { from: "ui", allow: ["ui", "shared"] }, // ui NEVER imports features
            { from: "shared", allow: ["shared"] }, // shared imports nothing above it
          ],
        },
      ],
      "import/no-cycle": ["error", { maxDepth: 5 }],
    },
  },
];
```

Simpler alternative if you don't want another plugin:

```js
'import/no-restricted-paths': ['error', {
  zones: [
    { target: './src/features/*/!(index.ts)', from: './src/features',
      message: 'Import features through their index.ts, not internals.' },
    { target: './src/components/ui', from: './src/features',
      message: 'UI primitives must not depend on features.' },
  ],
}],
```

---

### 3. Layered Architecture

```
┌──────────────────────────────────────────────────┐
│ PRESENTATION   React components, routes           │  knows: everything below
│                No business logic. No fetch calls. │
├──────────────────────────────────────────────────┤
│ APPLICATION    Hooks, actions, orchestration      │  knows: domain + infrastructure
│                Coordinates; contains no rules.    │
├──────────────────────────────────────────────────┤
│ DOMAIN         Pure functions, types, rules       │  knows: NOTHING. Zero imports.
│                calculateTotal, canUserEdit        │  ← the valuable, testable part
├──────────────────────────────────────────────────┤
│ INFRASTRUCTURE API clients, storage, SDKs         │  knows: domain (for types)
└──────────────────────────────────────────────────┘
                 Dependencies point DOWN only
```

**The single most useful check:** _does the domain layer import anything?_ If `calculateTotal`
imports `fetch`, `localStorage`, React, or your API client, the layering has leaked. A pure
domain layer is trivially unit-testable, framework-independent, and survives a rewrite of
everything above it.

```ts
// features/checkout/lib/pricing.ts — DOMAIN. Zero imports. Pure. Testable in 1ms.
export function calculateTotal(items: LineItem[], discount: Discount | null): Money {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const discounted = discount ? applyDiscount(subtotal, discount) : subtotal;
  return { amount: discounted + calculateTax(discounted), currency: 'USD' };
}

// features/checkout/api/checkout.ts — INFRASTRUCTURE
import 'server-only';
export async function submitOrder(order: Order): Promise<OrderResult> { /* fetch */ }

// features/checkout/hooks/use-checkout.ts — APPLICATION
export function useCheckout() {
  const total = calculateTotal(items, discount);        // domain
  const mutation = useMutation({ mutationFn: submitOrder }); // infrastructure
  return { total, submit: mutation.mutate, isSubmitting: mutation.isPending };
}

// features/checkout/components/checkout-form.tsx — PRESENTATION
export function CheckoutForm() {
  const { total, submit, isSubmitting } = useCheckout();  // just renders
  return <form onSubmit={...}>…</form>;
}
```

**Clean Architecture / Hexagonal** ⚠️ — the full ceremony (ports, adapters, use-case classes,
entity mappers) is usually **over-engineering for frontend**. Frontends are thin; the business
logic lives on the server. Take the useful part — a pure domain layer with dependencies pointing
inward — and skip the interface-per-repository boilerplate.

**When the full pattern is justified:** genuinely complex client-side domain logic (a spreadsheet
engine, a CAD tool, an offline-first app with conflict resolution), or when you know you'll swap
the backend.

---

### 4. Domain-Driven Frontend

Take these concepts from DDD; leave the rest:

**Ubiquitous language** ✅ — the highest-value idea. Use the same vocabulary in code, UI, docs,
and conversation. If the business says "subscription," don't call it `plan` in the code. The cost
of translation between domain language and code language is paid on every single conversation
forever.

**Bounded contexts** ✅ — the same word means different things in different parts of the system.
`User` in `auth` (credentials, sessions, MFA) is not `User` in `billing` (payment methods, tax
ID) is not `User` in `social` (avatar, bio, followers). Don't force one shared `User` type — that
God-type accumulates every field any context ever needed.

```ts
features/auth/types.ts     → type AuthUser  = { id, email, mfaEnabled, lastLoginAt }
features/billing/types.ts  → type Customer  = { id, paymentMethods, taxId, currency }
features/social/types.ts   → type Profile   = { id, displayName, avatarUrl, bio }
```

**Anti-corruption layer** ✅ — map external API shapes to your domain shapes at the boundary. Your
domain shouldn't be shaped by whatever the backend happens to return this quarter:

```ts
// api/mappers.ts — the ACL. When the API changes, only this file changes.
export const toDomainUser = (dto: ApiUserDto): User => ({
  id: dto.user_id,
  name: `${dto.first_name} ${dto.last_name}`.trim(),
  createdAt: new Date(dto.created_at),
  isActive: dto.status === "ACTIVE", // stringly-typed API → boolean domain
});
```

This is a small amount of code that saves you from a `snake_case` API leaking into 200 components.

**Skip:** aggregate roots, repositories-with-interfaces, domain events, and CQRS unless you have a
genuinely complex client-side domain. In a typical product frontend they add indirection without
adding safety.

---

### 5. The API Layer

**Never call `fetch` from a component.** Not because it doesn't work, but because it scatters
error handling, auth headers, retry logic, and base URLs across your codebase.

```
Component
  ↓ (calls a hook)
Hook (useQuery/useMutation)
  ↓ (calls a typed function)
API function (validates the response)
  ↓ (uses a shared client)
HTTP client (auth, retry, timeout, error mapping)
```

```ts
// lib/api-client.ts — one place for cross-cutting concerns
class ApiClient {
  async request<T>(path: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      credentials: "include",
      headers: { "Content-Type": "application/json", ...init?.headers },
      signal: AbortSignal.any([AbortSignal.timeout(15_000), init?.signal].filter(Boolean)),
    });
    if (!res.ok) throw await ApiError.fromResponse(res);
    return schema.parse(await res.json()); // ← validate; never trust the shape
  }
}

// features/users/api/users.ts — typed, validated, feature-owned
export const getUser = (id: string, opts?: RequestInit) =>
  api.request(`/users/${id}`, UserSchema, opts);

// features/users/api/queries.ts — cache policy lives with the query
export const userQueries = {
  detail: (id: string) =>
    queryOptions({
      queryKey: ["users", "detail", id] as const,
      queryFn: ({ signal }) => getUser(id, { signal }),
      staleTime: 5 * 60_000,
    }),
};
```

**The Repository pattern in frontend** 🟡 — a `UserRepository` interface with a `HttpUserRepository`
implementation is usually unnecessary indirection. You will not swap HTTP for GraphQL without
rewriting everything anyway, and TanStack Query already gives you the abstraction that matters.

**Where it does earn its place:** offline-first apps (swap remote/local), apps genuinely
supporting multiple backends, or when you need to fake the entire data layer for testing (though
MSW is usually a better answer — see [10 — Testing](./10-testing.md)).

**Type-safe API options, ranked:**

| Approach                 | Type safety          | Codegen | Best for                                             |
| ------------------------ | -------------------- | ------- | ---------------------------------------------------- |
| **tRPC** ✅              | End-to-end, inferred | None    | TS monorepo, own backend, web-only clients           |
| **Server Actions** ✅    | End-to-end, inferred | None    | Next.js, same-origin mutations                       |
| **OpenAPI + codegen** ✅ | Generated            | Yes     | Separate backend, multiple consumers, non-TS backend |
| **GraphQL + codegen** ✅ | Generated            | Yes     | Many clients with different data needs               |
| **Manual + Zod** ✅      | Runtime-validated    | None    | Small surface area, third-party APIs                 |

---

### 6. Monorepos

**When a monorepo is worth it:**

- Multiple apps sharing real code (web + admin + marketing, or web + mobile)
- A design system consumed by several apps
- You want atomic cross-package changes in one PR
- Coordinated releases

**When it is NOT worth it:**

- One app. Just... one app. A monorepo for a single Next.js app is pure overhead.
- Teams with completely independent release cycles and no shared code
- No appetite for the tooling investment (remote caching, task graphs, CI sharding)

**Turborepo vs Nx:**

|                              | Turborepo ✅                                    | Nx ✅                                                 |
| ---------------------------- | ----------------------------------------------- | ----------------------------------------------------- |
| Philosophy                   | Minimal task runner + cache                     | Full platform: generators, graph, plugins, migrations |
| Setup                        | ~30 minutes                                     | Half a day                                            |
| Learning curve               | Low                                             | Moderate                                              |
| Remote caching               | Vercel Remote Cache (or self-host)              | Nx Cloud (or self-host)                               |
| Code generation              | ❌                                              | ✅ Generators for consistent scaffolding              |
| Dependency graph enforcement | Via ESLint                                      | ✅ Built-in module boundary rules with tags           |
| Automated migrations         | ❌                                              | ✅ `nx migrate`                                       |
| Best for                     | JS/TS teams wanting speed with minimal ceremony | Large orgs, polyglot, wanting enforced structure      |

**Recommendation:** **Turborepo** for most teams — it does the one thing that matters (cache task
results, run them in dependency order) without imposing a framework. **Nx** when you have many
teams and need enforced conventions, generators, and automated upgrades.

**Structure:**

```
apps/
  web/              # Next.js
  admin/
  docs/
packages/
  ui/               # design system
  config-eslint/    # shared configs — versioned, not copy-pasted
  config-typescript/
  core/             # shared domain logic
  api-client/       # generated/shared API types
turbo.json
package.json        # workspaces
```

```jsonc
// turbo.json
{
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": [".next/**", "!.next/cache/**", "dist/**"] },
    "test": { "dependsOn": ["^build"], "outputs": ["coverage/**"] },
    "lint": { "dependsOn": ["^build"] },
    "typecheck": { "dependsOn": ["^build"] },
    "dev": { "cache": false, "persistent": true },
  },
}
```

**The rules that keep a monorepo healthy:**

- ✅ **TypeScript project references** — this is where you get the biggest build win.
- ✅ **Shared configs as packages**, not copy-pasted files that drift.
- ✅ **Remote caching in CI** — the whole point. Without it you've added complexity for nothing.
- ✅ **Only run affected tasks**: `turbo run test --filter=...[origin/main]`.
- ✅ **Enforce package boundaries** — `packages/ui` must not import from `apps/web`.
- ⚠️ **Watch out for circular package dependencies** — much harder to untangle than file cycles.
- ⚠️ **`node_modules` hoisting** can silently make an undeclared dependency work locally and fail
  in CI. Use pnpm's strict linking to catch this.

**Package manager:** **pnpm** ✅ is the default choice for monorepos — content-addressed store
(much less disk), strict by default (catches phantom dependencies), and fast. npm workspaces work
fine for simple cases.

---

### 7. Component Architecture

**Component types and their rules:**

| Type                  | Owns state? | Fetches data?  | Knows domain? | Example                     |
| --------------------- | ----------- | -------------- | ------------- | --------------------------- |
| **UI primitive**      | Local only  | ❌             | ❌            | `Button`, `Input`, `Dialog` |
| **Pattern**           | Local only  | ❌             | ❌            | `DataTable`, `EmptyState`   |
| **Feature component** | ✅          | ✅ (via hooks) | ✅            | `CheckoutForm`              |
| **Page/Route**        | ❌          | ✅ (server)    | ✅            | `app/checkout/page.tsx`     |

**A route file should be thin.** If your `page.tsx` is 300 lines, the logic belongs in a feature.
Aim for ~20 lines that compose feature components — this is what makes a framework migration
survivable.

**When to split a component:**

- It does data fetching + business logic + presentation (three jobs).
- You need to scroll to understand it.
- 5+ `useState` calls (probably wants `useReducer` or a state machine).
- More than ~7 props (probably wants composition).
- A section could be reused or tested independently.

**When NOT to split:** because it "feels long." A 200-line component that does one cohesive thing
is fine. Splitting it into six 30-line components that only make sense together is worse — you've
traded one file you can read for six files you have to jump between.

---

## Best Practices

- ✅ Feature-first at the top level; type-first within a feature.
- ✅ One public entry point per feature (`index.ts`), enforced by lint.
- ✅ Dependencies flow one direction; cycles are build errors.
- ✅ A pure domain layer with zero imports.
- ✅ Anti-corruption layer mapping API DTOs → domain types.
- ✅ Routes are thin; logic lives in features.
- ✅ Bounded contexts — don't share a God `User` type.
- ✅ Ubiquitous language between code, UI, and the business.
- ✅ Colocate tests, stories, and styles with the code.
- ✅ Path aliases (`@/features/...`), not `../../../..`.
- ✅ Monorepo only when you have multiple consumers of shared code.
- ✅ Document architectural decisions in ADRs.

---

## Anti-patterns

| Anti-pattern                                  | Why                                                   | Instead                                       |
| --------------------------------------------- | ----------------------------------------------------- | --------------------------------------------- |
| ⛔ Circular dependencies                      | `undefined` at module init, untestable, unbundle-able | `import/no-cycle` as an error                 |
| ⛔ Features importing each other's internals  | Boundaries are fake; refactoring breaks everything    | Public `index.ts` + lint                      |
| ⛔ `utils.ts` as a dumping ground             | Becomes 2000 lines of unrelated functions             | Named modules by purpose                      |
| ⛔ God types shared across contexts           | Accumulates every field anyone ever needed            | Per-context types                             |
| ⛔ Business logic in components               | Untestable without React, unreusable                  | Pure domain functions                         |
| ⛔ `fetch` in components                      | Scattered error handling, auth, retry                 | API layer                                     |
| ⚠️ Barrel files inside the app                | Kills tree shaking, slows tooling, causes cycles      | Direct imports (see [01](./01-javascript.md)) |
| ⚠️ Type-first at the top level                | No cohesion, undeletable features                     | Feature-first                                 |
| ⚠️ Monorepo for one app                       | Complexity with no benefit                            | Single repo                                   |
| ⚠️ Full Clean Architecture in a thin frontend | Ceremony without safety                               | Pure domain layer + layered imports           |
| ⚠️ Deep relative imports (`../../../../lib`)  | Fragile, unreadable, break on move                    | Path aliases                                  |
| ⚠️ Premature abstraction                      | Wrong abstraction is costlier than duplication        | Wait for the third use                        |

**On premature abstraction** — Sandi Metz's line is worth memorizing: _"duplication is far
cheaper than the wrong abstraction."_ Two similar components that diverge later are easy to fix.
One over-generalized component with a `variant` prop controlling nine behaviors is not.

---

## Architecture

**A complete reference structure for a Next.js 16 product app:**

```
.
├── app/                          # ROUTING ONLY — thin, composes features
│   ├── (marketing)/
│   ├── (app)/
│   │   ├── layout.tsx
│   │   └── checkout/
│   │       ├── page.tsx          # ~20 lines
│   │       ├── loading.tsx
│   │       └── error.tsx
│   ├── api/webhooks/stripe/route.ts
│   ├── layout.tsx
│   ├── sitemap.ts
│   └── robots.ts
│
├── features/                     # THE APPLICATION
│   ├── checkout/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── api/                  # queries.ts, actions.ts
│   │   ├── lib/                  # PURE domain logic
│   │   ├── schemas.ts            # zod — types inferred from here
│   │   ├── types.ts
│   │   └── index.ts              # PUBLIC API
│   ├── billing/
│   └── auth/
│
├── components/
│   ├── ui/                       # shadcn/ui primitives — no app knowledge
│   └── patterns/                 # DataTable, EmptyState, PageHeader
│
├── lib/
│   ├── api-client.ts
│   ├── dal.ts                    # 'server-only' — the authorization boundary
│   ├── env.ts                    # validated environment
│   ├── db.ts                     # 'server-only'
│   └── utils.ts                  # cn() and genuinely generic helpers ONLY
│
├── hooks/                        # genuinely shared hooks
├── types/                        # global/ambient types, generated API types
├── test/                         # setup, MSW handlers, factories
├── e2e/
├── docs/adr/                     # architecture decision records
├── proxy.ts
└── .claude/frontend-handbook/    # ← you are here
```

**Architecture Decision Records (ADRs)** ✅ — a one-page markdown file per significant decision.
The value is not the decision; it's the _context and alternatives_, so that in 18 months someone
can tell whether the reasoning still holds.

```markdown
# ADR-004: Use TanStack Query for server state

**Status:** Accepted · **Date:** 2026-03-14 · **Deciders:** @alice, @bob

## Context

Client-side data fetching is scattered across useEffect calls with no caching or
deduplication. Three separate bugs traced to stale data in the last quarter.

## Decision

Adopt TanStack Query for all client-driven server state. Redux remains only for
the cart and editor session.

## Alternatives considered

- SWR — simpler, but weaker mutation and infinite-query story
- RTK Query — would keep one library, but we're reducing Redux usage overall
- Status quo — rejected; the bug rate is the reason for this ADR

## Consequences

- Caching, dedup, background refetch for free
- Devtools make cache state inspectable
  − One more library (~13KB gzipped)
  − Team needs to learn staleTime/gcTime semantics — scheduled a session
```

**Migration strategy for an existing codebase** — do not big-bang rewrite:

1. Add the new structure alongside the old (`features/` next to `components/`).
2. Add lint rules in **warn** mode so you can see the scale of the problem.
3. Move code opportunistically — when you touch a feature, move it.
4. Flip lint rules to **error** for the new directories only (`overrides` by path).
5. Track progress with a simple count of files remaining in the legacy directories.

---

## Performance

Architectural decisions with the largest performance consequences:

- **Barrel files** — the single most common architectural performance bug. They defeat tree
  shaking and slow every tool that walks the import graph.
- **Feature-based code splitting** — route-level splitting maps naturally onto a feature-first
  structure. Type-first structures split badly because every route imports from every directory.
- **Monorepo caching** — remote caching turns a 12-minute CI into a 90-second one for most PRs.
  Without it, a monorepo is slower than separate repos.
- **TypeScript project references** — the difference between a 6-minute and a 30-second
  typecheck in a large monorepo.
- **Circular dependencies** prevent bundlers from optimizing module order and can force larger
  chunks.

---

## Security

- ✅ **Put the authorization boundary in one place** (`lib/dal.ts`), with `import 'server-only'`.
  Scattered auth checks are unauditable — you can never be sure you got them all.
- ✅ **Separate server-only and client-safe modules structurally.** A `server-only` import turns
  a leak into a build error.
- ✅ **The anti-corruption layer is also a security layer** — mapping DTOs to domain types means
  you explicitly choose which fields exist, so internal fields can't leak by accident.
- ✅ **`CODEOWNERS` on security-sensitive directories** (`lib/dal.ts`, `proxy.ts`, `features/auth/`)
  so those changes always get a review from someone who understands them.
- ⚠️ **Monorepos increase blast radius** — a compromised shared package affects every app. Pin
  internal package versions and review shared-package PRs carefully.

---

## Examples

**A feature module, complete:**

```
features/checkout/
├── components/
│   ├── checkout-form.tsx
│   ├── checkout-form.test.tsx
│   ├── order-summary.tsx
│   └── payment-method-select.tsx
├── hooks/
│   └── use-checkout.ts
├── api/
│   ├── queries.ts              # TanStack Query options
│   └── actions.ts              # 'use server' mutations
├── lib/
│   ├── pricing.ts              # PURE — no imports
│   └── pricing.test.ts         # runs in 1ms
├── schemas.ts                  # zod; types inferred
├── types.ts
└── index.ts                    # public API
```

```ts
// features/checkout/index.ts
export { CheckoutForm } from "./components/checkout-form";
export { OrderSummary } from "./components/order-summary";
export { useCheckout } from "./hooks/use-checkout";
export { checkoutQueries } from "./api/queries";
export type { Cart, LineItem, CheckoutState } from "./types";
// pricing.ts, payment-method-select.tsx etc. are INTERNAL
```

```tsx
// app/(app)/checkout/page.tsx — thin route
import { CheckoutForm, OrderSummary } from "@/features/checkout";
import { requireSession } from "@/lib/dal";

export default async function CheckoutPage() {
  const { userId } = await requireSession();
  const cart = await getCart(userId);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <CheckoutForm cart={cart} />
      <OrderSummary cart={cart} />
    </div>
  );
}
```

**Path aliases:**

```jsonc
// tsconfig.json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"],
      "@/features/*": ["./src/features/*"],
      "@/ui/*": ["./src/components/ui/*"],
    },
  },
}
```

---

## Production Example

**Bulletproof React** (Alan Alickovic) is the most widely-referenced open-source articulation of
the feature-first React architecture — including the ESLint boundary enforcement, the public-API
rule, and the unidirectional dependency graph. It's the closest thing to a community standard.

**Cal.com** demonstrates feature-first at genuine scale in a monorepo: `packages/features/`
contains dozens of feature modules, `packages/ui` is the design system, and `apps/web` is
comparatively thin. Worth reading for how they handle cross-feature dependencies.

**Vercel's `turbo` examples** (`examples/with-tailwind`, `kitchen-sink`) are the reference for
Turborepo structure — particularly shared config packages and the task graph.

**Supabase** and **Payload CMS** are both large TypeScript monorepos with clear package boundaries
and are worth reading for how they structure shared code between a product, a dashboard, and
published libraries.

**Nx's module boundary rules** documentation is the best explanation of tag-based dependency
constraints, even if you use Turborepo — the concepts transfer directly to `eslint-plugin-boundaries`.

---

## Interview Notes

**Q: How would you structure a large React application?**
Feature-first at the top level with a public `index.ts` per feature, a thin routing layer, a
shared `ui/` primitives layer, and a pure domain layer. Then the important part: enforce the
dependency direction with lint, not documentation. Mention the deletability test.

**Q: Feature-first vs type-first — when does type-first break down?**
Around the point where one feature spans five directories and you can't tell what's used by what.
Type-first is fine for small apps and libraries; it fails on cohesion and deletability at scale.

**Q: How do you prevent circular dependencies?**
`import/no-cycle` as an error, unidirectional layering, public APIs per feature, and no barrel
files inside the app. Explain _why_ cycles hurt: `undefined` at module init, bundler
pessimization, untestable modules.

**Q: When is a monorepo the wrong choice?**
One app. Independent teams with no shared code. No appetite for the tooling investment — without
remote caching and affected-only task running, a monorepo is slower than separate repos.

**Q: Do you use the Repository pattern in frontend?**
Usually not — it's indirection without payoff when TanStack Query already abstracts the data
layer and you won't actually swap the backend. It earns its place in offline-first apps and
multi-backend scenarios.

**Q: How do you handle an API whose shape you don't control?**
Anti-corruption layer: map DTOs to domain types at the boundary, validate with Zod, and keep the
API's naming conventions out of your components. When the API changes, one file changes.

**Q: How do you introduce architecture into an existing messy codebase?**
Incrementally. New structure alongside old, lint rules in warn mode first, move code when you
touch it, then flip to error for new directories only. Big-bang rewrites fail.

---

## Checklist

**Structure**

- [ ] Feature-first at the top level
- [ ] Each feature has one public `index.ts`
- [ ] Routes are thin (compose, don't implement)
- [ ] `ui/` primitives have no feature dependencies
- [ ] Tests, stories, and styles colocated
- [ ] Path aliases; no `../../../..`

**Boundaries**

- [ ] `import/no-cycle` as an error
- [ ] Feature-internal imports blocked by lint
- [ ] Layer dependency direction enforced
- [ ] No barrel files inside the app
- [ ] `server-only` on server modules

**Domain**

- [ ] Domain layer has zero imports
- [ ] Business logic is unit-testable without React
- [ ] Bounded contexts have their own types
- [ ] Anti-corruption layer maps DTOs → domain

**Monorepo (if applicable)**

- [ ] Remote caching enabled
- [ ] Affected-only task running in CI
- [ ] TypeScript project references
- [ ] Shared configs as packages
- [ ] Package boundaries enforced
- [ ] pnpm (or strict linking) to catch phantom deps

**Process**

- [ ] ADRs for significant decisions
- [ ] `CODEOWNERS` on security-sensitive paths
- [ ] Architecture reviewed when adding a new top-level directory

---

## References

**Structure & Patterns**

- [Bulletproof React](https://github.com/alan2207/bulletproof-react) ← the reference implementation
- [Feature-Sliced Design](https://feature-sliced.design/) — a more formal, layered methodology
- [Martin Fowler — Bounded Context](https://martinfowler.com/bliki/BoundedContext.html)
- [Sandi Metz — The Wrong Abstraction](https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction)
- [Kent C. Dodds — AHA Programming](https://kentcdodds.com/blog/aha-programming)

**Monorepo**

- [Turborepo docs](https://turborepo.com/docs) · [Nx docs](https://nx.dev/)
- [Nx — Enforce Module Boundaries](https://nx.dev/features/enforce-module-boundaries)
- [pnpm workspaces](https://pnpm.io/workspaces)
- [TypeScript project references](https://www.typescriptlang.org/docs/handbook/project-references.html)

**Tooling**

- [eslint-plugin-boundaries](https://github.com/javierbrea/eslint-plugin-boundaries)
- [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) — visualize and validate the graph
- [madge](https://github.com/pahen/madge) — find circular dependencies

**ADRs**

- [Michael Nygard — Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
- [adr-tools](https://github.com/npryce/adr-tools)

**Production Repos**

- [cal.com](https://github.com/calcom/cal.com) · [supabase](https://github.com/supabase/supabase) · [payloadcms/payload](https://github.com/payloadcms/payload)
- [Turborepo examples](https://github.com/vercel/turborepo/tree/main/examples)
