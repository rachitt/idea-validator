import type { Prisma } from "@/lib/generated/prisma/client";
import type {
  DecisionActor,
  DecisionType,
} from "@/lib/generated/prisma/enums";

type DecisionInput = {
  projectId: string;
  decisionType: DecisionType;
  title: string;
  description?: string | null;
  rationale?: string | null;
  evidenceIds?: string[];
  previousState?: Prisma.InputJsonValue | null;
  newState?: Prisma.InputJsonValue | null;
  suggestedBy?: DecisionActor;
  confirmedById?: string | null;
  correctsEntryId?: string | null;
};

/**
 * Appends a decision log entry (spec.md 6.13).
 *
 * Takes a transaction client so the entry is written in the same transaction as
 * the change it describes — a log that can disagree with project state is worse
 * than no log. Corrections reference the entry they supersede via
 * `correctsEntryId`; entries are never updated or deleted.
 */
export async function appendDecision(
  tx: Prisma.TransactionClient,
  input: DecisionInput,
) {
  return tx.decisionLogEntry.create({
    data: {
      projectId: input.projectId,
      decisionType: input.decisionType,
      title: input.title,
      description: input.description ?? null,
      rationale: input.rationale ?? null,
      evidenceIds: input.evidenceIds ?? [],
      previousState: input.previousState ?? undefined,
      newState: input.newState ?? undefined,
      suggestedBy: input.suggestedBy ?? "system",
      confirmedById: input.confirmedById ?? null,
      correctsEntryId: input.correctsEntryId ?? null,
    },
  });
}
