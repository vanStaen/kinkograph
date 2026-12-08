import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import prettier from "eslint-config-prettier";

export default tseslint.config(
  {
    ignores: ["build/**", "node_modules/**", "coverage/**"],
  },
  js.configs.recommended,

  // Backend (Node, plain ESM JavaScript)
  {
    files: ["server/**/*.js", "*.js", "*.cjs"],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  {
    files: ["*.cjs"],
    languageOptions: { sourceType: "commonjs" },
  },

  // Frontend (React + TypeScript)
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [tseslint.configs.recommended],
    plugins: {
      react,
      "react-hooks": reactHooks,
    },
    languageOptions: {
      globals: { ...globals.browser, process: "readonly" },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: { react: { version: "detect" } },
    rules: {
      ...react.configs.recommended.rules,
      ...react.configs["jsx-runtime"].rules,
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "react/prop-types": "off",
      "@typescript-eslint/no-unused-expressions": [
        "error",
        { allowShortCircuit: true, allowTernary: true },
      ],
      // The codebase is being migrated to TypeScript progressively.
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: [
      "src/tests/**/*.{ts,tsx}",
      "src/**/*.test.{ts,tsx}",
      "server/**/*.test.js",
      "jest.setup.js",
    ],
    languageOptions: {
      globals: { ...globals.jest },
    },
  },

  // Must be last: turns off rules that conflict with Prettier.
  prettier,
);
