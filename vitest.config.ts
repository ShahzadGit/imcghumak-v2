// ============================================
// T089: Vitest configuration
// Integration tests run against the DATABASE_URL database (sample data, not live).
// Tests are non-destructive: each file creates its own tagged fixtures and
// deletes only those (see __tests__/helpers/factories.ts).
// ============================================

import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths({ projects: ["./tsconfig.json"] })],
  test: {
    environment: "node",
    include: ["__tests__/**/*.test.ts"],
    setupFiles: ["__tests__/setup.ts"],
    // Shared database — run test files one at a time to avoid cross-file interference
    fileParallelism: false,
    // Actions log expected errors (e.g. P2002); only show console output for failing tests
    silent: "passed-only",
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // T088 (Art. II): `npx vitest run --coverage` reports the feature libraries against the 80% bar
    coverage: {
      provider: "v8",
      include: ["lib/academic-setup/**", "lib/timetable/**"],
      reporter: ["text", "json-summary"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
    // Timing benchmarks skip themselves under coverage instrumentation
    env: { VITEST_COVERAGE: process.argv.includes("--coverage") ? "1" : "" },
  },
});
