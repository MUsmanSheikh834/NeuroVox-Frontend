# 10 — Testing

> A testing philosophy that produces confidence rather than coverage numbers, and the tooling
> that supports it in 2026.

**Status:** Verified July 2026. This repository currently uses **Jest 30 + Testing Library**.
Storybook, Playwright, and Vitest were removed — the sections below describe them as options,
not as things this repo has.

---

## Overview

**The governing principle, from Kent C. Dodds:**

> _The more your tests resemble the way your software is used, the more confidence they can give
> you._

This single sentence resolves most testing arguments. It's why we query by role and label rather
than by test ID, why we don't test implementation details, and why a handful of integration tests
beats hundreds of shallow unit tests.

**The Testing Trophy** (Dodds) has largely replaced the Testing Pyramid for frontend work:

```
        ╱────────╲     E2E          — few. Slow, expensive, highest confidence
       ╱──────────╲
      ╱ Integration ╲  INTEGRATION  — MOST of your tests. Best confidence-to-cost ratio
     ╱──────────────╲
    ╱      Unit      ╲ Unit         — pure logic, utilities, complex algorithms
   ╱──────────────────╲
  ╱      Static        ╲ Static     — TypeScript + ESLint. Free, instant, catches a real class of bugs
 ╱______________________╲
```

**Why the shape changed:** in backend systems, units are meaningfully independent, so the pyramid
makes sense. In frontend, a component in isolation with everything mocked tests almost nothing —
the bugs live in the _integration_ between components, state, and the network. A test that mounts
a real feature with a mocked network gives you far more confidence per line than a shallow-rendered
component with mocked children.

**The other principle worth internalizing:**

> _Test behavior, not implementation._

If a refactor that changes no user-visible behavior breaks your tests, your tests are testing the
wrong thing. Those tests cost you — they make refactoring expensive, which is exactly backwards.

---

## Core Concepts

### 1. The Test Types and What Each Is For

| Type                  | Scope                                                  | Speed     | Use for                                                             |
| --------------------- | ------------------------------------------------------ | --------- | ------------------------------------------------------------------- |
| **Static**            | Whole codebase                                         | Instant   | Types, lint rules, dead code, unused deps                           |
| **Unit**              | One function/module                                    | ~1ms      | Pure logic: date math, formatters, reducers, validators, algorithms |
| **Component**         | One component + children                               | ~10–50ms  | Rendering, interaction, a11y, conditional UI                        |
| **Integration**       | A feature: several components + state + mocked network | ~50–300ms | **The bulk of your suite.** User flows within a page                |
| **E2E**               | Real browser, real (or seeded) backend                 | ~2–30s    | Critical paths: signup, checkout, core workflow                     |
| **Visual regression** | Rendered pixels                                        | ~1–5s     | Design system, cross-browser layout                                 |
| **Contract**          | API boundary                                           | Fast      | Preventing frontend/backend drift                                   |

**What to E2E and what not to.** E2E tests are expensive to write, slow to run, and flaky by
nature. Reserve them for flows where failure is unacceptable:

- Sign up / log in / log out
- Checkout / payment
- The one workflow your product exists for
- Anything with a compliance requirement

**Do not E2E:** form validation messages, empty states, every permutation of a dropdown. Those
are integration tests.

**A useful ratio for a typical product app:** roughly 70% integration/component, 20% unit, 10%
E2E — but treat that as a description, not a target. The right number is "enough that you can
deploy on a Friday."

---

### 2. Tooling Decisions

**Test runner: Vitest vs Jest**

|              | Vitest ✅                                            | Jest 🟡                                      |
| ------------ | ---------------------------------------------------- | -------------------------------------------- |
| Speed        | Significantly faster (esbuild transform, native ESM) | Slower; needs `ts-jest`/babel transform      |
| ESM          | Native                                               | Long-standing friction                       |
| Config       | Shares your Vite config                              | Separate config, separate transform pipeline |
| API          | Jest-compatible (`describe`/`it`/`expect`)           | The original                                 |
| Ecosystem    | Very mature by 2026                                  | Largest, but shrinking share                 |
| Browser mode | ✅ Real browser via Playwright                       | ❌                                           |
| Watch mode   | Excellent, HMR-like                                  | Good                                         |

**Recommendation:** **Vitest for new projects.** For existing Jest suites, migration is usually
mechanical (the APIs are near-identical) but not free — budget it as a deliberate task, not a
drive-by. Jest 30 is still actively maintained and perfectly fine; the argument for switching is
speed and ESM ergonomics, not correctness.

> **For this repository:** Jest 30 is configured and `@storybook/addon-vitest` already pulls in
> Vitest 3. Running two runners is a real maintenance cost. Consolidating on Vitest would
> simplify config and speed up CI — a worthwhile cleanup, not an emergency.

**E2E: Playwright vs Cypress**

|                          | Playwright ✅                                           | Cypress 🟡                               |
| ------------------------ | ------------------------------------------------------- | ---------------------------------------- |
| Browsers                 | Chromium, Firefox, WebKit                               | Chromium, Firefox, WebKit (experimental) |
| Architecture             | Out-of-process (CDP)                                    | In-browser (same run loop as your app)   |
| Parallelism              | Free, built-in                                          | Paid (Cypress Cloud) for orchestration   |
| Multi-tab / multi-origin | ✅ Native                                               | ⚠️ Limited                               |
| Auto-waiting             | ✅ Excellent                                            | ✅ Good                                  |
| Debugging                | Trace Viewer (time-travel with DOM snapshots + network) | Excellent interactive runner             |
| Codegen                  | ✅ `playwright codegen`                                 | Studio (paid tiers)                      |
| API testing              | ✅ Built in                                             | Via plugin                               |

**Recommendation:** **Playwright** for new work. It won on architecture — running out-of-process
means it can handle multiple tabs, origins, and downloads natively, and the Trace Viewer is the
best E2E debugging experience available. Cypress remains a good tool with a devoted following;
its interactive runner is genuinely nicer for authoring.

**Component testing: React Testing Library** ✅ — effectively unchallenged. Enzyme ⛔ is dead (it
never supported hooks properly and has no React 18+ support).

**Network mocking: MSW (Mock Service Worker)** ✅ — intercepts at the network layer (Service
Worker in the browser, interceptors in Node), so your app's actual fetch code runs. This is
strictly better than mocking `fetch` or your API client, because you're testing the real code
path. Same handlers work in tests, Storybook, and local development.

---

### 3. React Testing Library — using it correctly

**The query priority** (RTL's own guidance — follow it, it's not arbitrary):

```
1. getByRole            ← ALWAYS prefer. Tests the accessibility tree, which is what AT sees
2. getByLabelText       ← form fields
3. getByPlaceholderText ← only when there's no label (which is itself a bug)
4. getByText            ← non-interactive content
5. getByDisplayValue
6. getByAltText
7. getByTitle
8. getByTestId          ← LAST RESORT. Invisible to users, tests nothing about accessibility
```

**Why `getByRole` matters beyond ergonomics:** if `getByRole('button', { name: 'Save' })` fails,
your button is either not a button or has no accessible name. The query failing _is_ an
accessibility bug report. `getByTestId` would have passed and told you nothing.

```tsx
// ❌ Testing implementation — breaks on any refactor, tells you nothing about UX
expect(wrapper.find("SubmitButton").prop("disabled")).toBe(true);
expect(useStore.getState().isLoading).toBe(true);

// ✅ Testing behavior — survives refactors, matches what a user experiences
expect(screen.getByRole("button", { name: /save/i })).toBeDisabled();
expect(await screen.findByText(/saved successfully/i)).toBeVisible();
```

**`getBy` vs `queryBy` vs `findBy`:**

| Prefix    | Returns            | Throws if not found    | Async  |
| --------- | ------------------ | ---------------------- | ------ |
| `getBy`   | Element            | ✅ Yes                 | No     |
| `queryBy` | Element or `null`  | ❌ No                  | No     |
| `findBy`  | Promise\<Element\> | ✅ Yes (after timeout) | ✅ Yes |

Use `queryBy` **only** for asserting absence (`expect(queryByText(...)).not.toBeInTheDocument()`).
Use `findBy` for anything that appears asynchronously — never `waitFor` + `getBy`.

**`userEvent` over `fireEvent`** ✅ — `userEvent` simulates the full sequence a real user
generates (pointerdown, mousedown, focus, keydown, keypress, input, keyup, click), which catches
bugs `fireEvent.click` misses entirely:

```tsx
const user = userEvent.setup(); // ← call setup() once per test, before render
await user.click(screen.getByRole("button"));
await user.type(screen.getByLabelText("Email"), "a@b.com");
await user.keyboard("{Escape}");
await user.tab(); // test keyboard navigation!
```

---

### 4. What to Test and What Not To

**Test:**

- ✅ User-visible behavior: what renders, what happens on interaction
- ✅ Conditional rendering (loading / empty / error / success)
- ✅ Form validation and submission, including the error path
- ✅ Accessibility: roles, names, keyboard operation, focus movement
- ✅ Business logic: calculations, transformations, state machines
- ✅ Edge cases: empty arrays, `null`, very long strings, boundary values
- ✅ Error handling: what the user sees when the network fails
- ✅ Anything that has broken before (regression tests are the highest-value tests you will write)

**Don't test:**

- ⛔ Implementation details: internal state, private methods, hook call order
- ⛔ Third-party library behavior — React works; Radix works; don't re-test them
- ⛔ Static markup with no logic ("renders a div")
- ⛔ Exact CSS class names (unless the class _is_ the behavior, e.g. a visibility toggle)
- ⛔ Snapshot tests of large trees (see below)

**Snapshot tests** ⚠️ — the classic anti-pattern. A 400-line snapshot is never actually reviewed;
reviewers just run `-u` and approve. They break on every unrelated change and catch essentially
nothing. **Inline snapshots of small, meaningful values** (`toMatchInlineSnapshot()` on a parsed
result, an error message, a generated query) are genuinely useful. Full-component snapshots are
not.

**Coverage** ⚠️ — a diagnostic, not a target. 100% coverage with assertion-free tests is worse
than 60% with good ones, because it creates false confidence. Useful applications of coverage:

- Find _untested files_ (coverage 0% is a real signal).
- Enforce a floor on new code (`--changed` coverage) rather than a global percentage.
- Do NOT set a global 90% gate; it produces tests written to satisfy the gate.

---

### 5. Mocking

**Mock at the boundary, not internally.** The more you mock, the less you're testing.

```tsx
// ❌ Mocking your own module — now you're testing the mock
vi.mock("@/lib/api", () => ({ getUser: vi.fn(() => mockUser) }));

// ✅ Mock the network — your real fetch code, error handling, and parsing all still run
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

const server = setupServer(
  http.get("/api/users/:id", ({ params }) => HttpResponse.json({ id: params.id, name: "Ada" }))
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" })); // ← catch unmocked requests
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// Per-test override for error paths
test("shows an error when the request fails", async () => {
  server.use(http.get("/api/users/:id", () => HttpResponse.json({}, { status: 500 })));
  render(<UserProfile id="1" />);
  expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't load/i);
});
```

**What to mock:**

- ✅ Network (MSW)
- ✅ Time (`vi.useFakeTimers()`) — but remember to `advanceTimersByTime` and restore
- ✅ Randomness — inject a seed or a generator
- ✅ Browser APIs unavailable in jsdom: `IntersectionObserver`, `ResizeObserver`,
  `matchMedia`, `scrollTo`
- ⚠️ Third-party SDKs (Stripe, analytics) — mock at their boundary
- ⛔ Your own components, hooks, or modules — if you need to, the design is too coupled

**Test data: use factories, not fixtures.**

```ts
// A factory makes the RELEVANT field explicit and everything else irrelevant
export const makeUser = (overrides: Partial<User> = {}): User => ({
  id: crypto.randomUUID(),
  name: "Test User",
  email: "test@example.com",
  role: "user",
  createdAt: new Date("2026-01-01"),
  ...overrides,
});

// The test reads as: "when the user is an admin, ..."
const admin = makeUser({ role: "admin" });
```

Shared fixture objects couple tests to each other — changing one field to fix one test breaks
three others.

---

### 6. Playwright — E2E that isn't flaky

**Flakiness is the reason teams abandon E2E.** These practices eliminate most of it:

```ts
import { test, expect } from "@playwright/test";

test("user can complete checkout", async ({ page }) => {
  await page.goto("/cart");

  // ✅ Role-based locators — same philosophy as RTL, and they auto-wait
  await page.getByRole("button", { name: "Checkout" }).click();
  await page.getByLabel("Card number").fill("4242424242424242");
  await page.getByRole("button", { name: "Pay" }).click();

  // ✅ Web-first assertions auto-retry until timeout — no manual waits needed
  await expect(page.getByRole("heading", { name: "Order confirmed" })).toBeVisible();
  await expect(page).toHaveURL(/\/orders\/\w+/);
});
```

**The anti-flake rules:**

- ⛔ **Never `waitForTimeout`.** A hardcoded sleep is either too short (flaky) or too long (slow).
  It's always the wrong answer.
- ✅ Use web-first assertions (`await expect(locator).toBeVisible()`) — they retry automatically.
- ✅ Use role/label locators, not CSS selectors. CSS selectors break on every restyle.
- ✅ Make tests independent — each creates its own data, no shared state, any order, parallel-safe.
- ✅ Seed data via API, not through the UI. Don't click through signup to test checkout.
- ✅ Reuse authentication state via `storageState` — logging in per test is slow and pointless.
- ✅ Control external services: mock them, or use their sandbox with deterministic test data.
- ✅ Enable retries in CI only (`retries: process.env.CI ? 2 : 0`) and **track** which tests
  retry — a test that passes on retry is a flaky test, not a passing test.

**Auth setup pattern:**

```ts
// auth.setup.ts — runs once, saves state
setup("authenticate", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(process.env.TEST_EMAIL!);
  await page.getByLabel("Password").fill(process.env.TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.context().storageState({ path: "playwright/.auth/user.json" });
});

// playwright.config.ts
projects: [
  { name: "setup", testMatch: /auth\.setup\.ts/ },
  {
    name: "chromium",
    use: { ...devices["Desktop Chrome"], storageState: "playwright/.auth/user.json" },
    dependencies: ["setup"],
  },
];
```

**Trace Viewer** is Playwright's best feature. `trace: 'on-first-retry'` records a full
time-travel debug session — DOM snapshots, network, console, source — for exactly the runs that
failed. It turns "it fails in CI but not locally" from a day of work into five minutes.

---

### 7. Accessibility Testing

Automated a11y tools catch roughly **30–40%** of WCAG issues. They're necessary and insufficient.

```ts
// Component-level, with vitest-axe / jest-axe
import { axe } from 'vitest-axe';
test('has no detectable a11y violations', async () => {
  const { container } = render(<Form />);
  expect(await axe(container)).toHaveNoViolations();
});

// E2E, with @axe-core/playwright
import AxeBuilder from '@axe-core/playwright';
test('page is accessible', async ({ page }) => {
  await page.goto('/checkout');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
    .analyze();
  expect(results.violations).toEqual([]);
});
```

**What automation cannot check** — these need manual testing:

- Whether alt text is _meaningful_ (it can only check that it exists)
- Whether focus order is _logical_
- Whether the reading order matches the visual order
- Whether an error message is _understandable_
- Whether a keyboard user can actually complete the task
- Whether a screen reader announcement makes sense in context

**Do this manually, every sprint:** unplug the mouse and complete your primary user flow. Then do
it with VoiceOver or NVDA. Ten minutes of this finds more than any automated run.

---

### 8. Visual Regression Testing

**Playwright screenshots** (free, self-hosted):

```ts
await expect(page).toHaveScreenshot("dashboard.png", {
  maxDiffPixelRatio: 0.01,
  mask: [page.getByTestId("timestamp")], // mask non-deterministic regions
  animations: "disabled",
});
```

**Chromatic** ✅ (this repo has `@chromatic-com/storybook`) — hosted visual regression built on
Storybook. Reviews every story across browsers/viewports, with a UI for approving intentional
changes. Worth the cost for a design system; overkill for a small app.

**Alternatives:** Percy, Applitools (AI-based diffing, better at ignoring irrelevant changes).

**The flakiness sources to control:** fonts (wait for `document.fonts.ready`), animations
(disable them), dates/times (freeze), random data (seed), and image loading (wait for it).
Without controlling these, visual tests will fail constantly and get disabled.

---

## Best Practices

- ✅ Test behavior, not implementation.
- ✅ `getByRole` first; `getByTestId` last.
- ✅ `userEvent`, not `fireEvent`.
- ✅ MSW at the network boundary; don't mock your own modules.
- ✅ Factories with overrides, not shared fixtures.
- ✅ Each test independent and parallel-safe.
- ✅ `findBy` for async, never `waitFor` + `getBy`.
- ✅ Test the error and empty paths, not just the happy path.
- ✅ Write a regression test for every bug you fix.
- ✅ Playwright with role locators, web-first assertions, and traces on retry.
- ✅ Automated a11y checks plus a manual keyboard/screen-reader pass.
- ✅ Fast feedback: unit/component on every save, E2E on PR.

---

## Anti-patterns

| Anti-pattern                                     | Why                                         | Instead                                        |
| ------------------------------------------------ | ------------------------------------------- | ---------------------------------------------- |
| ⛔ Testing internal state                        | Breaks on refactor, proves nothing about UX | Assert rendered output                         |
| ⛔ `waitForTimeout` / `sleep`                    | Flaky or slow, always                       | Auto-retrying assertions                       |
| ⛔ Large snapshot tests                          | Never reviewed, break constantly            | Targeted assertions / small inline snapshots   |
| ⛔ Mocking your own modules                      | Testing the mock                            | MSW at the boundary                            |
| ⛔ Shared mutable state between tests            | Order-dependent, non-parallelizable         | Independent setup per test                     |
| ⛔ Coverage percentage as a goal                 | Produces assertion-free tests               | Coverage as a diagnostic                       |
| ⛔ E2E for everything                            | Slow, flaky, expensive to maintain          | Integration tests; E2E for critical paths only |
| ⚠️ `getByTestId` as the default                  | Tests nothing about accessibility           | `getByRole`                                    |
| ⚠️ `fireEvent`                                   | Misses the real event sequence              | `userEvent`                                    |
| ⚠️ Only testing the happy path                   | Users find the error paths                  | Test error, empty, loading                     |
| ⚠️ Tests that duplicate the implementation       | Restating the code isn't verifying it       | Assert observable outcomes                     |
| ⚠️ Ignoring flaky tests / auto-retrying silently | Erodes trust until nobody reads CI          | Fix or delete; track retry rates               |

---

## Architecture

```
src/
  features/checkout/
    checkout-form.tsx
    checkout-form.test.tsx      ← colocated: easy to find, deleted with the feature
    checkout-form.stories.tsx
    lib/calculate-total.ts
    lib/calculate-total.test.ts
e2e/
  auth.setup.ts
  checkout.spec.ts
  fixtures/
test/
  setup.ts                      ← global setup: jest-dom, MSW server, browser API mocks
  msw/
    handlers.ts                 ← shared handlers; also used by Storybook and dev
  factories/
    user.ts
```

**Colocate unit and component tests** with the code. Separate directories for E2E (they test the
system, not a module) and shared infrastructure.

**CI pipeline shape:**

```yaml
jobs:
  static: # ~30s — typecheck + lint. Fail fast.
  unit: # ~1min — vitest run --coverage, sharded if large
  e2e: # ~5min — playwright, sharded across N runners
  visual: # Chromatic, on PRs touching the design system
```

Run static analysis first — it's the cheapest and catches the most per second.

**Test naming that reads as documentation:**

```ts
describe('CheckoutForm', () => {
  it('shows a validation error when the card number is invalid', ...);
  it('disables the submit button while the payment is processing', ...);
  it('preserves entered values when submission fails', ...);
});
```

Not `it('works')`, not `it('test 1')`.

---

## Performance

**Test suite speed is a feature.** A suite that takes 20 minutes doesn't get run; a suite that
takes 20 seconds gets run constantly.

- ✅ Vitest's default parallel workers; `--pool=threads` for CPU-bound suites.
- ✅ Shard E2E across CI runners: `--shard=1/4`.
- ✅ `test.concurrent` for independent async tests within a file.
- ✅ Seed data via API/DB, never through the UI.
- ✅ Reuse auth state via `storageState`.
- ✅ Only run affected tests locally (`vitest related`, `--changed`).
- ⚠️ jsdom is slow for large trees. Vitest browser mode (real Chromium via Playwright) is
  sometimes _faster_ and always more accurate.
- ⚠️ Watch for `beforeEach` doing expensive setup that could be `beforeAll`.

**Target numbers:**

| Suite            | Healthy  | Investigate |
| ---------------- | -------- | ----------- |
| Unit + component | < 60s    | > 3 min     |
| E2E (sharded)    | < 5 min  | > 15 min    |
| Full CI          | < 10 min | > 20 min    |

---

## Security

- ✅ **Test authorization explicitly.** Write tests that assert user A _cannot_ access user B's
  data. This is the most valuable security test you can write and the one most often missing.
- ✅ **Test the XSS path.** Render a component with `<script>alert(1)</script>` as input and
  assert it's escaped.
- ✅ **Never use real credentials or production data in tests.** Test accounts, seeded data, and
  a separate environment.
- ✅ **Scrub secrets from test output and CI logs.** Playwright traces capture network requests —
  including headers.
- ⚠️ **Don't commit `.auth/` state files.** Gitignore them.
- ⚠️ **Sanitize test data** — using real customer data in a test fixture is a data-protection
  violation, not a shortcut.

---

## Examples

**A complete integration test — the shape most of your tests should have:**

```tsx
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import { CheckoutForm } from "./checkout-form";
import { makeCart } from "@/test/factories/cart";

function renderCheckout(cart = makeCart()) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    user: userEvent.setup(),
    ...render(
      <QueryClientProvider client={qc}>
        <CheckoutForm cart={cart} />
      </QueryClientProvider>
    ),
  };
}

describe("CheckoutForm", () => {
  it("submits the order and shows a confirmation", async () => {
    const { user } = renderCheckout();

    await user.type(screen.getByLabelText(/card number/i), "4242424242424242");
    await user.type(screen.getByLabelText(/expiry/i), "12/30");
    await user.click(screen.getByRole("button", { name: /pay/i }));

    expect(await screen.findByRole("heading", { name: /order confirmed/i })).toBeVisible();
  });

  it("shows a field error for an invalid card and keeps the entered values", async () => {
    const { user } = renderCheckout();

    await user.type(screen.getByLabelText(/card number/i), "1234");
    await user.click(screen.getByRole("button", { name: /pay/i }));

    const error = await screen.findByRole("alert");
    expect(error).toHaveTextContent(/invalid card number/i);
    // Regression guard: don't clear the user's input on error
    expect(screen.getByLabelText(/card number/i)).toHaveValue("1234");
  });

  it("surfaces a retryable error when the payment API fails", async () => {
    server.use(http.post("/api/checkout", () => HttpResponse.json({}, { status: 500 })));
    const { user } = renderCheckout();

    await user.type(screen.getByLabelText(/card number/i), "4242424242424242");
    await user.click(screen.getByRole("button", { name: /pay/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/something went wrong/i);
    expect(screen.getByRole("button", { name: /try again/i })).toBeEnabled();
  });

  it("is operable by keyboard alone", async () => {
    const { user } = renderCheckout();
    await user.tab();
    expect(screen.getByLabelText(/card number/i)).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText(/expiry/i)).toHaveFocus();
  });
});
```

**Global test setup:**

```ts
// test/setup.ts
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeAll, afterAll, vi } from "vitest";
import { server } from "./msw/server";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.clearAllMocks();
});
afterAll(() => server.close());

// jsdom doesn't implement these — every React app needs them mocked
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
global.IntersectionObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as never;
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn().mockImplementation((q) => ({
    matches: false,
    media: q,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});
```

---

## Production Example

**Kent C. Dodds' Testing JavaScript / Epic React** is the origin of the Testing Trophy and the
"test behavior not implementation" framing that RTL encodes. RTL's query priority list is a direct
expression of that philosophy — it's not a style preference, it's the philosophy made executable.

**Playwright's own test suite** (`microsoft/playwright`) is worth reading as a reference for
E2E structure at scale — fixtures, projects, sharding, and how they handle the inherently flaky
parts.

**Cal.com** and **Supabase** both run substantial Playwright suites in public CI. Reading their
`e2e/` directories shows realistic tradeoffs: how much they E2E vs integration-test, how they seed
data, and how they handle auth.

**TanStack** libraries maintain very high test coverage with Vitest and are a good model for
testing library code (as opposed to application code) — property-based edge cases, type-level
tests, and API-contract tests.

**Storybook + Chromatic** (not installed here) is the mainstream design-system testing stack: a
story is simultaneously documentation, a visual regression baseline, and — with
`@storybook/addon-vitest` — an interaction test.

---

## Interview Notes

**Q: What's your testing philosophy?**
Confidence, not coverage. Test behavior at the level the user experiences it. Most tests should be
integration-level with the network mocked. E2E for critical paths only. Static analysis first
because it's free.

**Q: Why is `getByTestId` discouraged?**
It's invisible to users and to assistive technology, so it verifies nothing about whether the UI
is usable. `getByRole` failing is itself an accessibility bug report.

**Q: Testing Pyramid vs Testing Trophy?**
The pyramid assumes independent units, which fits backends. Frontend bugs live in integration —
component + state + network. The trophy weights integration heaviest and adds static analysis as
a base, because TypeScript and ESLint catch a real class of bugs for free.

**Q: How do you deal with flaky tests?**
Never `waitForTimeout`; use auto-retrying assertions; make tests independent; seed data via API;
control time and randomness. Track retry rates — a test that passes on retry is flaky, not
passing. Fix or delete; a flaky test that's ignored is worse than no test.

**Q: What would you mock and what wouldn't you?**
Mock the network (MSW), time, randomness, and unavailable browser APIs. Don't mock your own
components, hooks, or modules — every mock reduces what you're actually testing.

**Q: How much coverage is enough?**
Coverage is a diagnostic, not a goal. Useful for finding _untested files_. A 90% global gate
produces tests written to satisfy the gate. Better: coverage on changed lines, plus a
"could we deploy on Friday?" gut check.

**Q: How do you test accessibility?**
Automated axe checks (catches ~30–40%), plus RTL role-based queries (which fail if the a11y tree
is wrong), plus manual keyboard-only and screen-reader passes on primary flows.

---

## Checklist

**Philosophy**

- [ ] Tests assert user-visible behavior
- [ ] No tests break on a behavior-preserving refactor
- [ ] Error, empty, and loading paths tested
- [ ] Every fixed bug has a regression test

**Component tests**

- [ ] `getByRole` used first
- [ ] `userEvent` not `fireEvent`
- [ ] `findBy` for async
- [ ] No implementation details asserted
- [ ] Keyboard operation tested
- [ ] axe check on key components

**Mocking**

- [ ] MSW at the network boundary
- [ ] `onUnhandledRequest: 'error'` set
- [ ] Factories, not shared fixtures
- [ ] Own modules not mocked

**E2E**

- [ ] Critical paths only
- [ ] Role/label locators
- [ ] Web-first assertions; zero `waitForTimeout`
- [ ] Tests independent and parallel-safe
- [ ] Data seeded via API
- [ ] Auth state reused via `storageState`
- [ ] Traces enabled on retry
- [ ] Retry rates tracked

**CI**

- [ ] Static analysis runs first and fails fast
- [ ] Suites sharded; total runtime under ~10 min
- [ ] No real credentials or production data
- [ ] Auth state files gitignored

---

## References

**Philosophy**

- [Kent C. Dodds — The Testing Trophy](https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications)
- [Kent C. Dodds — Testing Implementation Details](https://kentcdodds.com/blog/testing-implementation-details)
- [Kent C. Dodds — Write tests. Not too many. Mostly integration.](https://kentcdodds.com/blog/write-tests)
- [Kent C. Dodds — Common mistakes with React Testing Library](https://kentcdodds.com/blog/common-mistakes-with-react-testing-library)

**Tools**

- [Vitest](https://vitest.dev/) · [Jest](https://jestjs.io/)
- [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/) · [Query priority](https://testing-library.com/docs/queries/about#priority)
- [Playwright](https://playwright.dev/) · [Best practices](https://playwright.dev/docs/best-practices) · [Trace Viewer](https://playwright.dev/docs/trace-viewer)
- [MSW](https://mswjs.io/)
- [axe-core](https://github.com/dequelabs/axe-core) · [`@axe-core/playwright`](https://playwright.dev/docs/accessibility-testing)
- [Storybook Test](https://storybook.js.org/docs/writing-tests) · [Chromatic](https://www.chromatic.com/)
