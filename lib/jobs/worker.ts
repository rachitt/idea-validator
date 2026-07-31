import { isAiError } from "@/lib/ai";
import { executeIdeaAnalysis } from "@/workflows/idea-analysis";

import { claimNextRun, releaseFailedRun } from "./queue";

/**
 * Drains the work queue.
 *
 * Deliberately a plain loop rather than a framework. The durability guarantees
 * that matter — status, retries, cancellation, progress — are properties of the
 * research_runs row, so the runner around it can stay this small (ADR 0001).
 */

export type DrainResult = {
  processed: number;
  succeeded: number;
  failed: number;
  deadLettered: number;
};

export type DrainOptions = {
  /** Stops after this many runs so a request-triggered drain cannot run away. */
  maxRuns?: number;
  signal?: AbortSignal;
};

export async function drainQueue(
  options: DrainOptions = {},
): Promise<DrainResult> {
  const maxRuns = options.maxRuns ?? 10;
  const result: DrainResult = {
    processed: 0,
    succeeded: 0,
    failed: 0,
    deadLettered: 0,
  };

  while (result.processed < maxRuns && !options.signal?.aborted) {
    const claimed = await claimNextRun();

    if (!claimed) {
      break;
    }

    result.processed += 1;

    try {
      await executeIdeaAnalysis(claimed.id);
      result.succeeded += 1;
    } catch (error) {
      result.failed += 1;

      // A run that failed for a transient reason goes back on the queue; one
      // that failed because the model refused or returned unusable output will
      // fail the same way next time, so it is left for a human.
      const retryable = isAiError(error) ? error.retryable : false;

      const outcome = retryable
        ? await releaseFailedRun(claimed.id, claimed.attemptCount)
        : "dead_lettered";

      if (outcome === "dead_lettered") {
        result.deadLettered += 1;
      }

      console.error(
        `Run ${claimed.id} failed on attempt ${claimed.attemptCount} (${outcome}):`,
        isAiError(error) ? error.code : error,
      );
    }
  }

  return result;
}

/** Long-running worker process. Used by scripts/worker.ts. */
export async function runWorker(options: {
  pollIntervalMs?: number;
  signal?: AbortSignal;
}): Promise<void> {
  const pollIntervalMs = options.pollIntervalMs ?? 2000;

  while (!options.signal?.aborted) {
    const result = await drainQueue({ maxRuns: 1, signal: options.signal });

    if (result.processed === 0) {
      await sleep(pollIntervalMs, options.signal);
    }
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    function onAbort() {
      clearTimeout(timer);
      resolve();
    }

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
