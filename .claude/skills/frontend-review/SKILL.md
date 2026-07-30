---
name: frontend-review
description: Audit frontend code against the project's Staff Frontend Engineer Handbook — accessibility, security, React/Next.js correctness, state management, and performance. Use when reviewing a diff or branch, before opening a PR, or when asked to check work against the handbook, project standards, or a11y/security rules.
---

# Frontend Review

Audit code against `.claude/frontend-handbook/`. Report findings; do not fix unless asked.

## Scope

Default to the working diff:

```bash
git diff --stat main...HEAD || git diff --stat HEAD
```

If the diff is empty, ask what to review rather than sweeping the whole repo.

## Method

1. **Read the diff first.** Never review from filenames alone.
2. **Load only the handbook sections the diff touches.** Each topic file ends with a
   `## Checklist`; that is the review prompt. Do not read all 16 files.

   | Diff touches                                      | Read                     |
   | ------------------------------------------------- | ------------------------ |
   | Any `.tsx` with interaction or markup             | `12-accessibility.md`    |
   | `proxy.ts`, cookies, auth, headers                | `09-security.md`         |
   | Components, hooks, effects                        | `03-react.md`            |
   | `app/**`, layouts, routing, metadata              | `04-nextjs.md`           |
   | `server-states/store/**`, TanStack Query, context | `07-state-management.md` |
   | Images, fonts, imports, bundle size               | `08-performance.md`      |
   | Tailwind, `globals.css`, layout CSS               | `05-css.md`              |
   | `__tests__/**`                                    | `10-testing.md`          |
   | Types, generics, `any`                            | `02-typescript.md`       |

3. **Check against this codebase's actual conventions**, which override the handbook where they
   differ (see `.claude/README.md`):
   - Layout comes from route groups, never runtime state
   - Zustand for client state, TanStack Query for server state — no Redux
   - Forms use react-hook-form + zod (`lib/schemas/`) — not hand-rolled `useState`
   - Every route must be declared in `i18n/routing.ts`
   - RTL: logical properties (`ms-`, `me-`, `ps-`, `pe-`, `border-s`, `border-e`) — never
     `left`/`right`
   - No user-facing string outside `i18n/messages/`, and all three locales stay in sync
   - Nothing sensitive in `localStorage`

4. **Verify before reporting.** Re-read the surrounding code and confirm the problem is real.
   A finding you cannot demonstrate with a concrete failing input is not a finding.

## Severity

Report in this order. Be honest about which tier something is in — inflating a nit to a blocker
is the fastest way to make a review ignorable.

| Tier           | Meaning                                                                    |
| -------------- | -------------------------------------------------------------------------- |
| **Blocker**    | Broken behaviour, security hole, or an a11y violation that locks users out |
| **Should-fix** | Real defect with a workaround, or a clear handbook anti-pattern            |
| **Nit**        | Style and preference. Say it's a nit.                                      |

## Output

For each finding: `file:line`, the tier, one sentence on what is wrong, and the concrete failure
it causes. Then the fix — as a diff when it's short.

End with what you checked and found clean, so the author knows the coverage. If nothing is
wrong, say so plainly and stop; do not manufacture findings to look thorough.
