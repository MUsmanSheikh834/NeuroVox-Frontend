# 09 — Testing

**Anchors:** `jest.config.ts` · `__tests__/test-utils.tsx` · `__tests__/unit/` ·
`__tests__/components/`

Jest + Testing Library. No Vitest, no Playwright, no Storybook — one runner, one set of
conventions, and a suite that runs in about seven seconds.

## What is tested, and why those things

Ten suites, 87 tests, split by what failure they prevent:

| Suite                             | Prevents                                                          |
| --------------------------------- | ----------------------------------------------------------------- |
| `unit/i18n-messages.test.ts`      | A key added to one locale and forgotten in the others             |
| `unit/api-errors.test.ts`         | The `kind` taxonomy drifting from what the client actually throws |
| `unit/auth-schemas.test.ts`       | A validation rule changing without anyone noticing                |
| `unit/auth-service.test.ts`       | A service calling the wrong endpoint or mis-parsing a response    |
| `unit/auth-store.test.ts`         | Session state transitions breaking                                |
| `unit/cookies.test.ts`            | Cookie flags regressing                                           |
| `unit/logger.test.ts`             | Log level handling                                                |
| `components/login-form.test.tsx`  | The form's submit and error paths                                 |
| `components/posts-table.test.tsx` | Rendering of fetched data                                         |
| `components/a11y.test.tsx`        | Mechanical accessibility violations                               |

The pattern: **test the seams and the invariants**, not the framework. Nothing here asserts that
React renders a prop.

## Two conventions that carry most of the value

### Render with the real providers

`renderWithProviders` (`test-utils.tsx:34`) wraps the component in `QueryClientProvider` and
`NextIntlClientProvider`. Bare `render()` is not enough: anything calling `useTranslations` throws
without the intl provider, and anything using a query or mutation throws without a query client.
Without a shared helper every test rebuilds the same wrapper slightly differently and they drift.

It uses **the real English catalogue**, not a stub (`test-utils.tsx:5`). So a test also fails when
a translation key is missing — which is the bug that actually happens.

Its test-only `QueryClient` sets `retry: false` and `gcTime: 0` (`test-utils.tsx:23`): retries turn
one deliberate failure into a multi-second timeout.

### Stub the network, not the module

This is the most consequential testing decision in the repo.

```ts
installFetchMock();                        // replaces global.fetch
fetchMock.mockResolvedValue(jsonResponse({ … }));
```

The alternative — `jest.mock("@/server-states/services/auth")` — asserts that a component called a
function, which is the least interesting thing about it. Replacing `fetch` keeps the **real client
in the path**, so URL building, headers, and zod parsing are all still under test, and a broken
`endpoints.ts` entry actually fails something (`test-utils.tsx:55-63`).

`installFetchMock()` defaults to **rejecting loudly** (`test-utils.tsx:72`). A test that forgets to
set a response says so immediately instead of hanging until the client's 15s timeout.

Use `jsonResponse(body, status)` to build responses the typed client will accept.

## Coverage is a ratchet, not a target

`coverageThreshold` (`jest.config.ts:61`) sits just below what the suite currently achieves, so the
build fails when coverage **drops**. That is the useful signal — an absolute target invites tests
written to raise a number.

The figures are low in absolute terms (statements 30, branches 22, functions 16, lines 31) because
most of the untested surface is the vendored `components/ui/` primitives, which are exercised
indirectly whenever a feature uses them.

**Raise these as you add suites. Never lower one to make a red build green** — that converts a real
regression signal into noise, permanently.

Layouts, `loading.tsx` and `opengraph-image.tsx` are excluded from collection (`jest.config.ts:46-48`):
they are exercised by the build, and counting them produces a number nobody trusts.

## Config details worth knowing

- **`transformIgnorePatterns`** (`jest.config.ts:30`) — next-intl and its `@formatjs` /
  `intl-messageformat` dependencies publish ESM only, so they must go through the transform instead
  of being skipped like the rest of `node_modules`. Miss one and the failure is an opaque
  "Unexpected token 'export'" pointing into `node_modules`.
- **`ts-jest` overrides the project tsconfig to CommonJS** (`jest.config.ts:16`) — Jest needs CJS
  while the project targets ESM for the bundler.
- **`testMatch` deliberately excludes `test-utils.tsx`** (`jest.config.ts:34`) — it is a helper, not
  a suite.
- **CSS imports are stubbed** through `__mocks__/style-mock.ts`.

## What to test when you add a feature

| You added                          | Write                                                             |
| ---------------------------------- | ----------------------------------------------------------------- |
| A zod schema                       | Boundary cases — the value just inside and just outside each rule |
| A service function                 | Correct endpoint, and a response that fails the schema            |
| A query/mutation hook              | Success path, and that `onSuccess` invalidates the right keys     |
| A form                             | Submit success, submit failure, and the error surfacing on-screen |
| A component with meaningful markup | An axe case — see [08](./08-accessibility.md)                     |
| A store                            | State transitions, not the setter implementations                 |
| A message key                      | Nothing — the parity test already covers it                       |

**Assert what the user experiences.** Query by role and label, not by test id or class name. A test
that breaks when you rename a `div` is a maintenance cost with no signal.

## Anti-patterns

| Pattern                             | What goes wrong                                                        |
| ----------------------------------- | ---------------------------------------------------------------------- |
| `jest.mock` on the service module   | Asserts a function was called; the client, URL and parsing go untested |
| Bare `render()`                     | Throws on any translated or query-using component                      |
| Stubbed message catalogue           | Missing-key bugs pass                                                  |
| Lowering a coverage threshold       | Silences the regression signal permanently                             |
| Querying by test id or class        | Breaks on refactors that change nothing a user sees                    |
| Retries left on in tests            | One deliberate failure becomes a multi-second timeout                  |
| Snapshotting a whole component tree | Fails on every change; gets regenerated without being read             |
| Testing that a prop reaches a child | Tests React, not the code                                              |

## Cost & when to revisit

**The cost is that there is no end-to-end layer.** Nothing exercises the middleware, real
navigation, or the server/client boundary — `npm run build` is the only gate that catches a
`"use client"` mistake. That is a deliberate tradeoff for a starter, and it is the first gap to
close for an app carrying real data.

**Revisit if** you add Playwright: the auth flow (`/login → /otp → /reset`) is the highest-value
first spec, because `FLOW_ROUTES` in `proxy.ts` is currently covered by nothing.

**Revisit if** the suite passes 30 seconds. At that point the jsdom-everything default stops paying
for itself and it is worth splitting node-environment unit tests from jsdom component tests.

## Checklist

- [ ] Component tests use `renderWithProviders`
- [ ] Network stubbed with `installFetchMock` / `jsonResponse` — not `jest.mock` on the service
- [ ] Queries use role and label, not test ids
- [ ] New schema, service, hook or form has a matching suite
- [ ] New structural component has an axe case
- [ ] Coverage thresholds unchanged or raised, never lowered
- [ ] `npm run test:coverage` green before opening a PR
