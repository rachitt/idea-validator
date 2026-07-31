import "dotenv/config";

/**
 * Points every module that reads DATABASE_URL at the test database.
 *
 * This runs before any test file imports lib/db/client, so the Prisma pool is
 * created against the test database and never the development one.
 */
const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  throw new Error(
    "TEST_DATABASE_URL is not set. Copy .env.example to .env and fill it in.",
  );
}

if (testDatabaseUrl === process.env.DATABASE_URL) {
  throw new Error(
    "TEST_DATABASE_URL must differ from DATABASE_URL — the test suite truncates every table.",
  );
}

// Vitest already sets NODE_ENV to "test"; only the database needs redirecting.
process.env.DATABASE_URL = testDatabaseUrl;
