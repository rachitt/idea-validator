import { assumptionAnalystAgent } from "@/agents/assumption-analyst";
import { intakeAgent } from "@/agents/intake";
import { AiError, isAiError } from "@/lib/ai";
import { runAgent } from "@/lib/ai/run-agent";
import { prisma } from "@/lib/db/client";
import { appendDecision } from "@/lib/decisions/log";
import { RISK_FORMULA_VERSION, assessRisk } from "@/lib/scoring/risk";

import {
  createStages,
  parseStages,
  updateStage,
  type WorkflowStage,
} from "./stages";

/**
 * The Milestone 2 workflow: normalize the idea, extract assumptions, rank them.
 *
 * Structured as discrete stages that each check whether they have already run.
 * spec.md section 9 requires idempotent job execution and preserved partial
 * results; resuming from the first incomplete stage gives both, and means a
 * transient provider failure during ranking does not throw away the assumptions
 * that were just paid for.
 */

export const IDEA_ANALYSIS_WORKFLOW_VERSION = "v1";

const STAGE_DEFINITIONS = [
  { key: "normalize", label: "Normalizing the idea" },
  { key: "assumptions", label: "Extracting assumptions" },
  { key: "risk", label: "Prioritizing risks" },
] as const;

export class WorkflowCancelledError extends Error {
  constructor() {
    super("Run was cancelled.");
    this.name = "WorkflowCancelledError";
  }
}

/**
 * Queues an analysis run. Returns the existing run if one is already pending,
 * so a double-clicked button cannot start two.
 */
export async function enqueueIdeaAnalysis(projectId: string): Promise<string> {
  const active = await prisma.researchRun.findFirst({
    where: { projectId, status: { in: ["queued", "running"] } },
    select: { id: true },
  });

  if (active) {
    return active.id;
  }

  const run = await prisma.researchRun.create({
    data: {
      projectId,
      status: "queued",
      workflowVersion: IDEA_ANALYSIS_WORKFLOW_VERSION,
      scope: { kind: "idea_analysis" },
      stages: createStages(STAGE_DEFINITIONS),
    },
    select: { id: true },
  });

  await prisma.project.update({
    where: { id: projectId },
    data: { status: "analyzing" },
  });

  return run.id;
}

/**
 * Executes one queued run to completion. Called by the worker, which has
 * already claimed the row.
 */
export async function executeIdeaAnalysis(runId: string): Promise<void> {
  const run = await prisma.researchRun.findUniqueOrThrow({
    where: { id: runId },
    select: {
      id: true,
      projectId: true,
      stages: true,
      status: true,
      tokenUsage: true,
      estimatedCost: true,
    },
  });

  // Stages missing or unreadable means an older workflow version wrote this
  // run; start it over rather than resuming into an unknown state.
  let stages = parseStages(run.stages);

  if (stages.length !== STAGE_DEFINITIONS.length) {
    stages = createStages(STAGE_DEFINITIONS);
  }

  let tokensUsed = 0;
  let costUsed = 0;

  try {
    for (const definition of STAGE_DEFINITIONS) {
      await assertNotCancelled(runId);

      const current = stages.find((stage) => stage.key === definition.key);

      if (current?.status === "completed") {
        continue;
      }

      stages = await saveStages(
        runId,
        updateStage(stages, definition.key, {
          status: "running",
          errorCode: null,
          startedAt: new Date().toISOString(),
        }),
      );

      const result = await runStage(definition.key, run.projectId, runId);

      tokensUsed += result.tokenUsage;
      costUsed += result.estimatedCostUsd;

      stages = await saveStages(
        runId,
        updateStage(stages, definition.key, {
          status: "completed",
          detail: result.detail,
          completedAt: new Date().toISOString(),
        }),
      );
    }

    await finishRun(runId, run.projectId, "completed", tokensUsed, costUsed);
  } catch (error) {
    if (error instanceof WorkflowCancelledError) {
      await prisma.researchRun.update({
        where: { id: runId },
        data: { status: "cancelled", completedAt: new Date(), lockedAt: null },
      });
      return;
    }

    const aiError = isAiError(error)
      ? error
      : new AiError(
          "provider_error",
          error instanceof Error ? error.message : String(error),
        );

    const failedStage = stages.find((stage) => stage.status === "running");

    if (failedStage) {
      stages = await saveStages(
        runId,
        updateStage(stages, failedStage.key, {
          status: "failed",
          errorCode: aiError.code,
          completedAt: new Date().toISOString(),
        }),
      );
    }

    // Completed stages are kept, so a retry resumes rather than restarting and
    // the user keeps whatever the run produced before it broke.
    const anyCompleted = stages.some((stage) => stage.status === "completed");

    await prisma.researchRun.update({
      where: { id: runId },
      data: {
        status: anyCompleted ? "partial" : "failed",
        errorCode: aiError.code,
        errorMessage: aiError.userMessage,
        completedAt: new Date(),
        lockedAt: null,
        tokenUsage: { increment: tokensUsed },
        estimatedCost: { increment: costUsed },
      },
    });

    await prisma.project.update({
      where: { id: run.projectId },
      data: { status: "active" },
    });

    throw aiError;
  }
}

type StageResult = {
  detail: string;
  tokenUsage: number;
  estimatedCostUsd: number;
};

async function runStage(
  key: (typeof STAGE_DEFINITIONS)[number]["key"],
  projectId: string,
  runId: string,
): Promise<StageResult> {
  switch (key) {
    case "normalize":
      return normalizeStage(projectId, runId);
    case "assumptions":
      return assumptionsStage(projectId, runId);
    case "risk":
      return riskStage(projectId);
  }
}

async function normalizeStage(
  projectId: string,
  runId: string,
): Promise<StageResult> {
  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    select: {
      name: true,
      targetCustomer: true,
      problem: true,
      proposedSolution: true,
      buyer: true,
      currentAlternative: true,
      pricingHypothesis: true,
      distributionHypothesis: true,
      founderAdvantage: true,
      currentEvidenceSummary: true,
    },
  });

  const result = await runAgent(
    intakeAgent,
    {
      name: project.name,
      targetCustomer: project.targetCustomer ?? "",
      problem: project.problem ?? "",
      proposedSolution: project.proposedSolution ?? "",
      buyer: project.buyer,
      currentAlternative: project.currentAlternative,
      pricingHypothesis: project.pricingHypothesis,
      distributionHypothesis: project.distributionHypothesis,
      founderAdvantage: project.founderAdvantage,
      currentEvidenceSummary: project.currentEvidenceSummary,
    },
    { researchRunId: runId },
  );

  // The normalized summary is a proposal. spec.md 6.2 requires it to be
  // editable and 6.1 requires confirmation, so this never overwrites a summary
  // the founder has already confirmed.
  await prisma.project.updateMany({
    where: { id: projectId, ideaSummaryConfirmedAt: null },
    data: { ideaSummary: result.output.ideaSummary },
  });

  const flagged =
    result.output.missingCriticalInformation.length +
    result.output.ambiguityFlags.length;

  return {
    detail:
      flagged === 0
        ? "Idea restated with no open questions."
        : `Idea restated. ${flagged} open ${flagged === 1 ? "question" : "questions"} flagged.`,
    tokenUsage: result.tokenUsage,
    estimatedCostUsd: result.estimatedCostUsd,
  };
}

async function assumptionsStage(
  projectId: string,
  runId: string,
): Promise<StageResult> {
  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    select: {
      ideaSummary: true,
      targetCustomer: true,
      problem: true,
      proposedSolution: true,
      buyer: true,
      currentAlternative: true,
      pricingHypothesis: true,
      distributionHypothesis: true,
      founderAdvantage: true,
      assumptions: { select: { statement: true, source: true } },
    },
  });

  const intakeRun = await prisma.agentRun.findFirst({
    where: { researchRunId: runId, agentType: "intake", status: "completed" },
    orderBy: { completedAt: "desc" },
    select: { outputJson: true },
  });

  const intake = (intakeRun?.outputJson ?? {}) as Record<string, unknown>;
  const asText = (value: unknown, fallback: string) =>
    typeof value === "string" && value.length > 0 ? value : fallback;

  const result = await runAgent(
    assumptionAnalystAgent,
    {
      ideaSummary: asText(intake.ideaSummary, project.ideaSummary ?? ""),
      customerStatement: asText(
        intake.customerStatement,
        project.targetCustomer ?? "",
      ),
      problemStatement: asText(intake.problemStatement, project.problem ?? ""),
      solutionStatement: asText(
        intake.solutionStatement,
        project.proposedSolution ?? "",
      ),
      buyerHypothesis: asText(
        intake.buyerHypothesis,
        project.buyer ?? "Not identified",
      ),
      currentAlternativeHypothesis: asText(
        intake.currentAlternativeHypothesis,
        project.currentAlternative ?? "Not identified",
      ),
      pricingHypothesis: project.pricingHypothesis,
      distributionHypothesis: project.distributionHypothesis,
      founderAdvantage: project.founderAdvantage,
      // Founder-written assumptions are protected: the analyst is told not to
      // restate them, and the write below never touches them.
      existingAssumptions: project.assumptions
        .filter((assumption) => assumption.source === "founder")
        .map((assumption) => assumption.statement),
    },
    { researchRunId: runId },
  );

  await prisma.$transaction(async (tx) => {
    // Replacing only AI-generated assumptions makes a retry idempotent without
    // discarding anything the founder wrote or edited by hand.
    await tx.assumption.deleteMany({
      where: { projectId, source: "ai", evidence: { none: {} } },
    });

    await tx.assumption.createMany({
      data: result.output.assumptions.map((assumption) => ({
        projectId,
        statement: assumption.statement,
        category: assumption.category,
        source: "ai" as const,
        importanceScore: assumption.importance,
        uncertaintyScore: assumption.uncertainty,
        dependencyScore: assumption.dependency,
        rationale: assumption.rationale,
        riskFormulaVersion: RISK_FORMULA_VERSION,
      })),
    });
  });

  return {
    detail: `${result.output.assumptions.length} assumptions extracted.`,
    tokenUsage: result.tokenUsage,
    estimatedCostUsd: result.estimatedCostUsd,
  };
}

/**
 * Ranks assumptions. No model involved — deterministic scoring in code, per
 * CLAUDE.md's scoring rules.
 */
async function riskStage(projectId: string): Promise<StageResult> {
  const assumptions = await prisma.assumption.findMany({
    where: { projectId },
    select: {
      id: true,
      importanceScore: true,
      uncertaintyScore: true,
      dependencyScore: true,
      evidence: {
        where: { verificationStatus: { not: "rejected" } },
        select: {
          type: true,
          strength: true,
          verificationStatus: true,
          relevanceScore: true,
        },
      },
    },
  });

  await prisma.$transaction(
    assumptions.map((assumption) => {
      const assessment = assessRisk({
        importance: assumption.importanceScore,
        uncertainty: assumption.uncertaintyScore,
        dependency: assumption.dependencyScore,
        evidence: assumption.evidence,
      });

      return prisma.assumption.update({
        where: { id: assumption.id },
        data: {
          riskScore: assessment.score,
          riskFormulaVersion: assessment.formulaVersion,
          rationale: assessment.rationale,
        },
      });
    }),
  );

  return {
    detail: `${assumptions.length} assumptions ranked.`,
    tokenUsage: 0,
    estimatedCostUsd: 0,
  };
}

async function finishRun(
  runId: string,
  projectId: string,
  status: "completed",
  tokenUsage: number,
  estimatedCost: number,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.researchRun.update({
      where: { id: runId },
      data: {
        status,
        completedAt: new Date(),
        lockedAt: null,
        tokenUsage: { increment: tokenUsage },
        estimatedCost: { increment: estimatedCost },
      },
    });

    await tx.project.update({
      where: { id: projectId },
      data: { status: "active" },
    });

    const riskiest = await tx.assumption.findFirst({
      where: { projectId },
      orderBy: { riskScore: "desc" },
      select: { statement: true, riskScore: true },
    });

    // spec.md 6.13 requires research completion in the decision log.
    await appendDecision(tx, {
      projectId,
      decisionType: "research_completed",
      title: "Assumptions extracted and ranked",
      description: riskiest
        ? `Highest risk: ${riskiest.statement} (${riskiest.riskScore})`
        : null,
      suggestedBy: "ai",
    });
  });
}

/** Lets a user stop a run mid-flight (spec.md section 9). */
async function assertNotCancelled(runId: string): Promise<void> {
  const run = await prisma.researchRun.findUniqueOrThrow({
    where: { id: runId },
    select: { status: true },
  });

  if (run.status === "cancelled") {
    throw new WorkflowCancelledError();
  }
}

async function saveStages(
  runId: string,
  stages: WorkflowStage[],
): Promise<WorkflowStage[]> {
  await prisma.researchRun.update({
    where: { id: runId },
    data: { stages },
  });

  return stages;
}
