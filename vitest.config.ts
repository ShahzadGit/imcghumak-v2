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
  },
});
