import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/api/respond";
import { requireSessionUserId } from "@/lib/auth/session";
import { getRun } from "@/lib/runs/service";

type RouteContext = { params: Promise<{ runId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const userId = await requireSessionUserId();
    const { runId } = await context.params;

    return NextResponse.json({ run: await getRun(userId, runId) });
  } catch (error) {
    return handleRouteError(error);
  }
}
