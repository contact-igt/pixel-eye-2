import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = defineConfig([
  ...nextVitals,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // Local release-audit build outputs are generated Next.js artifacts too.
    ".next_baseline/**",
    ".next_phase3_*/**",
    ".next_phase4_*/**",
    "docs/seo/repository-recovery/isolated-candidate/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
