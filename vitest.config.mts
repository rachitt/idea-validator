import { defineConfig } from "vitest/config";

export default defineConfig({
  // Resolves the "@/*" alias from tsconfig.json natively (Vite 8+).
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    globalSetup: ["tests/setup/global.ts"],
    setupFiles: ["tests/setup/env.ts"],
    include: ["tests/**/*.test.ts"],
    // Integration tests share one database and truncate between cases, so they
    // must not run concurrently.
    fileParallelism: false,
  },
});
