import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier";

/**
 * ESLint 9 flat config. Next 16 dropped `next lint`, so `npm run lint` calls
 * the eslint CLI directly against this file.
 *
 * `prettier` goes last so its rule-disabling never fights the formatter.
 */
export default [
  {
    ignores: [".next/**", "node_modules/**", "build/**", "next-env.d.ts"],
  },
  ...coreWebVitals,
  ...typescript,
  prettier,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
];
