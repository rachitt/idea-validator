import { requireProjectAccess } from "@/lib/auth/access";
import { prisma } from "@/lib/db/client";
import { appendDecision } from "@/lib/decisions/log";
import type {
  AssumptionCategory,
  AssumptionStatus,
} from "@/lib/generated/prisma/enums";
import { assessRisk } from "@/lib/scoring/risk";
import type {
  CreateAssumptionInput,
  UpdateAssumptionInput,
} from "@/lib/validation/assumption";

const assumptionSelect = {
  id: true,
  projectId: true,
  statement: true,
  category: true,
  source: true,
  status: true,
  importanceScore: true,
  uncertaintyScore: true,
  dependencyScore: true,
  riskScore: true,
  riskFormulaVersion: true,
  confidence: true,
  rationale: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class EvidenceLossNotConfirmedError extends Error {
  readonly evidenceCount: number;

  constructor(evidenceCount: number) {
    super("Deleting this assumption would orphan linked evidence.");
    this.name = "EvidenceLossNotConfirmedError";
    this.evidenceCount = evidenceCount;
  }
}

export async function listAssumptions(
  userId: string,
  projectId: string,
  filters: { category?: AssumptionCategory; status?: AssumptionStatus } = {},
) {
  await requireProjectAccess(userId, projectId, "project.view");

  return prisma.assumption.findMany({
    where: {
      projectId,
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    },
    // design.md: highest-risk unverified assumptions first by default.
    orderBy: [{ riskScore: "desc" }, { createdAt: "asc" }],
    select: {
      ...assumptionSelect,
      _count: { select: { evidence: true, experiments: true } },
    },
  });
}

export async function createAssumption(
  userId: string,
  projectId: string,
  input: CreateAssumptionInput,
) {
  await requireProjectAccess(userId, projectId, "project.edit");

  // Scored immediately so a founder-written assumption takes its place in the
  // ranking rather than sitting at zero until the next analysis run.
  const assessment = assessRisk({
    importance: input.importanceScore,
    uncertainty: input.uncertaintyScore,
    dependency: input.dependencyScore,
    evidence: [],
  });

  return prisma.assumption.create({
    data: {
      projectId,
      statement: input.statement,
      category: input.category,
      source: "founder",
      importanceScore: input.importanceScore,
      uncertaintyScore: input.uncertaintyScore,
      dependencyScore: input.dependencyScore,
      rationale: input.rationale ?? assessment.rationale,
      riskScore: assessment.score,
      riskFormulaVersion: assessment.formulaVersion,
    },
    select: assumptionSelect,
  });
}

export async function updateAssumption(
  userId: string,
  assumptionId: string,
  input: UpdateAssumptionInput,
) {
  const existing = await prisma.assumption.findUnique({
    where: { id: assumptionId },
    select: {
      ...assumptionSelect,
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

  if (!existing) {
    // Reuse the project guard so a bad id and an inaccessible one look alike.
    await requireProjectAccess(userId, assumptionId, "project.edit");
    throw new Error("unreachable");
  }

  await requireProjectAccess(userId, existing.projectId, "project.edit");

  const importance = input.importanceScore ?? existing.importanceScore;
  const uncertainty = input.uncertaintyScore ?? existing.uncertaintyScore;
  const dependency = input.dependencyScore ?? existing.dependencyScore;

  // Any input to the formula changing means the score must be recomputed —
  // a stale risk score is worse than none, because it looks current.
  const assessment = assessRisk({
    importance,
    uncertainty,
    dependency,
    evidence: existing.evidence,
  });

  const statementChanged =
    input.statement !== undefined && input.statement !== existing.statement;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.assumption.update({
      where: { id: assumptionId },
      data: {
        ...input,
        riskScore: assessment.score,
        riskFormulaVersion: assessment.formulaVersion,
        // A hand-written rationale is the user's; only regenerate it when the
        // caller did not supply one and the statement itself changed.
        ...(input.rationale === undefined && statementChanged
          ? { rationale: assessment.rationale }
          : {}),
      },
      select: assumptionSelect,
    });

    // spec.md 6.13 logs major assumption edits.
    if (statementChanged || input.status !== undefined) {
      await appendDecision(tx, {
        projectId: existing.projectId,
        decisionType: "assumption_edited",
        title: statementChanged
          ? "Assumption reworded"
          : `Assumption marked ${input.status}`,
        description: updated.statement,
        suggestedBy: "user",
        confirmedById: userId,
        previousState: {
          statement: existing.statement,
          status: existing.status,
          riskScore: existing.riskScore,
        },
        newState: {
          statement: updated.statement,
          status: updated.status,
          riskScore: updated.riskScore,
        },
      });
    }

    return updated;
  });
}

/**
 * Deletes an assumption. Refuses when evidence is linked unless the caller has
 * explicitly confirmed the loss (spec.md 6.3).
 */
export async function deleteAssumption(
  userId: string,
  assumptionId: string,
  confirmEvidenceLoss: boolean,
) {
  const existing = await prisma.assumption.findUnique({
    where: { id: assumptionId },
    select: {
      projectId: true,
      statement: true,
      _count: { select: { evidence: true } },
    },
  });

  if (!existing) {
    await requireProjectAccess(userId, assumptionId, "project.edit");
    throw new Error("unreachable");
  }

  await requireProjectAccess(userId, existing.projectId, "project.edit");

  if (existing._count.evidence > 0 && !confirmEvidenceLoss) {
    throw new EvidenceLossNotConfirmedError(existing._count.evidence);
  }

  await prisma.$transaction(async (tx) => {
    await tx.assumption.delete({ where: { id: assumptionId } });

    await appendDecision(tx, {
      projectId: existing.projectId,
      decisionType: "assumption_edited",
      title: "Assumption deleted",
      description: existing.statement,
      rationale:
        existing._count.evidence > 0
          ? `${existing._count.evidence} evidence item(s) were unlinked.`
          : null,
      suggestedBy: "user",
      confirmedById: userId,
    });
  });
}
