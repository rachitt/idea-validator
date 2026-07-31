import { requireProjectAccess } from "@/lib/auth/access";
import { AccessError } from "@/lib/auth/errors";
import { prisma } from "@/lib/db/client";
import { cancelRun } from "@/lib/jobs/queue";
import { ProjectNotReadyError } from "@/lib/projects/service";
import { missingAnalysisFields } from "@/lib/validation/project";
import { enqueueIdeaAnalysis } from "@/workflows/idea-analysis";
import { parseStages, type WorkflowStage } from "@/workflows/stages";

const runSelect = {
  id: true,
  projectId: true,
  status: true,
  stages: true,
  workflowVersion: true,
  errorCode: true,
  errorMessage: true,
  attemptCount: true,
  tokenUsage: true,
  estimatedCost: true,
  startedAt: true,
  completedAt: true,
  createdAt: true,
} as const;

/**
 * Shapes a run row for transport: stages parsed into their real type, and
 * `estimatedCost` narrowed from Prisma's Decimal, which does not survive JSON
 * serialization intact.
 *
 * Generic so the caller keeps every other selected field's type.
 */
function present<T extends { stages: unknown; estimatedCost: unknown }>(
  run: T,
): Omit<T, "stages" | "estimatedCost"> & {
  stages: WorkflowStage[];
  estimatedCost: number;
} {
  return {
    ...run,
    stages: parseStages(run.stages),
    estimatedCost: Number(run.estimatedCost),
  };
}

/**
 * Starts analysis for a project.
 *
 * Two gates, both from spec.md 6.1: the required fields must be present, and
 * the founder must have confirmed the idea summary. Nothing is analyzed before
 * confirmation.
 */
export async function startAnalysis(userId: string, projectId: string) {
  await requireProjectAccess(userId, projectId, "research.run");

  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    select: {
      targetCustomer: true,
      problem: true,
      proposedSolution: true,
      ideaSummaryConfirmedAt: true,
      archivedAt: true,
    },
  });

  if (project.archivedAt) {
    throw new AccessError(
      "forbidden",
      "Restore the project before running analysis.",
    );
  }

  const missing = missingAnalysisFields(project);

  if (missing.length > 0) {
    throw new ProjectNotReadyError(missing);
  }

  if (!project.ideaSummaryConfirmedAt) {
    throw new ProjectNotReadyError(["ideaSummary"]);
  }

  const runId = await enqueueIdeaAnalysis(projectId);

  return getRun(userId, runId);
}

export async function getRun(userId: string, runId: string) {
  const run = await prisma.researchRun.findUnique({
    where: { id: runId },
    select: runSelect,
  });

  if (!run) {
    throw new AccessError("not_found");
  }

  await requireProjectAccess(userId, run.projectId, "project.view");

  return present(run);
}

export async function getLatestRun(userId: string, projectId: string) {
  await requireProjectAccess(userId, projectId, "project.view");

  const run = await prisma.researchRun.findFirst({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    select: runSelect,
  });

  return run ? present(run) : null;
}

/**
 * Requeues a failed or partial run. Completed stages are preserved, so this
 * resumes rather than restarting (spec.md section 15).
 */
export async function retryRun(userId: string, runId: string) {
  const run = await prisma.researchRun.findUnique({
    where: { id: runId },
    select: { id: true, projectId: true, status: true },
  });

  if (!run) {
    throw new AccessError("not_found");
  }

  await requireProjectAccess(userId, run.projectId, "research.run");

  if (!["failed", "partial", "cancelled"].includes(run.status)) {
    throw new AccessError(
      "forbidden",
      "Only a failed, partial, or cancelled run can be retried.",
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.researchRun.update({
      where: { id: runId },
      data: {
        status: "queued",
        // Reset so the retry gets a full set of attempts of its own.
        attemptCount: 0,
        errorCode: null,
        errorMessage: null,
        completedAt: null,
        lockedAt: null,
      },
    });

    await tx.project.update({
      where: { id: run.projectId },
      data: { status: "analyzing" },
    });
  });

  return getRun(userId, runId);
}

export async function cancel(userId: string, runId: string) {
  const run = await prisma.researchRun.findUnique({
    where: { id: runId },
    select: { projectId: true },
  });

  if (!run) {
    throw new AccessError("not_found");
  }

  await requireProjectAccess(userId, run.projectId, "research.run");

  await cancelRun(runId);
  await prisma.project.update({
    where: { id: run.projectId },
    data: { status: "active" },
  });

  return getRun(userId, runId);
}
