import type { Config } from "jest";

const config: Config = {
  testEnvironment: "jsdom",
  roots: ["<rootDir>"],
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
    "\\.(css|less|sass|scss)$": "<rootDir>/__mocks__/style-mock.ts",
  },
  transform: {
    // Jest needs CommonJS; the project tsconfig targets ESM for the bundler.
    "^.+\\.[jt]sx?$": [
      "ts-jest",
      {
        tsconfig: {
          module: "commonjs",
          moduleResolution: "node",
          allowJs: true,
          esModuleInterop: true,
          jsx: "react-jsx",
        },
      },
    ],
  },
  // next-intl and its `@formatjs`/`intl-messageformat` dependencies publish ESM
  // only, so they must go through the transform above instead of being skipped
  // like the rest of node_modules. Miss one and the failure is an opaque
  // "Unexpected token 'export'" pointing at node_modules.
  transformIgnorePatterns: [
    "/node_modules/(?!(next-intl|use-intl|@formatjs|intl-messageformat|intl-messageformat-parser)/)",
  ],
  // `test-utils.tsx` deliberately does not match — it is a helper, not a suite.
  testMatch: ["<rootDir>/__tests__/**/?(*.)+(spec|test).[jt]s?(x)"],

  collectCoverageFrom: [
    "app/**/*.{ts,tsx}",
    "components/**/*.{ts,tsx}",
    "hooks/**/*.{ts,tsx}",
    "lib/**/*.{ts,tsx}",
    "server-states/**/*.{ts,tsx}",
    "i18n/**/*.ts",
    // Layouts, loading states and generated metadata are exercised by the build
    // and by end-to-end tests, not by unit tests; counting them only produces a
    // number nobody trusts.
    "!**/layout.tsx",
    "!**/loading.tsx",
    "!**/opengraph-image.tsx",
    "!**/*.d.ts",
  ],
  /**
   * A ratchet, not a target.
   *
   * These sit just below what the suite currently achieves, so the build fails
   * if coverage *drops* — which is the useful signal. They are low in absolute
   * terms because most of the untested surface is the vendored shadcn
   * primitives in `components/ui`, which are covered indirectly when a feature
   * uses them. Raise these numbers as you add suites; do not lower them to make
   * a red build green.
   */
  coverageThreshold: {
    global: {
      statements: 30,
      branches: 22,
      functions: 16,
      lines: 31,
    },
  },
};

export default config;
