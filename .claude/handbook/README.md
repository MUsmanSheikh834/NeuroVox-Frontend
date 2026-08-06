# Engineering Handbook

The standards this codebase is actually built to, chapter by chapter, each one anchored to the
files that implement it.

**This is not a frontend tutorial.** It documents ten decisions this repo has already made, why
each was made, what it costs, and what would have to be true to change it. Where an industry
practice is named, it is there to justify or qualify the local decision — not as the subject.

## Contents

| #                                   | Chapter                 | Anchored in                                                     |
| ----------------------------------- | ----------------------- | --------------------------------------------------------------- |
| [01](./01-data-and-api.md)          | Data & the API layer    | `server-states/client.ts`, `endpoints.ts`, `errors.ts`          |
| [02](./02-state-and-hydration.md)   | State & hydration       | `query-client.ts`, `store/auth-store.ts`, `ssr-safe-storage.ts` |
| [03](./03-forms-and-validation.md)  | Forms & validation      | `lib/schemas/`, `resolver.ts`, `components/ui/form.tsx`         |
| [04](./04-auth-and-session.md)      | Auth & session          | `proxy.ts`, `lib/auth/session.ts`, `lib/cookie/cookie.ts`       |
| [05](./05-rendering-and-routing.md) | Rendering & routing     | `app/[locale]/`, route groups, `lib/seo/alternates.ts`          |
| [06](./06-i18n-and-rtl.md)          | i18n & RTL              | `i18n/routing.ts`, `messages/`, the parity test                 |
| [07](./07-styling.md)               | Styling & design system | `app/globals.css`, `components/ui/`                             |
| [08](./08-accessibility.md)         | Accessibility           | `a11y.test.tsx`, `skip-link.tsx`, `route-announcer.tsx`         |
| [09](./09-testing.md)               | Testing                 | `jest.config.ts`, `__tests__/test-utils.tsx`                    |
| [10](./10-security.md)              | Security                | `lib/security/csp.ts`, `lib/env.ts`, cookie flags               |

## How to use it

**Extending a layer** — read that chapter's _Rules_ and _Extending it_ sections. They describe the
decision you are about to make, in the order you will hit it.

**Reviewing a change** — each chapter ends with a _Checklist_. That is the review prompt, and it is
what the `frontend-reviewer` agent runs.

**Deciding whether a rule still holds** — every chapter has a _Cost & when to revisit_ section.
None of these decisions are permanent; they are load-bearing under stated conditions, and the
conditions are written down so you can notice when they stop being true.

## Relationship to the other docs

| Source                          | Answers                                             |
| ------------------------------- | --------------------------------------------------- |
| [`CLAUDE.md`](../../CLAUDE.md)  | _What are the rules?_ — terse, loaded every session |
| [`docs/`](../../docs/README.md) | _How do I use this boilerplate?_ — task guides      |
| [`README.md`](../../README.md)  | _What's in the box?_ — feature reference            |
| **this handbook**               | _Why is it built this way, and how do I extend it?_ |

`CLAUDE.md` is the short form and wins on any conflict of wording. This handbook is the long form
behind it. Where either disagrees with the code, **the code wins** — fix the document.

## Conventions in this handbook

- **File references are load-bearing.** Every `path:line` was accurate when written. If one is
  stale, that is a bug in the chapter — the anchors are how these pages stay honest.
- **Costs are always named.** A recommendation without a stated cost is marketing.
- **Anti-patterns come from this repo**, not from a generic list. Each one is something the code
  either avoids deliberately, or a trap the current structure makes easy to fall into.

## Maintaining it

A chapter is stale the moment its anchor file changes shape. When you refactor a layer, update its
chapter in the same commit — a handbook that describes the previous architecture is worse than no
handbook, because it is what the next reader (and the next agent) will follow.

`deadcode-auditor` checks these paths still exist; it cannot check the prose still matches.
