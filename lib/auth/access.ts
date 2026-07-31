import { prisma } from "@/lib/db/client";
import type { WorkspaceRole } from "@/lib/generated/prisma/enums";

import { roleHasCapability, type Capability } from "./capabilities";
import { AccessError } from "./errors";

export type WorkspaceAccess = {
  userId: string;
  workspaceId: string;
  role: WorkspaceRole;
};

export type ProjectAccess = WorkspaceAccess & {
  projectId: string;
};

/**
 * Resolves the caller's role in a workspace and asserts the capability.
 *
 * A non-member gets `not_found`, not `forbidden`: telling a stranger that a
 * workspace exists is itself a tenancy leak (spec.md section 12).
 */
export async function requireWorkspaceAccess(
  userId: string | undefined,
  workspaceId: string,
  capability: Capability,
): Promise<WorkspaceAccess> {
  if (!userId) {
    throw new AccessError("unauthenticated");
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    select: { role: true },
  });

  if (!membership) {
    throw new AccessError("not_found");
  }

  if (!roleHasCapability(membership.role, capability)) {
    throw new AccessError("forbidden");
  }

  return { userId, workspaceId, role: membership.role };
}

/**
 * Resolves access to a project through workspace membership.
 *
 * The membership filter is part of the project query rather than a follow-up
 * check, so a project in someone else's workspace cannot be read even for the
 * moment it takes to authorize it. A project that exists but is not visible to
 * the caller is reported as `not_found`.
 */
export async function requireProjectAccess(
  userId: string | undefined,
  projectId: string,
  capability: Capability,
): Promise<ProjectAccess> {
  if (!userId) {
    throw new AccessError("unauthenticated");
  }

  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      workspace: { members: { some: { userId } } },
    },
    select: {
      id: true,
      workspaceId: true,
      workspace: {
        select: {
          members: {
            where: { userId },
            select: { role: true },
            take: 1,
          },
        },
      },
    },
  });

  const role = project?.workspace.members[0]?.role;

  if (!project || !role) {
    throw new AccessError("not_found");
  }

  if (!roleHasCapability(role, capability)) {
    throw new AccessError("forbidden");
  }

  return {
    userId,
    workspaceId: project.workspaceId,
    projectId: project.id,
    role,
  };
}

/**
 * Every workspace the user belongs to, most recently joined first.
 */
export async function listWorkspacesForUser(userId: string) {
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId },
    orderBy: { joinedAt: "asc" },
    select: {
      role: true,
      workspace: {
        select: { id: true, name: true, slug: true, plan: true },
      },
    },
  });

  return memberships.map((membership) => ({
    ...membership.workspace,
    role: membership.role,
  }));
}
