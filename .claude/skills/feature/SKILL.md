---
name: feature
description: Build a complete feature by orchestrating specialist agents — UI and data layer in parallel, then integration. Use when asked to build, add, or scaffold a feature ("feature auth", "add a projects page", "build the settings screen") and the work spans components, data, and wiring. Not for single-file edits.
---

# Feature Build

Usage: `/feature <name>` — e.g. `/feature auth`, `/feature projects`, `/feature settings`.

You are the orchestrator. You do **not** write feature code yourself; you define the contract,
fan out to agents, then verify. Three phases.

---

## Phase 0 — Contract (you do this, alone, first)

Everything downstream depends on this phase. Two agents about to run concurrently will otherwise
invent incompatible interfaces and collide on files.

**1. Scope it.** State in one or two sentences what the feature includes: which routes, which
operations, which route group. If the request is ambiguous in a way that changes the routes or
the data shape, ask **now** — a wrong guess here wastes both agents.

**2. Check what exists.** `Grep`/`Glob` for the feature name. If it already exists, say so and
ask whether to extend or replace before spending anything.

**3. Write the contract.** Create `server-states/services/<feature>-types.ts` yourself — types live
beside the service that produces them, never in a root `types/` directory. This is the single shared artifact
both agents import and **neither may edit**:

```ts
// The shape of the entity, the request/response payloads, and the query params.
// Both feature-ui and feature-api import from here. Neither edits it.
export type Project = { id: string; name: string; createdAt: string };
export type CreateProjectInput = Pick<Project, "name">;
```

**4. Name the seam explicitly.** Decide and write down the exact hook names and signatures both
agents will code against, e.g.:

```
useProjects()        -> { data: Project[] }
useCreateProject()   -> mutateAsync(CreateProjectInput) -> Project
server-states/services/projects.ts   exports fetchProjects, createProject
server-states/endpoints.ts  gains projects: { list, create }
```

Put this verbatim into both agent prompts. This is what makes parallel work converge.

---

## Phase 1 — Fan out (parallel)

Dispatch **both agents in a single message with two Agent tool calls** — that is what makes them
run concurrently. Two separate messages run them in sequence and waste the parallelism.

| Agent         | Builds                                | Owns exclusively                                                                                     |
| ------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `feature-ui`  | pages, components, i18n messages      | `app/**`, `components/**`, `i18n/messages/**`                                                        |
| `feature-api` | service module + TanStack Query hooks | `server-states/services/<feature>.ts`, `endpoints.ts` (append), `server-states/hooks/use-<feature>*` |

The contract sits inside `feature-api`'s own directory but belongs to neither agent. Say so
explicitly in its prompt, or it will "fix" the contract mid-flight and desync the UI.

Give each agent:

- the scope from Phase 0
- the contract path (`server-states/services/<feature>-types.ts`) and the verbatim seam definition
- the reminder that the other half is being written concurrently, so type errors pointing at the
  other agent's files are expected and not theirs to fix

Do not add a third parallel agent. `feature-state` depends on both outputs and must wait.

---

## Phase 2 — Integrate (sequential)

When both have returned, dispatch `feature-state` **once**, passing **both reports verbatim**.
It needs the real signatures, not your summary of them.

It wires the halves, adds a store only if genuinely needed, registers routes in
`i18n/routing.ts` and `proxy.ts`, and leaves the repo green.

---

## Phase 3 — Verify (you do this, yourself)

Never take an agent's word for green. Run it:

```bash
npx tsc --noEmit && npx eslint . && npx jest && npx next build
```

Then confirm the feature actually renders, rather than only compiling:

```bash
npx next start -p 3200 &
curl -s http://localhost:3200/en/<route> | grep -oE '<main id="main-content"'
```

If anything fails, fix it yourself or send a targeted follow-up to the agent that owns the file.
Do not report success on a red build.

For a review pass, hand off to the `frontend-reviewer` agent.

---

## Failure handling

| Situation                        | Do this                                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------------------- |
| One agent returns null / dies    | Read what it wrote, then re-dispatch with a narrowed prompt                                       |
| Both agents edited the same file | Your ownership split was wrong. Reconcile by hand and note it                                     |
| Contract turned out wrong        | Fix `server-states/services/<feature>-types.ts` yourself, then re-dispatch only the affected half |
| Agent asks for a new dependency  | Decide yourself. Default is no — the repo is deliberately lean                                    |

## Cost

Three agents plus verification is roughly 4–6× a single-agent build. Worth it for a real feature
across UI + data + wiring; wasteful for a one-file change. If the request is small, say so and
just do it directly.

## Report

Close with: what was built, the routes now live, the four check results with real numbers, and
anything deliberately left out. Relay what matters from the agent reports — the user does not
see them.
