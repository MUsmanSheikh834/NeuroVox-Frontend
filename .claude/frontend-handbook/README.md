# Staff Frontend Engineer Handbook

> A long-term reference for building modern, scalable, high-performance frontend applications.
> Compiled from official documentation, engineering blogs, RFCs, maintainer discussions, and
> production open-source codebases.

**Last verified:** July 2026
**Baseline stack assumed:** React 19.2+, Next.js 16.x (App Router), TypeScript 7.0 / 5.9, Tailwind CSS v4, Node 22+

---

## Status Legend

Every recommendation in this handbook carries a status marker. Never ship an `🧪` pattern to
production without an explicit rollback plan, and never start new work on `⛔`.

| Marker              | Meaning                                                         |
| ------------------- | --------------------------------------------------------------- |
| ✅ **Stable**       | Production-tested, recommended default in 2026                  |
| 🟡 **Situational**  | Correct in specific contexts only — read the tradeoffs          |
| 🧪 **Experimental** | Canary / RFC / origin trial. API may change                     |
| ⚠️ **Legacy**       | Still works, still maintained, but no longer the default choice |
| ⛔ **Deprecated**   | Do not start new work here. Migrate when you touch it           |

---

## Table of Contents

### Language Foundations

| #                        | Topic          | What it covers                                                                                               |
| ------------------------ | -------------- | ------------------------------------------------------------------------------------------------------------ |
| [01](./01-javascript.md) | **JavaScript** | Execution context, event loop, closures, prototypes, memory, async, modules, tree shaking                    |
| [02](./02-typescript.md) | **TypeScript** | Strictness, generics, conditional/mapped types, `infer`, discriminated unions, type-safe APIs, compiler perf |

### Framework Layer

| #                    | Topic       | What it covers                                                                               |
| -------------------- | ----------- | -------------------------------------------------------------------------------------------- |
| [03](./03-react.md)  | **React**   | React 19, Compiler, RSC, Suspense, streaming, transitions, hooks, composition, anti-patterns |
| [04](./04-nextjs.md) | **Next.js** | App Router, Server Actions, Cache Components, proxy, auth, i18n, SEO, edge, deployment       |

### Presentation Layer

| #                            | Topic              | What it covers                                                                   |
| ---------------------------- | ------------------ | -------------------------------------------------------------------------------- |
| [05](./05-css.md)            | **CSS**            | Container queries, cascade layers, logical properties, grid, tokens, Tailwind v4 |
| [06](./06-ui-engineering.md) | **UI Engineering** | Design systems, headless primitives, forms, loading/error UX, motion             |
| [12](./12-accessibility.md)  | **Accessibility**  | WCAG 2.2, semantic HTML, ARIA, focus, keyboard, contrast, motion                 |

### Application Concerns

| #                              | Topic                | What it covers                                                                         |
| ------------------------------ | -------------------- | -------------------------------------------------------------------------------------- |
| [07](./07-state-management.md) | **State Management** | Server vs client state, TanStack Query, Zustand, Redux Toolkit, Jotai, signals         |
| [08](./08-performance.md)      | **Performance**      | Core Web Vitals, code splitting, images, bundles, virtualization, hydration, profiling |
| [09](./09-security.md)         | **Security**         | XSS, CSRF, CSP, auth, cookies, JWT, OAuth, secrets                                     |
| [10](./10-testing.md)          | **Testing**          | Testing philosophy, Vitest, Playwright, RTL, what not to test                          |
| [11](./11-architecture.md)     | **Architecture**     | Feature-first structure, DDD, boundaries, monorepos, API layer                         |

### Engineering Practice

| #                                  | Topic                    | What it covers                                                               |
| ---------------------------------- | ------------------------ | ---------------------------------------------------------------------------- |
| [13](./13-git-and-ci.md)           | **Git & CI/CD**          | Branch strategy, conventional commits, PR review, CODEOWNERS, GitHub Actions |
| [14](./14-developer-experience.md) | **Developer Experience** | ESLint 9, Biome, Prettier, Husky, lint-staged, commitlint, editor setup      |

### Synthesis

| #                                 | Topic                   | What it covers                                                                   |
| --------------------------------- | ----------------------- | -------------------------------------------------------------------------------- |
| [15](./15-production-patterns.md) | **Production Patterns** | Patterns extracted from Cal.com, Dub, shadcn/ui, Supabase, Payload, T3, TanStack |

---

## How to Use This Handbook

**As a learner.** Read `01` → `02` → `03` → `07` → `08` in order. Those five files contain the
concepts that most reliably separate mid-level from senior engineers. Everything else is
reference material you pull when you need it.

**As a reviewer.** Each topic file ends with a **Checklist** section. Use it as a PR review
prompt. The **Anti-patterns** section is a list of things worth blocking a PR over. The
[`frontend-review` skill](../skills/frontend-review/SKILL.md) and the
[`frontend-reviewer` agent](../agents/frontend-reviewer.md) run these checklists against the
codebase for you.

**As an architect.** Read the **Architecture** and **Performance** sections of the relevant
topic file, then [15 — Production Patterns](./15-production-patterns.md) for how other teams
solved the same problem.

---

## Structure of Each Topic File

Every topic file follows the same shape so you can navigate by muscle memory:

```
# Topic
## Overview            — what this is, why it matters in 2026
## Core Concepts       — the mental models, with what/why/when/tradeoffs
## Best Practices      — do this
## Anti-patterns       — don't do this, and why it bites
## Architecture        — how it fits into a large codebase
## Performance         — cost model and optimization levers
## Security            — attack surface introduced by this topic
## Accessibility       — a11y implications (where applicable)
## Examples            — real code, copy-pasteable
## Production Example  — how a named company/OSS repo actually does it
## Interview Notes     — questions + what a strong answer sounds like
## Checklist           — PR-review-ready
## References          — primary sources only
```

---

## Editorial Rules Used to Build This

These are the filters applied to every claim in this handbook. They are worth internalizing
independently of the content.

1. **Official docs beat blog posts.** If `react.dev` and a Medium article disagree, `react.dev`
   wins. If a maintainer's GitHub comment and their old blog post disagree, the comment wins.
2. **Production evidence beats benchmarks.** A pattern used by Meta/Vercel/Shopify at scale
   outranks a microbenchmark. Microbenchmarks outrank opinion.
3. **Recency matters, but stability matters more.** A 2019 pattern that still ships in
   `facebook/react` is more trustworthy than a 2026 pattern with 400 GitHub stars.
4. **Every recommendation names its cost.** Any advice without a tradeoff is marketing.
5. **Prefer removing over adding.** The best frontend architecture decision is usually the
   dependency you did not add. Most "state management problems" are actually "you fetched on
   the client when you didn't need to."
6. **Distinguish "wrong" from "not my taste."** A lot of frontend discourse confuses these. Block
   a PR on correctness, accessibility, and security. Discuss everything else.

---

## The Five Things That Matter Most

If you only take five things from this entire handbook:

1. **Server state is not client state.** Conflating them is the single most common architectural
   mistake in React applications. → [07](./07-state-management.md)
2. **Data fetching waterfalls are the dominant cause of slow apps** — far more than bundle size,
   re-renders, or framework choice. → [08](./08-performance.md)
3. **Composition beats configuration.** A component with 14 boolean props is a design failure that
   compounds. → [06](./06-ui-engineering.md)
4. **`useEffect` is an escape hatch for synchronizing with external systems**, not a general
   mechanism for reacting to state. Most `useEffect` calls in real codebases are bugs waiting
   to happen. → [03](./03-react.md)
5. **Semantic HTML gets you 80% of accessibility for free.** ARIA is what you reach for when
   HTML genuinely cannot express the thing. → [12](./12-accessibility.md)

---

## Contributing / Maintaining

This handbook decays. Frontend has roughly a 12–18 month half-life on tooling specifics and a
much longer one on fundamentals. When updating:

- Re-verify anything marked `🧪` — it either graduated or died.
- Fundamentals (`01`, `02`, `11`, `12`) change slowly. Tooling (`04`, `14`) changes fast.
- Update the `Last verified` date at the top of this file.
