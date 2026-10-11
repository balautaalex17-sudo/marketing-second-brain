import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  // The standalone documentation atlas has its own build and gesture checks.
  globalIgnores([
    ".next/**",
    "coverage/**",
    "node_modules/**",
    "supabase/.temp/**",
    "docs/algorithm-map/**",
    ".creative-runtime/**",
    "reports/creative-pilot/video/render-bundle/**",
  ]),
]);
