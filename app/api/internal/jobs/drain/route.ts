import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

import { drainQueue } from "@/lib/jobs/worker";

/**
 * Drains the job queue on demand.
 *
 * For deployments that prefer a scheduled ping over a long-lived process. The
 * usual local path is `pnpm worker`.
 *
 * Not part of the public API: it is authenticated by a shared secret rather
 * than a session, because no user is behind the call.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const expected = process.env.JOB_RUNNER_SECRET;

  if (!expected) {
    return NextResponse.json(
      { error: "not_configured", message: "JOB_RUNNER_SECRET is not set." },
      { status: 503 },
    );
  }

  const provided = request.headers.get("authorization")?.replace(/^Bearer /, "");

  if (!provided || !secretsMatch(provided, expected)) {
    return NextResponse.json(
      { error: "unauthorized", message: "Invalid job runner credentials." },
      { status: 401 },
    );
  }

  return NextResponse.json(await drainQueue({ maxRuns: 5 }));
}

/** Constant-time compare so a wrong secret cannot be found byte by byte. */
function secretsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);

  if (a.length !== b.length) {
    return false;
  }

  return timingSafeEqual(a, b);
}
