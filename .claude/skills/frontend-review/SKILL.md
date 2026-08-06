---
name: frontend-review
description: Audit frontend code against the project's conventions in CLAUDE.md — accessibility, security, React/Next.js correctness, state management, i18n/RTL, and performance. Use when reviewing a diff or branch, before opening a PR, or when asked to check work against project standards or a11y/security rules.
---

# Frontend Review

Audit code against `CLAUDE.md`. Report findings; do not fix unless asked.

## Scope

Default to the working diff:

```bash
git diff --stat main...HEAD || git diff --stat HEAD
```

If the diff is empty, ask what to review rather than sweeping the whole repo.

## Method

1. **Read the diff first.** Never review from filenames alone.
2. **Read `CLAUDE.md`**, then load only the `.claude/handbook/` chapters the diff touches. Each
   chapter ends with a `## Checklist` — that is the review prompt. Do not read all ten.

   | Diff touches                                      | Chapter                       |
   | ------------------------------------------------- | ----------------------------- |
   | `server-states/{client,endpoints,services}`       | `01-data-and-api.md`          |
   | `server-states/{store,hooks,query-*}`, effects    | `02-state-and-hydration.md`   |
   | `lib/schemas/`, any form                          | `03-forms-and-validation.md`  |
   | `proxy.ts`, `lib/auth/`, `lib/cookie/`            | `04-auth-and-session.md`      |
   | `app/**`, layouts, metadata, `lib/seo/`           | `05-rendering-and-routing.md` |
   | `i18n/**`, user-facing strings, RTL classes       | `06-i18n-and-rtl.md`          |
   | `globals.css`, `components/ui/`, Tailwind classes | `07-styling.md`               |
   | Any `.tsx` with markup or interaction             | `08-accessibility.md`         |
   | `__tests__/**`, `jest.config.ts`                  | `09-testing.md`               |
   | `lib/security/`, `lib/env.ts`, headers, cookies   | `10-security.md`              |

3. **Judge the code, not the style.** Where the handbook and `CLAUDE.md` are silent, the
   surrounding code is the convention — match it rather than importing a preference from
   elsewhere. Correctness, accessibility and security are worth blocking on; taste is not.
   A tradeoff a chapter documents deliberately is not a finding; if you believe its stated trigger
   for revisiting has arrived, say that instead.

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
