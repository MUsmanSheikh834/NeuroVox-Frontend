---
name: verify
description: Verify the repo is actually sound — runs the toolchain plus state, i18n, and dead-code auditors in parallel and returns one deduplicated report. Use before a PR, after a refactor or file move, or when asked to check that nothing is broken, left over, or out of sync. Not for building features.
---

# Verify

Four auditors, run in parallel, one report. Use this when the question is "is anything wrong?"
rather than "review this diff" — for a handbook-style code review of a diff, use
`/frontend-review` instead.

## Scope first

```bash
git status --short
git diff --stat main...HEAD || git diff --stat HEAD
```

Uncommitted deletions and renames matter here more than anything else — a moved file with
un-updated importers is the single most common way this repo breaks. Include the working tree in
scope, not just committed history.

If the tree is clean and the branch has no diff, ask whether to sweep the whole repo before
spending four agents on it.

## Dispatch

Launch all four in **one message** so they run concurrently. Give each one the scope you
established — the branch diff, the deleted paths, and any specific area the user named.

| Agent               | Owns                                                               |
| ------------------- | ------------------------------------------------------------------ |
| `toolchain-auditor` | typecheck · lint · format · jest + coverage · production build     |
| `state-auditor`     | Zustand, TanStack Query, hydration, cross-request leakage, effects |
| `i18n-auditor`      | en/ur/ar parity, hardcoded strings, route declarations, RTL        |
| `deadcode-auditor`  | dangling imports, unreferenced files/exports/deps, stale docs      |

They overlap slightly by design — `toolchain-auditor` finds _that_ something fails, the others
find _why_ and the things no tool reports. Do not narrow their scope to remove the overlap.

## Synthesis

The auditors do not see each other's output; you do. Your job is the part they cannot do:

1. **Merge duplicates.** A moved directory will surface as `TS2307` from `toolchain-auditor` and
   as dangling references from `deadcode-auditor`. That is one finding with two witnesses, and the
   two witnesses make it certain — report it once, note it was confirmed twice.
2. **Trust the toolchain over an argument.** If an auditor reasons that something is broken but
   the gate it would break is green, the reasoning is wrong. Say so and drop the finding.
3. **Re-order by real blast radius.** Each agent ranks within its own domain and has no idea the
   others exist. A failing build outranks every RTL nit no matter how confidently it was filed.
4. **Do not average the confidence.** One agent proving a blocker with a concrete trigger beats
   three agents reporting nits.

## Output

One table — severity, area, `file:line`, one line on the defect. Then the detail for blockers and
should-fixes only; nits go in a closing list.

State what is green as explicitly as what is broken, with the numbers: which gates passed, which
checklists ran clean. A verification report that only lists problems leaves the caller unable to
tell thorough coverage from a shallow pass.

End with what you did **not** cover — an agent that ran out of scope, a gate that could not
complete because an earlier one failed, an area the diff did not touch. Silent gaps are how a
green report hides a broken repo.

## Fixing

Report first, fix second, and only when asked. The auditors are read-only on purpose: a report
the user can act on beats an edit they did not sanction, and dead-code deletion in particular
needs a human decision. If the user asks for fixes, work down the merged list by severity and
re-run `toolchain-auditor` at the end to confirm the repo is actually green.
