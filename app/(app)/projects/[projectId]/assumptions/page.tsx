import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  AssumptionMap,
  type AssumptionRow,
} from "@/components/domain/assumption-map";
import { WorkflowProgress } from "@/components/domain/workflow-progress";
import { PageHeader } from "@/components/shell/page-header";
import { requireProjectAccess } from "@/lib/auth/access";
import { roleHasCapability } from "@/lib/auth/capabilities";
import { isAccessError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/client";
import { getLatestRun } from "@/lib/runs/service";
import { assessRisk } from "@/lib/scoring/risk";

import { StartAnalysisButton } from "./start-analysis-button";

export const metadata: Metadata = { title: "Assumptions" };

export default async function AssumptionsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const user = await requireUser();
  const { projectId } = await params;

  let role;

  try {
    ({ role } = await requireProjectAccess(user.id, projectId, "project.view"));
  } catch (error) {
    if (isAccessError(error)) {
      notFound();
    }
    throw error;
  }

  const [project, assumptions, run] = await Promise.all([
    prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { ideaSummaryConfirmedAt: true },
    }),
    prisma.assumption.findMany({
      where: { projectId },
      orderBy: [{ riskScore: "desc" }, { createdAt: "asc" }],
      select: {
        id: true,
        statement: true,
        category: true,
        source: true,
        status: true,
        riskScore: true,
        rationale: true,
        importanceScore: true,
        uncertaintyScore: true,
        dependencyScore: true,
        updatedAt: true,
        evidence: {
          where: { verificationStatus: { not: "rejected" } },
          select: {
            type: true,
            strength: true,
            verificationStatus: true,
            relevanceScore: true,
          },
        },
        _count: { select: { evidence: true, experiments: true } },
      },
    }),
    getLatestRun(user.id, projectId),
  ]);

  const rows: AssumptionRow[] = assumptions.map((assumption) => ({
    id: assumption.id,
    statement: assumption.statement,
    category: assumption.category,
    source: assumption.source,
    status: assumption.status,
    riskScore: assumption.riskScore,
    rationale: assumption.rationale,
    evidenceCount: assumption._count.evidence,
    experimentCount: assumption._count.experiments,
    updatedAt: assumption.updatedAt.toISOString(),
    // Recomputed for display from the same deterministic function that wrote
    // the stored score, so the breakdown always adds up to what is shown.
    factors: assessRisk({
      importance: assumption.importanceScore,
      uncertainty: assumption.uncertaintyScore,
      dependency: assumption.dependencyScore,
      evidence: assumption.evidence,
    }).factors,
  }));

  const canRun = roleHasCapability(role, "research.run");

  return (
    <>
      <PageHeader
        title="Assumptions"
        description="Every claim this idea depends on, ranked by what it would cost you to be wrong."
        actions={
          canRun ? (
            <StartAnalysisButton
              projectId={projectId}
              isConfirmed={project.ideaSummaryConfirmedAt !== null}
              hasAssumptions={rows.length > 0}
              isRunning={
                run !== null && ["queued", "running"].includes(run.status)
              }
            />
          ) : null
        }
      />

      <div className="flex flex-col gap-6">
        <WorkflowProgress projectId={projectId} initialRun={run} />
        <AssumptionMap assumptions={rows} />
      </div>
    </>
  );
}
