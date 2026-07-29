# 15 — Production Patterns

> Patterns extracted from open-source codebases that real companies run in production — what they
> actually do, and what's worth stealing.

**Status:** Verified July 2026. All repositories listed are public and readable.

---

## Overview

**Why read production code:** documentation shows you the happy path. Production code shows you
the edge cases, the workarounds, the places where the elegant abstraction broke down and someone
wrote a comment explaining why.

**How to read a large codebase productively** — a method, not a browse:

1. Read `package.json` first. The dependency list tells you the architecture in 30 seconds.
2. Read the top-level directory structure. Where does business logic live?
3. Find one feature and trace it end-to-end: route → component → hook → API → validation.
4. Read the tests for that feature. They document the actual contract.
5. Read `CONTRIBUTING.md` and any ADRs. That's where the _why_ lives.
6. Search for `// TODO`, `// HACK`, and `eslint-disable` — that's where the honest tradeoffs are.

**A caution:** these codebases are not uniformly exemplary. Every one contains legacy corners,
half-finished migrations, and decisions their own maintainers would reverse. Read them as
evidence, not scripture.

---

## The Repositories

### shadcn/ui — the distribution model

**Repo:** [`shadcn-ui/ui`](https://github.com/shadcn-ui/ui) · **Stack:** React, Radix, Tailwind, CVA

**The pattern worth stealing: components as source, not as a dependency.**

The CLI copies component source into your repo. You own it. There is no version-upgrade
treadmill, no `!important` override war, no customization ceiling that eventually makes teams
abandon the library.

```
Radix (behavior + a11y)  +  Tailwind (appearance)  +  CVA (typed variants)  +  cn() (merge)
```

**Specific things to copy:**

```ts
// The cn() utility — clsx for conditionals, tailwind-merge for conflict resolution.
// Without twMerge, a `className` prop can't reliably override a base class.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

```tsx
// The variant pattern — CVA gives you typed variants from one source of truth
const buttonVariants = cva(base, { variants: { variant: {...}, size: {...} }, defaultVariants: {...} });

// asChild via Radix Slot — merge behavior onto a child instead of rendering a wrapper
function Button({ asChild, className, variant, size, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}
```

**The architectural insight:** behavior and appearance have different lifecycles. A visual
redesign should never risk breaking focus management. Separating them structurally is what makes
that true.

**The tradeoff shadcn accepts:** no automatic upgrades, and drift between projects. For a single
product that's a good trade; for a design system consumed by 20 apps, you want a versioned
package (built the same way).

---

### Cal.com — feature-first at scale

**Repo:** [`calcom/cal.com`](https://github.com/calcom/cal.com) · **Stack:** Next.js, tRPC, Prisma, Turborepo

**Worth reading for:** how a genuinely large, complex product organizes a monorepo.

```
apps/web/                    # the Next.js app — comparatively thin
packages/
  features/                  # dozens of feature modules — THIS is where the app lives
    bookings/
    availability/
    ee/                      # enterprise features, separately licensed
  ui/                        # design system
  prisma/                    # schema + migrations
  trpc/                      # API layer
  lib/
  app-store/                 # the plugin architecture — 100+ integrations
```

**Patterns worth stealing:**

- **Feature packages, not feature folders.** At their scale, features are workspace packages with
  their own `package.json`, which makes the boundaries real rather than lint-enforced.
- **The app-store pattern** for extensibility — each integration is self-contained with its own
  config, API handlers, and UI. If your product needs plugins, this is a good reference.
- **`ee/` for enterprise code** — a clean physical separation between open-source and commercial
  features, which is otherwise very difficult to manage.
- **tRPC + Server Actions coexisting.** They didn't migrate everything; they use each where it
  fits. That's the realistic answer, not a purity position.
- **Timezone handling** — booking software is the hardest possible timezone problem. Their
  handling of DST boundaries, floating times, and recurring events is the best public reference.

**What to be aware of:** it's a large codebase with real historical layers. Not everything in it
represents current best practice, and the maintainers would say so.

---

### Dub — the modern Next.js product shape

**Repo:** [`dubinc/dub`](https://github.com/dubinc/dub) · **Stack:** Next.js, Turborepo, Tinybird, Upstash

**Worth reading for:** a clean, current example of a Next.js SaaS.

**Patterns worth stealing:**

- **Route groups separating concerns:** `(marketing)`, `(app)`, `(auth)` — different layouts,
  different auth requirements, no URL impact.
- **Edge used precisely where it helps.** Link redirects are edge (latency-critical, no DB join);
  the dashboard is Node. This is the correct edge/Node discrimination.
- **Analytics offloaded to Tinybird** rather than hammering the primary database. Analytics
  workloads and transactional workloads want different databases.
- **Rate limiting with `@upstash/ratelimit`** at the edge, keyed per workspace.
- **`middleware`/`proxy` for routing only**, with authorization in the data layer.

---

### T3 Stack — type safety end to end

**Repo:** [`t3-oss/create-t3-app`](https://github.com/t3-oss/create-t3-app) · **Stack:** Next.js, tRPC, Prisma/Drizzle, Tailwind, Auth.js

**The thesis:** if types flow from the database schema through the API to the component, entire
categories of bug become impossible.

```
Prisma/Drizzle schema  →  inferred DB types
       ↓
tRPC router            →  inferred API types
       ↓
React Query hooks      →  inferred client types
```

Change a column, and every affected component fails to compile. No codegen step, no drift.

**The most widely-adopted piece:** `@t3-oss/env-nextjs` — validated environment variables with an
enforced server/client split:

```ts
export const env = createEnv({
  server: { DATABASE_URL: z.string().url() },
  client: { NEXT_PUBLIC_APP_URL: z.string().url() },
  runtimeEnv: {
    /* … */
  },
});
// Importing env.DATABASE_URL from a Client Component is a BUILD ERROR
```

This is worth adopting regardless of whether you use the rest of the stack. It converts a class
of production incident (leaked secret in a client bundle) into a build failure.

**When T3 is the wrong choice:** you don't own the backend, you need non-TypeScript clients, or
your API is consumed by third parties. tRPC's magic depends on both ends being TypeScript in one
repo.

---

### TanStack — library design and type inference

**Repos:** [`TanStack/query`](https://github.com/TanStack/query), [`router`](https://github.com/TanStack/router), [`table`](https://github.com/TanStack/table), [`virtual`](https://github.com/TanStack/virtual)

**Worth reading for:** how to design a library API, and how far TypeScript inference can be pushed.

**Patterns worth stealing:**

- **Headless by design.** Table, Virtual, and Form provide logic and state; you render everything.
  Maximum flexibility, zero styling opinions, framework-agnostic cores with thin adapters.
- **`queryOptions()` as a factory** — binds a key to a data type so `useQuery` and
  `setQueryData` can never disagree:

```ts
export const postQueries = {
  detail: (id: string) =>
    queryOptions({
      queryKey: ["posts", "detail", id] as const,
      queryFn: ({ signal }) => fetchPost(id, signal),
      staleTime: 5 * 60_000,
    }),
};
```

- **Hierarchical query keys** so prefix-based invalidation gives you granularity for free.
- **Framework-agnostic core + adapters** (`@tanstack/query-core` → React/Vue/Svelte/Solid
  adapters). If you're building a library, this is the structure that lets you support more than
  one framework without rewriting the logic.
- **Template-literal route inference** in TanStack Router — route params inferred from the path
  string. A masterclass in the type patterns from [02 — TypeScript](./02-typescript.md).

---

### Supabase — a large TypeScript monorepo

**Repo:** [`supabase/supabase`](https://github.com/supabase/supabase) · **Stack:** Next.js, Turborepo, Postgres

**Worth reading for:** monorepo structure with a product dashboard, docs site, and published
libraries in one repo.

**Patterns worth stealing:**

- **Row Level Security as the authorization model.** Authorization enforced in the database means
  a bug in the frontend or API layer cannot leak data. This is the strongest form of
  defense-in-depth available and worth understanding even if you don't use Postgres RLS.
- **Generated types from the database schema** (`supabase gen types typescript`) — one source of
  truth, regenerated in CI, drift impossible.
- **`apps/studio`** (the dashboard) is a large, real Next.js application worth reading for data
  table patterns, complex forms, and SQL editor UX.

---

### Payload CMS — Next.js as a full-stack platform

**Repo:** [`payloadcms/payload`](https://github.com/payloadcms/payload) · **Stack:** Next.js, TypeScript

**Worth reading for:** the most aggressive demonstration of what the App Router can do.

Payload 3.x installs _into_ your Next.js app (`app/(payload)/`) rather than running as a separate
server. Admin UI, REST API, and GraphQL all served from the same Next.js instance.

**Patterns worth stealing:**

- **Config-driven schema → generated types.** You declare collections; Payload generates
  TypeScript types, database schema, admin UI, and API. One source of truth.
- **Field-level access control** — permissions declared alongside the field definition rather
  than scattered through resolvers.
- **Plugin architecture** for extending collections without forking.

---

### Better Auth — auth library design

**Repo:** [`better-auth/better-auth`](https://github.com/better-auth/better-auth)

**Worth reading for:** how to design a security-sensitive library with a plugin system.

**Patterns worth stealing:**

- **Plugin architecture for auth features** (2FA, passkeys, organizations, magic links) — the
  core stays small and auditable; features compose in.
- **Type-safe from server config to client SDK** — the client is typed from the server's plugin
  configuration.
- **Database-agnostic adapter layer** without sacrificing type safety.
- **The cookie handling and CSRF implementation** are worth reading as a reference for doing this
  correctly.

---

### OpenStatus, Trigger.dev, Inngest — infrastructure product UX

**Repos:** [`openstatusHQ/openstatus`](https://github.com/openstatusHQ/openstatus), [`triggerdotdev/trigger.dev`](https://github.com/triggerdotdev/trigger.dev), [`inngest/inngest`](https://github.com/inngest/inngest)

**Worth reading for:** how to build UIs for inherently complex, asynchronous systems.

**Patterns worth stealing:**

- **Real-time job/run status** without hammering the server — SSE and long-polling patterns with
  proper backoff.
- **Complex nested data visualization** — job DAGs, timelines, and log streams are hard UI
  problems solved here in public.
- **OpenStatus** is a compact, modern Next.js codebase — small enough to read entirely in an
  afternoon, which makes it the best starting point of the three.

---

### Medusa & Vercel Commerce — e-commerce

**Repos:** [`medusajs/medusa`](https://github.com/medusajs/medusa), [`vercel/commerce`](https://github.com/vercel/commerce)

**Worth reading for:** cart state, checkout flows, product data modeling, and optimistic UI under
real constraints.

**Patterns worth stealing:**

- **Cart as server state, not client state** — the canonical cart lives on the server, keyed to a
  session. Client optimism layers on top. This avoids the classic "cart disappeared when I
  switched devices" bug.
- **Optimistic cart updates with rollback** — a good reference for `useOptimistic` in a real,
  high-stakes flow.
- **Product variant modeling** — the data structure for size/color/material combinations is
  harder than it looks and is solved well here.

---

## Cross-Cutting Patterns

These appear in nearly every codebase above. That consistency is the signal.

### 1. Environment validation at boot

Universal. Every serious codebase validates env vars at startup rather than discovering a missing
one at 3am.

```ts
export const env = createEnv({
  server: { DATABASE_URL: z.string().url(), AUTH_SECRET: z.string().min(32) },
  client: { NEXT_PUBLIC_APP_URL: z.string().url() },
  runtimeEnv: {
    /* … */
  },
});
```

### 2. Schema-first types

Zod (or Drizzle/Prisma schema) as the single source of truth, with types inferred. Nobody
maintains types and validation separately — that's a guaranteed drift.

```ts
const UserSchema = z.object({ id: z.string().uuid(), email: z.string().email() });
type User = z.infer<typeof UserSchema>;
```

### 3. Feature-first structure with a public API

`features/<name>/index.ts` as the only entry point, enforced by lint. Universal at scale.

### 4. Authorization in the data layer

Every mature codebase scopes authorization at the query, not at the route:

```ts
// The ownership check is IN the where clause — not a post-fetch comparison
return db.invoice.findFirst({ where: { id, organizationId: session.orgId } });
```

### 5. `cn()` for class merging

`clsx` + `tailwind-merge`. Ubiquitous in any Tailwind codebase that exposes components.

### 6. Query options factories

Colocated with the feature, hierarchical keys, `staleTime` set deliberately.

### 7. Server-side data, client-side interactivity

Fetch on the server, `"use client"` at the leaves. The consistent shape of every current
App Router codebase.

### 8. Explicit `select` / DTOs

Never return raw database rows to the client. This is both a security practice (no leaked fields)
and a performance one (smaller RSC payloads).

---

## Anti-patterns Observed in the Wild

Things that appear in real codebases and shouldn't be copied:

| Pattern                                   | Why it happened                      | Why not to copy it                                        |
| ----------------------------------------- | ------------------------------------ | --------------------------------------------------------- |
| `"latest"` in `package.json`              | Convenience during early development | Non-reproducible builds; auto-adopts compromised releases |
| Giant `utils.ts`                          | Organic growth, nobody owns it       | 2000 lines of unrelated functions nobody can navigate     |
| `any` in generated code                   | Codegen limitations                  | Propagates through the codebase silently                  |
| Barrel files everywhere                   | Import ergonomics                    | Kills tree shaking, slows tooling, causes cycles          |
| Two state libraries                       | Migration in progress                | Fine _during_ a migration; a smell if it lasts a year     |
| Commented-out code                        | "Might need it"                      | Git has it. Delete it                                     |
| Tests with no assertions                  | Coverage targets                     | False confidence — worse than no test                     |
| `eslint-disable` without a reason comment | Unblocking a PR                      | Nobody can tell later whether it's still needed           |

The lesson: even excellent codebases have these. Their presence is not an endorsement.

---

## How to Extract Patterns from a Repository

A repeatable process, not a browse:

1. **Pick a specific question** before you start. "How do they handle optimistic cart updates?"
   not "let me look at Medusa." Undirected reading of a large codebase teaches you very little.
2. **Trace one flow end to end.** Route → component → hook → API → validation → database. Use
   `git log -S 'functionName'` to find when a piece was introduced and read that PR.
3. **Read the tests.** They document the contract more accurately than the docs.
4. **Read the ADRs and design discussions.** GitHub Discussions and RFC issues are where the
   reasoning lives.
5. **Check the git blame on anything surprising.** A weird-looking line usually has a commit
   message explaining the bug it fixed.
6. **Note what they _didn't_ do.** Absence is information — if a large codebase doesn't use
   Redux, doesn't use barrel files, or doesn't use the Repository pattern, that's evidence.
7. **Adapt, don't copy.** Their constraints aren't yours. Cal.com's package-per-feature structure
   is correct for them and overkill for a 5-person team.

---

## Checklist — Auditing Your Own Codebase Against These

**Structure**

- [ ] Features are self-contained and deletable
- [ ] Public API per feature, enforced by lint
- [ ] `app/` (or routes) contains routing only
- [ ] No barrel files inside the app

**Types & validation**

- [ ] Types inferred from schemas, never duplicated
- [ ] All external input validated at the boundary
- [ ] Env vars validated at boot with a server/client split
- [ ] No `any` outside documented escape hatches

**Data**

- [ ] Server-first fetching; `"use client"` at leaves
- [ ] Authorization in the query, not the route
- [ ] Explicit `select` on anything reaching the client
- [ ] Query options factories with hierarchical keys and deliberate `staleTime`

**UI**

- [ ] Headless primitives for complex widgets
- [ ] `cn()` for class merging
- [ ] Variants via CVA, not prop soup
- [ ] Loading / empty / no-results / error handled distinctly

**Operational**

- [ ] Dependencies pinned; lockfile committed
- [ ] Rate limiting on mutations
- [ ] Feature flags with owners and expiry
- [ ] Preview deployments per PR
- [ ] Bundle budget enforced in CI

---

## References

**Product applications**

- [cal.com](https://github.com/calcom/cal.com) — scheduling; large monorepo, feature packages
- [dubinc/dub](https://github.com/dubinc/dub) — link management; clean modern Next.js SaaS
- [openstatusHQ/openstatus](https://github.com/openstatusHQ/openstatus) — status pages; compact and readable
- [medusajs/medusa](https://github.com/medusajs/medusa) — commerce
- [vercel/commerce](https://github.com/vercel/commerce) — commerce reference implementation
- [triggerdotdev/trigger.dev](https://github.com/triggerdotdev/trigger.dev) · [inngest/inngest](https://github.com/inngest/inngest) — background jobs
- [coollabsio/coolify](https://github.com/coollabsio/coolify) — self-hosted PaaS

**Platforms & frameworks**

- [supabase/supabase](https://github.com/supabase/supabase) — BaaS; RLS, generated types
- [payloadcms/payload](https://github.com/payloadcms/payload) — CMS inside Next.js
- [vercel/next.js](https://github.com/vercel/next.js) — and its `examples/` directory
- [facebook/react](https://github.com/facebook/react)

**Libraries & design systems**

- [shadcn-ui/ui](https://github.com/shadcn-ui/ui) — the copy-in registry model
- [radix-ui/primitives](https://github.com/radix-ui/primitives) — headless a11y primitives
- [TanStack](https://github.com/TanStack) — query, router, table, virtual, form
- [better-auth/better-auth](https://github.com/better-auth/better-auth) — auth library design
- [t3-oss/create-t3-app](https://github.com/t3-oss/create-t3-app) — end-to-end type safety

**Reference architectures**

- [alan2207/bulletproof-react](https://github.com/alan2207/bulletproof-react) — the feature-first reference
- [Turborepo examples](https://github.com/vercel/turborepo/tree/main/examples)
