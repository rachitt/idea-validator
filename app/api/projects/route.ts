import { NextResponse } from "next/server";

import { requireSessionUserId } from "@/lib/auth/session";
import { handleRouteError, parseJsonBody, validationError } from "@/lib/api/respond";
import { createProject, listProjects } from "@/lib/projects/service";
import {
  createProjectSchema,
  listProjectsQuerySchema,
} from "@/lib/validation/project";

export async function GET(request: Request) {
  try {
    const userId = await requireSessionUserId();
    const query = listProjectsQuerySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    );

    if (!query.success) {
      return validationError(query.error);
    }

    return NextResponse.json({ projects: await listProjects(userId, query.data) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const userId = await requireSessionUserId();
    const body = await parseJsonBody(request, createProjectSchema);

    if (!body.ok) {
      return body.response;
    }

    const project = await createProject(userId, body.data);

    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
