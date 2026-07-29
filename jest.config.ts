import type { Config } from "jest";

const config: Config = {
  testEnvironment: "jsdom",
  roots: ["<rootDir>"],
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
    "\\.(css|less|sass|scss)$": "<rootDir>/__mocks__/styleMock.ts",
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
  // next-intl publishes ESM only, so it must go through the transform above
  // instead of being skipped like the rest of node_modules.
  transformIgnorePatterns: ["/node_modules/(?!(next-intl|use-intl)/)"],
  testMatch: ["<rootDir>/__tests__/**/?(*.)+(spec|test).[jt]s?(x)"],
};

export default config;
