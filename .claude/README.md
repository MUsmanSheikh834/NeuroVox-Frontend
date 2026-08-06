# `.claude/`

Project-level Claude Code automation. Three skills, eight agents, and the handbook they review
against.

The rules live in [`../CLAUDE.md`](../CLAUDE.md) — one copy, loaded every session. The reasoning
behind them lives in [`handbook/`](./handbook/README.md). Agents reference both rather than
restating them, so a rule changes in one place.

```
.claude/
├── README.md              this file
├── settings.local.json    local permissions (gitignored)
├── handbook/              why the codebase is built this way — 10 chapters
├── skills/                what you invoke
│   ├── feature/           /feature <name>
│   ├── frontend-review/   /frontend-review
│   └── verify/            /verify
└── agents/                what the skills dispatch
    ├── feature-ui.md · feature-api.md · feature-state.md      build   (read-write)
    ├── frontend-reviewer.md                                   review  (read-only)
    └── toolchain-auditor.md · state-auditor.md
        · i18n-auditor.md · deadcode-auditor.md                verify  (read-only)
```

## The handbook

Ten chapters, each anchored to the files that implement it — the data layer, state and hydration,
forms, auth, rendering, i18n, styling, accessibility, testing, security. Every chapter carries a
`## Checklist` that `frontend-reviewer` runs, and a `## Cost & when to revisit` section recording
what each decision costs and what would have to change for it to be revisited.

It documents _this_ codebase. Generic frontend advice does not belong in it — that is what made the
previous version 13,500 lines nobody read. Start at [`handbook/README.md`](./handbook/README.md).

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

**When not to use it.** For a review of a diff, `/frontend-review` is cheaper and more focused.
`/verify` answers "is anything actually broken?" — before a PR, after a refactor or file move.

## `/feature <name>` — the build pipeline

```
Phase 0  orchestrator      write server-states/services/<feature>-types.ts  (the contract)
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
`feature-ui` owns `app/`, `components/`, `i18n/messages/`; `feature-api` owns
`server-states/services/` and `server-states/hooks/`. The contract belongs to neither.
`feature-state` runs alone and may touch anything.

**Cost.** Roughly 4–6× a single-agent build. Right for a real feature spanning UI, data, and
wiring; wasteful for a one-file change — for those, just ask directly.

## `/frontend-review` — the diff review

One read-only agent against the working diff, scored on correctness, accessibility, security,
state, i18n/RTL and performance, reported as blocker / should-fix / nit. Use it before a PR.

## Maintaining these

An agent prompt is only useful while it matches the tree. When you move a directory or change a
convention, update [`../CLAUDE.md`](../CLAUDE.md) first, then grep `.claude/` for the old path —
the agents name real files (`server-states/client.ts`, `proxy.ts`, `lib/schemas/`) on purpose, and
a stale path is what sends an agent to write in the wrong place.
