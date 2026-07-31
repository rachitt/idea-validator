import { NextResponse } from "next/server";

import { handleRouteError, parseJsonBody } from "@/lib/api/respond";
import { requireSessionUserId } from "@/lib/auth/session";
import {
  archiveProject,
  deleteProject,
  getProject,
  updateProject,
} from "@/lib/projects/service";
import { updateProjectSchema } from "@/lib/validation/project";

type RouteContext = { params: Promise<{ projectId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const userId = await requireSessionUserId();
    const { projectId } = await context.params;

    return NextResponse.json({ project: await getProject(userId, projectId) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const userId = await requireSessionUserId();
    const { projectId } = await context.params;
    const body = await parseJsonBody(request, updateProjectSchema);

    if (!body.ok) {
      return body.response;
    }

    return NextResponse.json({
      project: await updateProject(userId, projectId, body.data),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

/**
 * Defaults to archiving, which is reversible. Permanent deletion requires an
 * explicit `?mode=permanent`, so a mistyped URL cannot destroy a project.
 */
export async function DELETE(request: Request, context: RouteContext) {
  try {
    const userId = await requireSessionUserId();
    const { projectId } = await context.params;
    const permanent =
      new URL(request.url).searchParams.get("mode") === "permanent";

    if (permanent) {
      await deleteProject(userId, projectId);
      return new NextResponse(null, { status: 204 });
    }

    return NextResponse.json({
      project: await archiveProject(userId, projectId),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
