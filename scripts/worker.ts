import "dotenv/config";

import { isAiConfigured } from "@/lib/ai";
import { prisma } from "@/lib/db/client";
import { countPendingRuns } from "@/lib/jobs/queue";
import { runWorker } from "@/lib/jobs/worker";

/**
 * Standalone job worker. Run alongside the dev server with `pnpm worker`.
 *
 * Several may run at once — claiming uses FOR UPDATE SKIP LOCKED, so they will
 * not collide.
 */
async function main(): Promise<void> {
  if (!isAiConfigured()) {
    console.error(
      "ANTHROPIC_API_KEY is not set. The worker would fail every run it claimed.",
    );
    process.exitCode = 1;
    return;
  }

  const controller = new AbortController();
  let shuttingDown = false;

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => {
      if (shuttingDown) {
        process.exit(1);
      }

      shuttingDown = true;
      console.log("\nFinishing the current run, then stopping…");
      controller.abort();
    });
  }

  console.log(`Worker started. ${await countPendingRuns()} run(s) pending.`);

  await runWorker({ signal: controller.signal });

  console.log("Worker stopped.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
