import { NextResponse } from "next/server";

import { handleRouteError, parseJsonBody, validationError } from "@/lib/api/respond";
import { requireSessionUserId } from "@/lib/auth/session";
import { deleteAssumption, updateAssumption } from "@/lib/assumptions/service";
import {
  deleteAssumptionQuerySchema,
  updateAssumptionSchema,
} from "@/lib/validation/assumption";

type RouteContext = { params: Promise<{ assumptionId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const userId = await requireSessionUserId();
    const { assumptionId } = await context.params;
    const body = await parseJsonBody(request, updateAssumptionSchema);

    if (!body.ok) {
      return body.response;
    }

    return NextResponse.json({
      assumption: await updateAssumption(userId, assumptionId, body.data),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const userId = await requireSessionUserId();
    const { assumptionId } = await context.params;
    const query = deleteAssumptionQuerySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    );

    if (!query.success) {
      return validationError(query.error);
    }

    await deleteAssumption(userId, assumptionId, query.data.confirmEvidenceLoss);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return handleRouteError(error);
  }
}
