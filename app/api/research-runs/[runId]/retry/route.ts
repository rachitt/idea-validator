import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/api/respond";
import { requireSessionUserId } from "@/lib/auth/session";
import { retryRun } from "@/lib/runs/service";

type RouteContext = { params: Promise<{ runId: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const userId = await requireSessionUserId();
    const { runId } = await context.params;

    return NextResponse.json({ run: await retryRun(userId, runId) });
  } catch (error) {
    return handleRouteError(error);
  }
}
