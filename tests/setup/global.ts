import { execFileSync } from "node:child_process";

import "dotenv/config";

/**
 * Brings the test database up to the current migration state once per run,
 * rather than per test file.
 */
export default function globalSetup() {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL;

  if (!testDatabaseUrl) {
    throw new Error("TEST_DATABASE_URL is not set.");
  }

  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: testDatabaseUrl },
  });
}
