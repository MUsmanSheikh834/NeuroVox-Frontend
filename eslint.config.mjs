import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier";

/**
 * ESLint 9 flat config. Next 16 dropped `next lint`, so `npm run lint` calls
 * the eslint CLI directly against this file.
 *
 * `prettier` goes last so its rule-disabling never fights the formatter.
 */
const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "build/**",
      "coverage/**",
      "test-results/**",
      "playwright-report/**",
      "next-env.d.ts",
      // Ships as-is to the browser; not part of the TypeScript program.
      "public/**",
    ],
  },
  ...coreWebVitals,
  ...typescript,
  prettier,
  {
    rules: {
      // An `any` silently disables every guarantee the rest of the config
      // buys, so it fails the build rather than adding to a warning pile
      // nobody reads. Reach for `unknown` plus a narrowing check instead.
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
];

export default config;
