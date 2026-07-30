# `.claude/`

Project-level Claude Code directory.

## Contents

- **[`frontend-handbook/`](./frontend-handbook/README.md)** — Staff Frontend Engineer Handbook.
  A 16-file reference covering JavaScript, TypeScript, React, Next.js, CSS, UI engineering,
  state management, performance, security, testing, architecture, accessibility, Git/CI,
  developer experience, and production patterns.

  Start at [`frontend-handbook/README.md`](./frontend-handbook/README.md).

- **[`skills/feature/`](./skills/feature/SKILL.md)** — builds a whole feature by orchestrating
  three agents. Invoke with `/feature <name>`.

- **[`skills/frontend-review/`](./skills/frontend-review/SKILL.md)** — audits code against the
  handbook checklists. Invoke with `/frontend-review`.

- **[`skills/verify/`](./skills/verify/SKILL.md)** — runs the four auditors in parallel and
  merges their findings. Invoke with `/verify`.

- **[`agents/`](./agents/)** — the specialists the skills dispatch:
  - build: `feature-ui`, `feature-api`, `feature-state`
  - review: `frontend-reviewer` (handbook checklists, read-only)
  - verify: `toolchain-auditor`, `state-auditor`, `i18n-auditor`, `deadcode-auditor`
    (all read-only)

## `/verify` — the correctness gate

```
        ┌─ toolchain-auditor ──┐   tsc · eslint · prettier · jest · build
        ├─ state-auditor ──────┤   Zustand · Query · hydration · leakage
        ├─ i18n-auditor ───────┤   en/ur/ar parity · hardcoded strings · RTL
        └─ deadcode-auditor ───┘   dangling imports · orphans · unused deps
                   │                        ── parallel ──
                   ▼
             orchestrator            merge duplicates, re-rank, report
```

**Why four and not one.** Each auditor holds a different failure model in context. One agent asked
to check everything checks the first thing well and the rest by pattern-matching. The overlap is
deliberate: `toolchain-auditor` proves _that_ something is broken, the other three explain _why_
and catch what no tool reports — a stale translation, a leaked store, an orphaned module.

**Why read-only.** A dead-code deletion needs a human decision, and a report you can act on beats
an edit you did not sanction. Ask for fixes after reading the report.

**When not to use it.** For a handbook-style review of a diff, `/frontend-review` is cheaper and
more focused. `/verify` is for "is anything actually broken?" — before a PR, after a refactor or
file move.

## `/feature <name>` — the build pipeline

```
Phase 0  orchestrator      write lib/<feature>/types.ts  (the contract)
              │                  pin the hook signatures
              ▼
Phase 1  ┌─ feature-ui ──────┐   ── parallel ──
         └─ feature-api ─────┘
              │
              ▼  (both must finish)
Phase 2     feature-state        wire, store, routes, make it green
              │
              ▼
Phase 3  orchestrator      tsc · eslint · jest · build · curl the route
```

**Why Phase 0 exists.** Two agents running concurrently will otherwise invent incompatible
interfaces. The contract file and a written-down hook signature are what make their work
converge — skip that step and Phase 2 turns into a rewrite.

**Why file ownership is enforced.** Parallel agents writing the same file corrupt each other.
`feature-ui` owns `app/`, `components/`, `i18n/messages/`; `feature-api` owns `lib/<feature>/`
and its hooks. The contract belongs to neither. `feature-state` runs alone and may touch anything.

**Cost.** Roughly 4–6× a single-agent build. Right for a real feature spanning UI, data, and
wiring; wasteful for a one-file change — for those, just ask directly.

## Conventions used in the handbook

Every recommendation carries a status marker:

| Marker              | Meaning                                                |
| ------------------- | ------------------------------------------------------ |
| ✅ **Stable**       | Production-tested, recommended default in 2026         |
| 🟡 **Situational**  | Correct in specific contexts only — read the tradeoffs |
| 🧪 **Experimental** | Canary / RFC / origin trial. API may change            |
| ⚠️ **Legacy**       | Still works, but no longer the default choice          |
| ⛔ **Deprecated**   | Do not start new work here                             |

Each topic file follows the same section order: Overview → Core Concepts → Best Practices →
Anti-patterns → Architecture → Performance → Security → Accessibility → Examples →
Production Example → Interview Notes → Checklist → References.

## This codebase vs the handbook

The handbook surveys the wider frontend landscape; this repo deliberately uses a subset. Where
they differ, **the codebase wins** — the handbook is reference material, not a specification.

| Handbook discusses                 | This repo uses                         |
| ---------------------------------- | -------------------------------------- |
| Redux / Jotai / signals            | Zustand + TanStack Query               |
| Formik / plain controlled inputs   | react-hook-form + zod (`lib/schemas/`) |
| Storybook, Playwright, Vitest      | Jest + Testing Library only            |
| Monorepo tooling                   | Single package                         |
| Server Actions + Data Access Layer | Mocked auth, no backend                |
