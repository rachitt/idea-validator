import { prisma } from "@/lib/db/client";
import { missingAnalysisFields } from "@/lib/validation/project";

/**
 * Dashboard reads (design.md, "Dashboard").
 *
 * Everything is scoped by workspace membership at the query level, so a
 * dashboard can only ever surface rows the caller is entitled to see.
 */

export type AttentionItem = {
  id: string;
  projectId: string;
  projectName: string;
  headline: string;
  detail: string;
  href: string;
  tone: "caution" | "contradict";
};

export async function getContinueValidating(userId: string) {
  const projects = await prisma.project.findMany({
    where: {
      workspace: { members: { some: { userId } } },
      archivedAt: null,
      status: { notIn: ["archived", "invalidated"] },
    },
    orderBy: { updatedAt: "desc" },
    take: 6,
    select: {
      id: true,
      name: true,
      status: true,
      ideaSummary: true,
      targetCustomer: true,
      problem: true,
      proposedSolution: true,
      opportunityScore: true,
      evidenceConfidence: true,
      recommendation: true,
      updatedAt: true,
      // The riskiest unverified assumption is the card's headline (design.md).
      assumptions: {
        where: { status: { in: ["unverified", "testing"] } },
        orderBy: { riskScore: "desc" },
        take: 1,
        select: { id: true, statement: true, riskScore: true, category: true },
      },
      experiments: {
        where: { status: { in: ["ready", "running"] } },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { id: true, title: true, status: true, dueDate: true },
      },
      _count: { select: { assumptions: true, evidence: true } },
    },
  });

  return projects.map((project) => ({
    ...project,
    riskiestAssumption: project.assumptions[0] ?? null,
    nextExperiment: project.experiments[0] ?? null,
    missingAnalysisFields: missingAnalysisFields(project),
  }));
}

/**
 * design.md lists the states worth interrupting someone for. Each is a real
 * query rather than a placeholder; they return nothing until the data exists.
 */
export async function getNeedsAttention(
  userId: string,
): Promise<AttentionItem[]> {
  const membership = { workspace: { members: { some: { userId } } } } as const;
  const now = new Date();

  const [overdueExperiments, failedRuns, unfinishedDrafts, unevidencedProjects] =
    await Promise.all([
      prisma.experiment.findMany({
        where: {
          project: membership,
          status: "running",
          dueDate: { lt: now },
        },
        take: 5,
        orderBy: { dueDate: "asc" },
        select: {
          id: true,
          title: true,
          dueDate: true,
          project: { select: { id: true, name: true } },
        },
      }),
      prisma.researchRun.findMany({
        where: { project: membership, status: { in: ["failed", "partial"] } },
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          errorMessage: true,
          sourceCount: true,
          project: { select: { id: true, name: true } },
        },
      }),
      prisma.project.findMany({
        where: { ...membership, status: "draft", archivedAt: null },
        take: 5,
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          name: true,
          targetCustomer: true,
          problem: true,
          proposedSolution: true,
        },
      }),
      prisma.project.findMany({
        where: {
          ...membership,
          archivedAt: null,
          status: { in: ["active", "analyzing"] },
          assumptions: { some: { evidence: { none: {} }, status: "unverified" } },
        },
        take: 5,
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          name: true,
          _count: {
            select: {
              assumptions: { where: { evidence: { none: {} } } },
            },
          },
        },
      }),
    ]);

  const items: AttentionItem[] = [];

  for (const experiment of overdueExperiments) {
    items.push({
      id: `experiment-${experiment.id}`,
      projectId: experiment.project.id,
      projectName: experiment.project.name,
      headline: "Experiment is past its timebox",
      detail: `${experiment.title} was due ${formatDate(experiment.dueDate)}. Record what happened or mark it inconclusive.`,
      href: `/projects/${experiment.project.id}/experiments`,
      tone: "caution",
    });
  }

  for (const run of failedRuns) {
    items.push({
      id: `run-${run.id}`,
      projectId: run.project.id,
      projectName: run.project.name,
      headline:
        run.status === "failed"
          ? "Research did not finish"
          : "Research finished with partial results",
      detail: `${run.sourceCount} sources were reviewed before it stopped. Your project and existing evidence are safe. Retry the step or continue with what was collected.`,
      href: `/projects/${run.project.id}/evidence`,
      tone: run.status === "failed" ? "contradict" : "caution",
    });
  }

  for (const project of unfinishedDrafts) {
    const missing = missingAnalysisFields(project);

    if (missing.length === 0) {
      continue;
    }

    items.push({
      id: `draft-${project.id}`,
      projectId: project.id,
      projectName: project.name,
      headline: "Draft is not ready for analysis",
      detail: `${missing.length} required ${missing.length === 1 ? "field is" : "fields are"} still empty. Analysis cannot start until the idea is complete.`,
      href: `/projects/${project.id}`,
      tone: "caution",
    });
  }

  for (const project of unevidencedProjects) {
    items.push({
      id: `no-evidence-${project.id}`,
      projectId: project.id,
      projectName: project.name,
      headline: "Assumptions have no evidence",
      detail: `${project._count.assumptions} assumptions have nothing supporting or contradicting them yet.`,
      href: `/projects/${project.id}/assumptions`,
      tone: "caution",
    });
  }

  return items;
}

export async function getRecentEvidence(userId: string) {
  // design.md: "Show the latest meaningful evidence, not every system event."
  // Rejected items are excluded; contradicting items are not.
  return prisma.evidence.findMany({
    where: {
      project: { workspace: { members: { some: { userId } } } },
      verificationStatus: { not: "rejected" },
    },
    orderBy: { collectedAt: "desc" },
    take: 6,
    select: {
      id: true,
      claim: true,
      stance: true,
      type: true,
      strength: true,
      sourceTitle: true,
      sourceUrl: true,
      collectedAt: true,
      project: { select: { id: true, name: true } },
      assumption: { select: { id: true, statement: true } },
    },
  });
}

function formatDate(value: Date | null): string {
  if (!value) {
    return "an unknown date";
  }

  return value.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
