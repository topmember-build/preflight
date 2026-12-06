import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // These effects synchronise React state with external systems (URL params,
      // network fetches, injected wallet providers). The React compiler rule is
      // advisory here; the fetch effects are intentionally keyed to their inputs.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Vendored third-party encoder, not project source.
    "demo/vendor-mp4-muxer.js",
  ]),
]);

export default eslintConfig;
