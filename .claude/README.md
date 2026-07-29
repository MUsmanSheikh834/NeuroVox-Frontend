# `.claude/`

Project-level Claude Code directory.

## Contents

- **[`frontend-handbook/`](./frontend-handbook/README.md)** — Staff Frontend Engineer Handbook.
  A 16-file reference covering JavaScript, TypeScript, React, Next.js, CSS, UI engineering,
  state management, performance, security, testing, architecture, accessibility, Git/CI,
  developer experience, and production patterns.

  Start at [`frontend-handbook/README.md`](./frontend-handbook/README.md).

- **[`skills/frontend-review/`](./skills/frontend-review/SKILL.md)** — audits code against the
  handbook checklists. Invoke with `/frontend-review`.

- **[`agents/frontend-reviewer.md`](./agents/frontend-reviewer.md)** — a read-only subagent that
  runs the same audit in its own context, so a large sweep doesn't crowd the main session.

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

| Handbook discusses                 | This repo uses              |
| ---------------------------------- | --------------------------- |
| Redux / Jotai / signals            | Zustand + TanStack Query    |
| React Hook Form / Zod / Formik     | Plain controlled inputs     |
| Storybook, Playwright, Vitest      | Jest + Testing Library only |
| Monorepo tooling                   | Single package              |
| Server Actions + Data Access Layer | Mocked auth, no backend     |
