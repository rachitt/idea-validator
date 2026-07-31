import { requireProjectAccess, requireWorkspaceAccess } from "@/lib/auth/access";
import { AccessError } from "@/lib/auth/errors";
import { prisma } from "@/lib/db/client";
import { appendDecision } from "@/lib/decisions/log";
import type { ProjectStatus } from "@/lib/generated/prisma/enums";
import { slugify, uniqueSlug } from "@/lib/utils/slug";
import {
  missingAnalysisFields,
  type CreateProjectInput,
  type ListProjectsQuery,
  type UpdateProjectInput,
} from "@/lib/validation/project";

/**
 * Columns safe to return to any workspace member. Selected explicitly so a
 * later schema addition cannot silently start leaking a new column.
 */
const projectSelect = {
  id: true,
  workspaceId: true,
  name: true,
  slug: true,
  status: true,
  ideaSummary: true,
  ideaSummaryConfirmedAt: true,
  targetCustomer: true,
  buyer: true,
  problem: true,
  proposedSolution: true,
  currentAlternative: true,
  pricingHypothesis: true,
  distributionHypothesis: true,
  founderAdvantage: true,
  currentEvidenceSummary: true,
  opportunityScore: true,
  evidenceConfidence: true,
  recommendation: true,
  recommendationRationale: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
  archivedAt: true,
} as const;

export type ProjectRecord = Awaited<ReturnType<typeof getProject>>;

export async function listProjects(userId: string, query: ListProjectsQuery) {
  // Membership is expressed as a filter, so this returns only projects in
  // workspaces the caller belongs to no matter what workspaceId they pass.
  const projects = await prisma.project.findMany({
    where: {
      workspace: { members: { some: { userId } } },
      ...(query.workspaceId ? { workspaceId: query.workspaceId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.includeArchived ? {} : { archivedAt: null }),
    },
    orderBy: { updatedAt: "desc" },
    select: {
      ...projectSelect,
      _count: { select: { assumptions: true, evidence: true, experiments: true } },
    },
  });

  return projects.map((project) => ({
    ...project,
    missingAnalysisFields: missingAnalysisFields(project),
  }));
}

export async function getProject(userId: string, projectId: string) {
  await requireProjectAccess(userId, projectId, "project.view");

  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    select: projectSelect,
  });

  return { ...project, missingAnalysisFields: missingAnalysisFields(project) };
}

export async function createProject(
  userId: string,
  input: CreateProjectInput,
) {
  await requireWorkspaceAccess(userId, input.workspaceId, "project.create");

  const { workspaceId, ...fields } = input;
  const baseSlug = slugify(fields.name) || "project";

  const conflicts = await prisma.project.findMany({
    where: { workspaceId, slug: { startsWith: baseSlug } },
    select: { slug: true },
  });

  const project = await prisma.project.create({
    data: {
      ...fields,
      workspaceId,
      createdById: userId,
      slug: uniqueSlug(baseSlug, new Set(conflicts.map((p) => p.slug))),
      status: "draft",
    },
    select: projectSelect,
  });

  return { ...project, missingAnalysisFields: missingAnalysisFields(project) };
}

export async function updateProject(
  userId: string,
  projectId: string,
  input: UpdateProjectInput,
) {
  await requireProjectAccess(userId, projectId, "project.edit");

  const current = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    select: projectSelect,
  });

  if (input.status && input.status !== current.status) {
    assertStatusTransitionAllowed(current, input.status);
  }

  const project = await prisma.$transaction(async (tx) => {
    const updated = await tx.project.update({
      where: { id: projectId },
      data: input,
      select: projectSelect,
    });

    // spec.md 6.13 requires project status changes in the decision log.
    if (input.status && input.status !== current.status) {
      await appendDecision(tx, {
        projectId,
        decisionType: "project_status_changed",
        title: `Status changed from ${current.status} to ${input.status}`,
        suggestedBy: "user",
        confirmedById: userId,
        previousState: { status: current.status },
        newState: { status: input.status },
      });
    }

    return updated;
  });

  return { ...project, missingAnalysisFields: missingAnalysisFields(project) };
}

/**
 * Confirms the normalized idea summary and moves the project out of draft.
 * This is the gate spec.md 6.1 describes: nothing may start analysis until the
 * user has confirmed, and the four required fields must be present.
 */
export async function confirmIdeaSummary(
  userId: string,
  projectId: string,
  ideaSummary: string,
) {
  await requireProjectAccess(userId, projectId, "project.edit");

  const current = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    select: projectSelect,
  });

  const missing = missingAnalysisFields(current);

  if (missing.length > 0) {
    throw new ProjectNotReadyError(missing);
  }

  const project = await prisma.$transaction(async (tx) => {
    const updated = await tx.project.update({
      where: { id: projectId },
      data: {
        ideaSummary,
        ideaSummaryConfirmedAt: new Date(),
        status: current.status === "draft" ? "active" : current.status,
      },
      select: projectSelect,
    });

    await appendDecision(tx, {
      projectId,
      decisionType: "idea_summary_confirmed",
      title: "Idea summary confirmed",
      description: ideaSummary,
      suggestedBy: "user",
      confirmedById: userId,
      previousState: {
        ideaSummary: current.ideaSummary,
        status: current.status,
      },
      newState: { ideaSummary, status: updated.status },
    });

    return updated;
  });

  return { ...project, missingAnalysisFields: missingAnalysisFields(project) };
}

/**
 * Archiving is the reversible default. spec.md section 15 requires destructive
 * actions to be confirmed, so hard deletion lives behind a separate capability
 * and an explicit caller decision.
 */
export async function archiveProject(userId: string, projectId: string) {
  await requireProjectAccess(userId, projectId, "project.archive");

  return prisma.$transaction(async (tx) => {
    const current = await tx.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { status: true, archivedAt: true },
    });

    const updated = await tx.project.update({
      where: { id: projectId },
      data: { status: "archived", archivedAt: new Date() },
      select: projectSelect,
    });

    await appendDecision(tx, {
      projectId,
      decisionType: "project_status_changed",
      title: "Project archived",
      suggestedBy: "user",
      confirmedById: userId,
      previousState: { status: current.status, archivedAt: current.archivedAt },
      newState: { status: updated.status, archivedAt: updated.archivedAt },
    });

    return updated;
  });
}

export async function deleteProject(userId: string, projectId: string) {
  await requireProjectAccess(userId, projectId, "project.delete");

  // Cascades remove assumptions, evidence, runs, experiments, scores, log
  // entries, and exports. This is the irreversible path; callers must confirm
  // with the user first.
  await prisma.project.delete({ where: { id: projectId } });
}

export class ProjectNotReadyError extends Error {
  readonly missingFields: string[];

  constructor(missingFields: string[]) {
    super("Project is missing required fields.");
    this.name = "ProjectNotReadyError";
    this.missingFields = missingFields;
  }
}

/**
 * An archived project is read-only until it is explicitly restored, so no other
 * status change may be applied while `archivedAt` is set.
 */
function assertStatusTransitionAllowed(
  current: { status: ProjectStatus; archivedAt: Date | null },
  next: ProjectStatus,
) {
  if (current.archivedAt && next !== "draft" && next !== "active") {
    throw new AccessError(
      "forbidden",
      "Restore the project before changing its status.",
    );
  }
}
