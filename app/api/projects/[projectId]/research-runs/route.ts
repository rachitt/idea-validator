import { NextResponse } from "next/server";

import { handleRouteError } from "@/lib/api/respond";
import { requireSessionUserId } from "@/lib/auth/session";
import { getLatestRun, startAnalysis } from "@/lib/runs/service";

type RouteContext = { params: Promise<{ projectId: string }> };

/** The run the progress panel polls (spec.md section 14: updates every 5s). */
export async function GET(_request: Request, context: RouteContext) {
  try {
    const userId = await requireSessionUserId();
    const { projectId } = await context.params;

    return NextResponse.json({ run: await getLatestRun(userId, projectId) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(_request: Request, context: RouteContext) {
  try {
    const userId = await requireSessionUserId();
    const { projectId } = await context.params;
    const run = await startAnalysis(userId, projectId);

    return NextResponse.json({ run }, { status: 202 });
  } catch (error) {
    return handleRouteError(error);
  }
}
