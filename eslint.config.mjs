import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      // Pre-existing issues in the codebase — tracked as warnings, not build-blockers
      "react-hooks/immutability": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/exhaustive-deps": "warn",
      "@typescript-eslint/no-unused-vars": "warn",
      // Function declarations are hoisted; only flag variables used too early.
      "no-use-before-define": ["warn", { functions: false }],
      "@typescript-eslint/no-use-before-define": ["warn", { functions: false }],
      "@next/next/no-img-element": "warn",
    },
  },
]);

export default eslintConfig;
