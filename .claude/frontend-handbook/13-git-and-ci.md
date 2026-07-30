# 13 — Git & CI/CD

> Branch strategy, commit conventions, code review, and pipelines that give you fast feedback
> instead of a 25-minute wait for a lint error.

**Status:** Verified July 2026.

---

## Overview

**What good looks like:** a change goes from local commit to production in under an hour, the
history is readable a year later, reviews are fast because PRs are small, and CI tells you what's
wrong in under two minutes.

**What most teams actually have:** long-lived branches with painful merges, a history of
"fix", "fix again", "wip", 800-line PRs that get rubber-stamped, and a CI pipeline where the
lint job runs _after_ the 12-minute test job.

The gap between these is mostly process discipline, and most of it can be automated.

---

## Core Concepts

### 1. Branching Strategy

**Trunk-Based Development** ✅ — the default recommendation for product teams.

```
main ──●──●──●──●──●──●──●──●──►  (always deployable, always green)
        \    /  \    /
         ●──●    ●──●              short-lived branches (hours to ~2 days)
```

- Short-lived feature branches (< 2 days), merged to `main` frequently.
- `main` is always deployable.
- Incomplete work hidden behind **feature flags**, not behind long-lived branches.
- Requires: good test coverage, fast CI, and feature flag infrastructure.

**Why it wins:** merge conflicts scale super-linearly with branch age. A branch open for three
weeks is a guaranteed painful merge and a guaranteed integration surprise. Continuous integration
means _integrating continuously_ — that's the actual meaning of the term.

**GitHub Flow** ✅ — trunk-based with mandatory PRs. What most teams actually run:

```
main ──●─────────●─────────●──►
        \       / \       /
         feature/  fix/
```

**Git Flow** ⚠️ — `develop` + `release/*` + `hotfix/*` + `feature/*`. Its own author has said it
is not what he'd recommend for continuously-delivered web applications. It exists for versioned
software with supported parallel releases (desktop apps, libraries with LTS branches). For a web
app deployed multiple times a day, it's pure overhead.

**Release branches** 🟡 — justified when you need to support multiple versions simultaneously
(SDKs, on-premise deployments) or when regulatory review gates releases.

**Branch naming:**

```
feat/checkout-apple-pay
fix/1234-cart-total-rounding
chore/upgrade-next-16
docs/adr-caching-strategy
```

Include the ticket number when you have one — it makes the history searchable from the tracker.

---

### 2. Conventional Commits ✅

```
<type>(<scope>)<!>: <description>

[optional body]

[optional footer(s)]
```

**Types:**

| Type       | Meaning                                | SemVer |
| ---------- | -------------------------------------- | ------ |
| `feat`     | New feature                            | minor  |
| `fix`      | Bug fix                                | patch  |
| `perf`     | Performance improvement                | patch  |
| `refactor` | Neither fixes a bug nor adds a feature | —      |
| `docs`     | Documentation only                     | —      |
| `style`    | Formatting, no code change             | —      |
| `test`     | Tests only                             | —      |
| `build`    | Build system, dependencies             | —      |
| `ci`       | CI configuration                       | —      |
| `chore`    | Everything else                        | —      |
| `revert`   | Reverts a previous commit              | —      |

**Breaking changes:** `feat!:` or a `BREAKING CHANGE:` footer → major version bump.

```
feat(checkout): add Apple Pay support

Adds the Apple Pay payment method behind the `applePay` flag.
Falls back to the card form when the browser doesn't support it.

Closes #1234
```

**Why it's worth the discipline:**

- Automated changelogs and semantic versioning (`changesets`, `semantic-release`).
- `git log --grep '^fix'` actually works.
- Scannable history — you can find _when_ a behavior changed.
- Forces you to name what the commit does, which occasionally reveals that it does three things.

**Enforce with commitlint** (this repo has Husky, so the hook infrastructure exists):

```js
// commitlint.config.js
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "scope-enum": [2, "always", ["checkout", "auth", "billing", "ui", "deps", "ci"]],
    "header-max-length": [2, "always", 100],
  },
};
```

**Writing good commit messages** — the body should answer _why_, not _what_. The diff already
shows what.

```
# ❌
fix: update code

# ❌ (restates the diff)
fix: change staleTime from 0 to 60000 in userQuery

# ✅ (explains why)
fix(users): stop refetching the profile on every mount

staleTime defaulted to 0, so navigating between tabs triggered a
refetch each time. Profile data changes rarely; 60s is well within
our freshness requirement and cuts profile API traffic ~80%.
```

---

### 3. Pull Requests

**Small PRs are the highest-leverage process change available.** Review quality drops sharply with
size — a 100-line PR gets real scrutiny, a 1000-line PR gets "LGTM."

| PR size        | Typical review quality |
| -------------- | ---------------------- |
| < 100 lines    | Careful, line-by-line  |
| 100–400 lines  | Good                   |
| 400–1000 lines | Skimmed                |
| > 1000 lines   | Rubber-stamped         |

**How to keep PRs small:**

- Separate refactoring from behavior change. Two PRs: "refactor, no behavior change" then
  "add the feature." Both are reviewable; combined, neither is.
- Ship behind a feature flag rather than accumulating a branch.
- Stacked PRs for genuinely large features (Graphite, `gh` + manual base branches).
- Land types/scaffolding first, implementation second.

**PR template:**

```markdown
## What

One sentence.

## Why

Link the issue. Explain the context a reviewer won't have.

## How

Notable implementation decisions, alternatives considered, anything surprising.

## Testing

How you verified this. Include the specific manual steps if applicable.

## Screenshots / recordings

Before / after for any UI change.

## Checklist

- [ ] Tests added or updated
- [ ] Accessible: keyboard-operable, visible focus, accessible names
- [ ] No new console errors or warnings
- [ ] Bundle size impact considered
- [ ] Docs / types updated
- [ ] Breaking change documented
```

**Merge strategy:**

| Strategy                | Result                                | Use when                                                           |
| ----------------------- | ------------------------------------- | ------------------------------------------------------------------ |
| **Squash and merge** ✅ | One clean commit per PR on `main`     | The default for most teams — matches "one PR = one logical change" |
| **Rebase and merge**    | Linear history, all commits preserved | When individual commits are meaningful and well-crafted            |
| **Merge commit** ⚠️     | Preserves branch topology             | Noisy for small PRs; useful for long-running integrations          |

Squash + Conventional Commit title on the squash message is the combination most teams converge
on: clean linear history, automated changelog, and no `wip` commits in `main`.

---

### 4. Code Review

**What reviewers should actually look for**, in priority order:

1. **Correctness** — does it do what it claims? Edge cases? Error paths?
2. **Security** — authz, input validation, injection, secrets.
3. **Data integrity** — migrations, race conditions, transaction boundaries.
4. **Design** — is this the right place for this code? Does it fit the architecture?
5. **Tests** — do they test behavior? Would they catch a regression?
6. **Accessibility** — keyboard, focus, names, contrast.
7. **Performance** — waterfalls, bundle impact, N+1s.
8. **Readability** — will someone understand this in six months?
9. **Style** — should be **entirely automated**. If you're commenting on formatting, fix your
   tooling.

**Review culture rules that make reviews fast and non-adversarial:**

- ✅ **Review within 4 business hours.** A PR waiting a day is a context switch tax on the author
  and a merge-conflict risk.
- ✅ **Prefix comments by severity** so the author knows what blocks:
  - `blocking:` must be addressed
  - `suggestion:` consider it, author's call
  - `nit:` trivial, feel free to ignore
  - `question:` I don't understand, help me
  - `praise:` this is good — genuinely worth doing, it's not fluff
- ✅ **Ask, don't demand.** "What happens if `items` is empty?" surfaces the issue and respects
  that the author may have a reason.
- ✅ **Review the code, not the person.** "This function does X" not "you did X."
- ✅ **Approve with comments** for non-blocking feedback rather than blocking on nits.
- ✅ **If you'd need three rounds of comments, have a conversation instead.** Text is a terrible
  medium for design disagreements.
- ⚠️ **Automate everything mechanical.** Formatting, import order, lint rules, type errors, and
  bundle size should never be human review topics.

**CODEOWNERS** — automatic reviewer assignment and required approval for sensitive paths:

```
# .github/CODEOWNERS
*                          @org/frontend
/lib/dal.ts                @org/security
/proxy.ts                  @org/security
/features/auth/            @org/security @org/frontend
/components/ui/            @org/design-system
/.github/workflows/        @org/platform
package.json               @org/frontend-leads
```

---

### 5. CI/CD Pipeline

**The design principle: fail fast and cheap.** Order jobs by cost, run independent jobs in
parallel.

```yaml
name: CI
on:
  pull_request:
  push: { branches: [main] }

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true          # ← don't burn minutes on superseded commits

jobs:
  # ~40s — cheapest checks first
  static:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npx tsc --noEmit          # or tsgo --noEmit on TS 7
      - run: npx eslint . --max-warnings=0
      - run: npx prettier --check .

  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm test -- --coverage

  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run build
      - uses: preactjs/compressed-size-action@v2   # bundle budget

  e2e:
    needs: build
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix: { shard: [1, 2, 3, 4] }              # parallelize across runners
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npx playwright test --shard=${{ matrix.shard }}/4
      - uses: actions/upload-artifact@v4
        if: failure()
        with: { name: traces-${{ matrix.shard }}, path: test-results/ }
```

**The details that matter:**

- ✅ `concurrency` with `cancel-in-progress` — stop paying for superseded runs.
- ✅ `npm ci`, not `npm install` — respects the lockfile exactly.
- ✅ Cache dependencies (`cache: npm` in `setup-node`).
- ✅ Shard E2E across runners.
- ✅ Upload failure artifacts (Playwright traces, screenshots) — this is what makes CI failures
  debuggable.
- ✅ **Pin actions to a commit SHA**, not a tag — tags are mutable and are a supply-chain vector:
  `uses: actions/checkout@8ade135a41bc03ea155e62e844d188df1ea18608 # v4.1.0`
- ✅ Minimal `permissions:` at the workflow level (`contents: read` by default).
- ✅ `--max-warnings=0` — a warning nobody fixes is noise that hides real problems.

**Branch protection on `main`:**

- Required status checks (all CI jobs)
- Required approvals (1–2, depending on team size)
- Dismiss stale approvals on new commits
- Require branches to be up to date before merging
- No force pushes, no deletions
- Require conversation resolution
- Require signed commits 🟡 (good practice; adds friction — decide deliberately)

---

### 6. Deployment

**Deployment strategies:**

| Strategy                      | Risk   | Rollback                  | Use for                                                  |
| ----------------------------- | ------ | ------------------------- | -------------------------------------------------------- |
| **Preview deploys per PR** ✅ | None   | N/A                       | Every PR — the single highest-value deploy practice      |
| **Rolling**                   | Medium | Slow (redeploy)           | Standard for stateless services                          |
| **Blue-green**                | Low    | Instant (swap)            | High-stakes releases                                     |
| **Canary** ✅                 | Low    | Fast (shift traffic back) | Large user bases; catch issues on 5% before 100%         |
| **Feature flags** ✅          | Lowest | Instant (toggle)          | Decoupling deploy from release — the best tool available |

**Feature flags are the most important deployment technique in this list** because they decouple
_deploying_ code from _releasing_ a feature. That's what makes trunk-based development safe:

```tsx
const { enabled } = useFeatureFlag("new-checkout");
return enabled ? <NewCheckout /> : <LegacyCheckout />;
```

Flag hygiene matters: every flag needs an owner and a removal date, or you accumulate dead
branches in the code. A codebase with 200 stale flags is worse than one with none.

**Rollback plan.** Every deploy needs one, and you should have practiced it:

- Vercel/Netlify: instant rollback to a previous immutable deployment.
- Database migrations: **must be backward-compatible** with the previous app version, or you
  cannot roll back. This is the constraint people forget. Use expand/contract:
  1. Deploy the migration that _adds_ the new column (old code ignores it).
  2. Deploy code that writes both old and new.
  3. Backfill.
  4. Deploy code that reads new.
  5. Later, drop the old column.

**Environment strategy:** `local` → `preview` (per PR) → `staging` → `production`. Preview
deployments per PR eliminate most "works on my machine" and let designers and PMs review before
merge.

---

### 7. Git Hygiene

**`.gitignore` essentials for a Next.js project:**

```gitignore
node_modules/
.next/
out/
build/
dist/
coverage/
.env*
!.env.example
*.log
.DS_Store
.turbo/
playwright-report/
test-results/
playwright/.auth/
.vercel
next-env.d.ts
tsconfig.tsbuildinfo
```

**Never commit:** secrets, `node_modules`, build output, `.DS_Store`, large binaries, personal
editor config (use `.vscode/settings.json` for _shared_ settings only, and gitignore the rest).

**If a secret is committed:** rotate it immediately. Removing it from history with `git filter-repo`
or BFG does not help — it's in every clone, every fork, and the GitHub API's event history.
Rotation is the only remedy.

**Commands worth knowing:**

```bash
git switch -c feat/thing              # create + switch (clearer than checkout -b)
git restore --staged file             # unstage (clearer than reset HEAD)
git rebase -i main                    # clean up commits before opening a PR
git commit --fixup <sha>              # then: git rebase -i --autosquash
git bisect start / bad / good         # binary search for the commit that broke it
git log -S 'functionName'             # find when a string was added or removed
git blame -w -C -L 10,20 file         # ignore whitespace, follow moved code
git reflog                            # recover from almost anything
git worktree add ../hotfix main       # work on two branches without stashing
git revert <sha>                      # undo a public commit safely
```

**`git bisect` is drastically underused.** For "this worked last week and doesn't now," it finds
the exact commit in `log2(n)` steps. With a script (`git bisect run npm test`) it's fully
automatic.

**Rebase vs merge:** rebase your _own_ unpushed work to keep it clean; never rebase a shared
branch (it rewrites history others have based work on). Squash-merge to `main` sidesteps the
argument entirely.

---

## Best Practices

- ✅ Trunk-based or GitHub Flow. Branches live hours, not weeks.
- ✅ Feature flags to decouple deploy from release.
- ✅ Conventional Commits, enforced by commitlint.
- ✅ PRs under ~400 lines; separate refactors from behavior changes.
- ✅ Review within 4 hours; prefix comments by severity.
- ✅ Automate all style feedback — never review formatting.
- ✅ CODEOWNERS on security-sensitive paths.
- ✅ CI: fail fast, parallel jobs, concurrency cancellation, cached deps.
- ✅ Pin GitHub Actions to SHAs; minimal permissions.
- ✅ Upload failure artifacts (traces, screenshots).
- ✅ Preview deploy per PR.
- ✅ Backward-compatible migrations (expand/contract).
- ✅ Branch protection with required checks.
- ✅ `.env*` gitignored; `.env.example` committed.

---

## Anti-patterns

| Anti-pattern                                  | Why                                                | Instead                      |
| --------------------------------------------- | -------------------------------------------------- | ---------------------------- |
| ⛔ Committing secrets                         | Permanent; must rotate                             | Secret scanning + gitignore  |
| ⛔ Force push to `main`/shared branches       | Destroys others' work                              | Branch protection            |
| ⛔ Long-lived feature branches                | Merge hell, integration surprises                  | Trunk-based + flags          |
| ⛔ Direct commits to `main`                   | No review, no CI gate                              | Required PRs                 |
| ⛔ `latest` tags for GitHub Actions           | Mutable — supply chain risk                        | Pin to SHA                   |
| ⛔ Migrations that break the previous version | Cannot roll back                                   | Expand/contract              |
| ⚠️ 1000-line PRs                              | Not reviewable                                     | Split; stack if needed       |
| ⚠️ "fix", "wip", "asdf" commit messages       | Useless history                                    | Conventional Commits; squash |
| ⚠️ Reviewing formatting by hand               | Wastes everyone's time                             | Prettier/Biome + CI          |
| ⚠️ Slow CI (>15 min)                          | Discourages small PRs, encourages batching         | Parallelize, shard, cache    |
| ⚠️ Flaky tests left in the suite              | Erodes trust in CI until nobody reads it           | Fix, quarantine, or delete   |
| ⚠️ No preview environments                    | "Works on my machine"; design reviewed after merge | Per-PR previews              |
| ⚠️ Feature flags with no removal plan         | Dead code accumulates indefinitely                 | Owner + expiry per flag      |

---

## Architecture

**Repository layout for CI/CD config:**

```
.github/
  workflows/
    ci.yml               # PR checks
    deploy-preview.yml
    deploy-production.yml
    codeql.yml           # security scanning
    dependabot-auto.yml
  CODEOWNERS
  PULL_REQUEST_TEMPLATE.md
  ISSUE_TEMPLATE/
  dependabot.yml
.husky/
  pre-commit             # lint-staged
  commit-msg             # commitlint
commitlint.config.js
```

**Dependabot / Renovate config:**

```yaml
# .github/dependabot.yml
version: 2
updates:
  - package-ecosystem: npm
    directory: "/"
    schedule: { interval: weekly }
    open-pull-requests-limit: 5
    groups: # group to reduce PR noise
      dev-dependencies:
        dependency-type: development
      react:
        patterns: ["react", "react-dom", "@types/react*"]
    ignore:
      - dependency-name: "*"
        update-types: ["version-update:semver-major"] # majors get manual review
  - package-ecosystem: github-actions
    directory: "/"
    schedule: { interval: monthly }
```

**Release automation** — `changesets` ✅ is the best fit for monorepos and libraries:

```bash
npx changeset          # author describes the change and bump type
npx changeset version  # bumps versions, writes CHANGELOG
npx changeset publish  # publishes to npm
```

For applications (not published packages), Conventional Commits + `release-please` or a simple
tag-on-merge is usually enough.

---

## Performance

**CI speed is a product feature for your team.** Slow CI causes batching, which causes large PRs,
which causes bad reviews.

| Technique                                           | Typical saving                    |
| --------------------------------------------------- | --------------------------------- |
| Dependency caching                                  | 30–90s per job                    |
| Parallel independent jobs                           | 50–70% wall clock                 |
| E2E sharding across N runners                       | ~N×                               |
| Turborepo/Nx remote caching                         | 60–90% on unchanged packages      |
| Affected-only testing (`--filter=...[origin/main]`) | Huge in monorepos                 |
| `concurrency: cancel-in-progress`                   | Eliminates wasted superseded runs |
| `tsgo` instead of `tsc` (TS 7)                      | 8–12× on typecheck                |
| Skipping E2E on docs-only changes (`paths-ignore`)  | Full E2E time                     |

**Targets:** PR feedback in under 10 minutes total; static checks in under 2.

---

## Security

- ✅ **Pin actions to SHAs.** A tag can be moved to point at malicious code.
- ✅ **Minimal `permissions:`** — default to `contents: read`, elevate per-job only where needed.
- ✅ **Never expose secrets to `pull_request_target`** workflows from forks — this is the classic
  GitHub Actions privilege-escalation path.
- ✅ **Secret scanning** — GitHub secret scanning, plus `gitleaks` in a pre-commit hook.
- ✅ **CodeQL / SAST** on a schedule and on PRs.
- ✅ **Dependency review action** to block PRs that introduce known-vulnerable packages.
- ✅ **Signed commits** 🟡 for high-assurance repos.
- ✅ **Environment protection rules** — require manual approval for production deploys.
- ✅ **Rotate any secret that ever entered git history.** Deletion is not remediation.
- ⚠️ **Fork PRs run untrusted code.** Never run E2E with real secrets on a fork PR without a
  maintainer approval gate.

---

## Examples

**Husky + lint-staged** (this repo has both configured):

```bash
# .husky/pre-commit
npx lint-staged

# .husky/commit-msg
npx --no -- commitlint --edit "$1"
```

```jsonc
// package.json
{
  "lint-staged": {
    "*.{ts,tsx}": ["eslint --fix --max-warnings=0", "prettier --write"],
    "*.{json,md,css,yml}": ["prettier --write"],
  },
}
```

> ⚠️ Keep pre-commit hooks **fast** (< 5s). Running the full test suite or a typecheck on
> pre-commit makes developers use `--no-verify`, which defeats the whole mechanism. Format and
> lint only the staged files; let CI do the heavy checks.

**A deployment workflow with an approval gate:**

```yaml
name: Deploy Production
on:
  push: { branches: [main] }

permissions:
  contents: read
  deployments: write

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: production # requires reviewers configured in repo settings
      url: https://app.example.com
    steps:
      - uses: actions/checkout@8ade135a41bc03ea155e62e844d188df1ea18608 # v4.1.0
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run build
      - run: npx vercel deploy --prod --token=${{ secrets.VERCEL_TOKEN }}
      - name: Smoke test
        run: npx playwright test --grep @smoke
        env: { BASE_URL: https://app.example.com }
```

**Recovering common Git mistakes:**

```bash
# Committed to the wrong branch
git switch correct-branch && git cherry-pick <sha>
git switch wrong-branch && git reset --hard HEAD~1

# Need to undo a public commit
git revert <sha>                       # never reset a pushed branch others use

# Accidentally deleted a branch
git reflog                             # find the sha
git switch -c recovered <sha>

# Amend the last commit message (only if not pushed)
git commit --amend

# Find which commit broke a test
git bisect start
git bisect bad HEAD
git bisect good v1.2.0
git bisect run npm test -- path/to/test   # fully automatic
```

---

## Production Example

**GitHub's own engineering** popularized GitHub Flow and ship-to-production-from-a-PR. Their
public writing on deployment (ChatOps, deploy trains, and progressive rollout) is a good model
for a high-frequency deploy culture.

**Google's Engineering Practices documentation** (`google.github.io/eng-practices/`) is the best
free writing on code review that exists. Two ideas worth adopting verbatim:

- **"Approve if it improves the codebase overall,"** not if it's perfect. Perfectionism blocks
  velocity without improving quality.
- **The reviewer's job is to look for the right things in the right order** — design and
  correctness first, style last (and automated).

**Vercel's preview deployments** established per-PR environments as a baseline expectation. The
practice of having a live URL on every PR changes how design and product participate in review.

**Shopify** and **Etsy** have both published extensively on continuous deployment at scale,
feature flags, and how to make a hundred deploys a day safe. Etsy's writing on "deploy is not
release" is the origin of much of the feature-flag discipline described here.

**Trunk Based Development (trunkbaseddevelopment.com)**, maintained by Paul Hammant, is the
canonical reference — including the honest discussion of what it requires (fast CI, good tests,
flags) rather than presenting it as free.

---

## Interview Notes

**Q: Git Flow vs trunk-based — which and why?**
Trunk-based for continuously-deployed web apps: short branches, frequent integration, flags for
incomplete work. Git Flow suits versioned software with parallel supported releases. Note that
Git Flow's author has publicly said it's not what he'd recommend for web apps.

**Q: Why Conventional Commits?**
Machine-readable history → automated changelogs and SemVer. Human-readable history → you can
find when behavior changed. It also forces you to name what a commit does, which surfaces commits
that do three unrelated things.

**Q: What makes a good code review?**
Fast (within hours), scoped (correctness and design first, style automated), and kind (questions
over demands, severity-prefixed comments). And the structural precondition: small PRs. Review
quality is mostly determined before the review starts.

**Q: How would you structure CI for a large frontend?**
Fail fast: static checks first (typecheck, lint, format — under 2 minutes), then parallel test
and build, then sharded E2E. Cache dependencies, cancel superseded runs, upload failure artifacts,
run affected-only in a monorepo.

**Q: How do you handle a database migration you might need to roll back?**
Expand/contract: add the new column, deploy code that writes both, backfill, deploy code that
reads new, drop the old column later. Every intermediate state must work with both the old and
new application version.

**Q: What are the security risks in GitHub Actions?**
Mutable action tags (pin to SHA), over-broad `permissions`, secrets exposed to `pull_request_target`
from forks, and untrusted fork code running with credentials. Plus committed secrets, which
require rotation — deletion from history is not remediation.

**Q: A test is flaky in CI. What do you do?**
Fix it, quarantine it, or delete it — but don't leave it retrying silently. Track retry rates. A
suite people don't trust is worse than no suite, because it trains the team to ignore red.

---

## Checklist

**Git**

- [ ] Trunk-based or GitHub Flow; branches < 2 days
- [ ] Conventional Commits enforced by commitlint
- [ ] `.env*` gitignored; `.env.example` committed
- [ ] No secrets in history (scanning enabled)
- [ ] Branch protection on `main` with required checks

**PRs**

- [ ] Under ~400 lines where possible
- [ ] Refactors separated from behavior changes
- [ ] Template with testing and a11y checkboxes
- [ ] CODEOWNERS on sensitive paths
- [ ] Reviewed within 4 business hours
- [ ] Comments severity-prefixed

**CI**

- [ ] Static checks first, under 2 minutes
- [ ] Jobs parallel; E2E sharded
- [ ] Dependencies cached
- [ ] `concurrency: cancel-in-progress`
- [ ] `npm ci`, not `npm install`
- [ ] Failure artifacts uploaded
- [ ] Actions pinned to SHAs
- [ ] Minimal `permissions:`
- [ ] Total PR feedback under 10 minutes

**CD**

- [ ] Preview deployment per PR
- [ ] Feature flags with owners and expiry
- [ ] Migrations backward-compatible
- [ ] Rollback path tested, not assumed
- [ ] Production deploys gated by environment protection
- [ ] Smoke tests after deploy

---

## References

**Practices**

- [Trunk Based Development](https://trunkbaseddevelopment.com/)
- [GitHub Flow](https://docs.github.com/en/get-started/using-github/github-flow)
- [Conventional Commits](https://www.conventionalcommits.org/)
- [Google Engineering Practices — Code Review](https://google.github.io/eng-practices/review/) ← the best free resource on review
- [Conventional Comments](https://conventionalcomments.org/) — the severity-prefix convention

**Tools**

- [commitlint](https://commitlint.js.org/) · [Husky](https://typicode.github.io/husky/) · [lint-staged](https://github.com/lint-staged/lint-staged)
- [changesets](https://github.com/changesets/changesets) · [release-please](https://github.com/googleapis/release-please)
- [Renovate](https://docs.renovatebot.com/) · [Dependabot](https://docs.github.com/en/code-security/dependabot)
- [Graphite](https://graphite.dev/) — stacked PRs

**CI/CD Security**

- [GitHub — Security hardening for Actions](https://docs.github.com/en/actions/security-guides/security-hardening-for-github-actions)
- [OpenSSF Scorecard](https://github.com/ossf/scorecard)
- [CodeQL](https://codeql.github.com/)

**Git**

- [Pro Git (free book)](https://git-scm.com/book/en/v2)
- [Oh Shit, Git!?!](https://ohshitgit.com/) — recovery recipes
- [git-filter-repo](https://github.com/newren/git-filter-repo)
