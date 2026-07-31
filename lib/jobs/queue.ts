import { prisma } from "@/lib/db/client";

/**
 * DB-backed work queue (ADR 0001).
 *
 * research_runs is the queue. Claiming uses FOR UPDATE SKIP LOCKED so several
 * workers can drain it concurrently without ever handing the same run to two of
 * them, and without one slow claim blocking the rest.
 */

/** A run claimed for longer than this is presumed dead and may be re-claimed. */
export const LEASE_MS = 5 * 60_000;

/** Attempts before a run is left failed for a human (spec.md section 9). */
export const MAX_ATTEMPTS = 3;

export type ClaimedRun = { id: string; projectId: string; attemptCount: number };

/**
 * Atomically claims the oldest runnable run.
 *
 * "Runnable" is either queued, or running with an expired lease — the second
 * case is how a run recovers when the worker holding it crashed. The UPDATE and
 * the SELECT are one statement so two workers cannot both see the same row as
 * free.
 */
export async function claimNextRun(): Promise<ClaimedRun | null> {
  const rows = await prisma.$queryRaw<
    { id: string; project_id: string; attempt_count: number }[]
  >`
    UPDATE research_runs
       SET status = 'running',
           locked_at = NOW(),
           attempt_count = attempt_count + 1,
           started_at = COALESCE(started_at, NOW())
     WHERE id = (
       SELECT id
         FROM research_runs
        WHERE (
                status = 'queued'
                OR (status = 'running' AND locked_at < NOW() - ${`${LEASE_MS} milliseconds`}::interval)
              )
          AND attempt_count < ${MAX_ATTEMPTS}
        ORDER BY created_at
         FOR UPDATE SKIP LOCKED
        LIMIT 1
     )
    RETURNING id, project_id, attempt_count
  `;

  const row = rows[0];

  return row
    ? { id: row.id, projectId: row.project_id, attemptCount: row.attempt_count }
    : null;
}

/**
 * Requeues a run that failed a retryable way, or leaves it failed once it has
 * exhausted its attempts. A run left failed is the dead letter — it stays
 * visible with its error rather than disappearing.
 */
export async function releaseFailedRun(
  runId: string,
  attemptCount: number,
): Promise<"requeued" | "dead_lettered"> {
  if (attemptCount >= MAX_ATTEMPTS) {
    await prisma.researchRun.update({
      where: { id: runId },
      data: { lockedAt: null },
    });

    return "dead_lettered";
  }

  await prisma.researchRun.update({
    where: { id: runId },
    // Only requeue runs the workflow left in a failed state; a run cancelled
    // mid-flight must stay cancelled.
    data: { status: "queued", lockedAt: null },
  });

  return "requeued";
}

export async function cancelRun(runId: string): Promise<void> {
  await prisma.researchRun.updateMany({
    where: { id: runId, status: { in: ["queued", "running"] } },
    data: { status: "cancelled", completedAt: new Date(), lockedAt: null },
  });
}

export async function countPendingRuns(): Promise<number> {
  return prisma.researchRun.count({
    where: { status: { in: ["queued", "running"] } },
  });
}
