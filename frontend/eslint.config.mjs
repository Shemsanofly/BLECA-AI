import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  {
    // These rules arrived with eslint-plugin-react-hooks 7 (bundled in eslint-config-next 16).
    // They check code against what the React Compiler needs, which this app does not use.
    // The long-standing hook rules (rules-of-hooks, exhaustive-deps) stay on.
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs": "off",
      "react-hooks/purity": "off",
      "react-hooks/preserve-manual-memoization": "off",
    },
  },
  {
    // Playwright fixtures receive a callback named `use`; it is not a React hook.
    files: ["e2e/**"],
    rules: { "react-hooks/rules-of-hooks": "off" },
  },
  // Build output and generated files. The offline demo builds into .next-demo.
  globalIgnores([".next/**", ".next-demo/**", "out/**", "build/**", "next-env.d.ts", "playwright-report/**", "test-results/**"]),
]);
