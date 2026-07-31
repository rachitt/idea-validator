import { z } from "zod";

/**
 * Workflow stage tracking.
 *
 * design.md's analysis-progress screen shows real workflow stages, not a
 * spinner: "Extracting assumptions — Complete / Prioritizing risks — Complete /
 * Collecting evidence — In progress". Those stages are persisted rather than
 * inferred so the user can close the tab and come back, and so a retried run
 * resumes instead of redoing completed work.
 */

export const stageStatusSchema = z.enum([
  "waiting",
  "running",
  "completed",
  "failed",
  "skipped",
]);

export type StageStatus = z.infer<typeof stageStatusSchema>;

export const workflowStageSchema = z.object({
  key: z.string(),
  /** Shown verbatim in the progress panel. */
  label: z.string(),
  status: stageStatusSchema,
  /** One line of detail, e.g. "12 assumptions extracted". */
  detail: z.string().nullable().default(null),
  errorCode: z.string().nullable().default(null),
  startedAt: z.string().nullable().default(null),
  completedAt: z.string().nullable().default(null),
});

export type WorkflowStage = z.infer<typeof workflowStageSchema>;

export const workflowStagesSchema = z.array(workflowStageSchema);

/**
 * Reads persisted stages defensively. A run written by an older workflow
 * version must not crash the progress screen, so anything unparseable is
 * reported as no stages rather than thrown.
 */
export function parseStages(value: unknown): WorkflowStage[] {
  const parsed = workflowStagesSchema.safeParse(value);
  return parsed.success ? parsed.data : [];
}

export function createStages(
  definitions: readonly { key: string; label: string }[],
): WorkflowStage[] {
  return definitions.map((definition) => ({
    key: definition.key,
    label: definition.label,
    status: "waiting" as const,
    detail: null,
    errorCode: null,
    startedAt: null,
    completedAt: null,
  }));
}

export function updateStage(
  stages: readonly WorkflowStage[],
  key: string,
  changes: Partial<Omit<WorkflowStage, "key" | "label">>,
): WorkflowStage[] {
  return stages.map((stage) =>
    stage.key === key ? { ...stage, ...changes } : stage,
  );
}
