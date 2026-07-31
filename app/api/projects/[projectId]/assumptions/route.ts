import { NextResponse } from "next/server";

import { handleRouteError, parseJsonBody, validationError } from "@/lib/api/respond";
import { requireSessionUserId } from "@/lib/auth/session";
import { createAssumption, listAssumptions } from "@/lib/assumptions/service";
import {
  createAssumptionSchema,
  listAssumptionsQuerySchema,
} from "@/lib/validation/assumption";

type RouteContext = { params: Promise<{ projectId: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const userId = await requireSessionUserId();
    const { projectId } = await context.params;
    const query = listAssumptionsQuerySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    );

    if (!query.success) {
      return validationError(query.error);
    }

    return NextResponse.json({
      assumptions: await listAssumptions(userId, projectId, query.data),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const userId = await requireSessionUserId();
    const { projectId } = await context.params;
    const body = await parseJsonBody(request, createAssumptionSchema);

    if (!body.ok) {
      return body.response;
    }

    const assumption = await createAssumption(userId, projectId, body.data);

    return NextResponse.json({ assumption }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
