import { z } from "zod";

import { ProjectStatus } from "@/lib/generated/prisma/enums";

/**
 * Project input schemas.
 *
 * spec.md 6.1 lets a user save a draft at any time but requires four fields
 * before analysis may start. That is two different validation gates, so they
 * are two different schemas rather than one schema with a mode flag:
 *
 *   - `createProjectSchema` / `updateProjectSchema` — what may be persisted.
 *   - `analysisReadySchema`  — what must be present before analysis is allowed.
 */

const SHORT_TEXT = 200;
const LONG_TEXT = 4000;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this to ${max} characters or fewer.`)
    // An empty textarea posts "", which means "not answered", not "answered
    // with nothing". Normalising to null keeps the column honest.
    .transform((value) => (value.length === 0 ? null : value))
    .nullable()
    .optional();

const projectFields = {
  name: z
    .string()
    .trim()
    .min(1, "Give the idea a working title.")
    .max(120, "Keep the title to 120 characters or fewer."),
  targetCustomer: optionalText(SHORT_TEXT),
  buyer: optionalText(SHORT_TEXT),
  problem: optionalText(LONG_TEXT),
  proposedSolution: optionalText(LONG_TEXT),
  currentAlternative: optionalText(LONG_TEXT),
  pricingHypothesis: optionalText(SHORT_TEXT),
  distributionHypothesis: optionalText(LONG_TEXT),
  founderAdvantage: optionalText(LONG_TEXT),
  currentEvidenceSummary: optionalText(LONG_TEXT),
};

export const createProjectSchema = z.object({
  workspaceId: z.string().min(1, "A workspace is required."),
  ...projectFields,
});

export const updateProjectSchema = z
  .object({
    ...projectFields,
    name: projectFields.name.optional(),
    ideaSummary: optionalText(LONG_TEXT),
    status: z.enum(ProjectStatus).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "No changes were supplied.",
  });

/**
 * The minimum content spec.md 6.1 requires before analysis may begin. Applied
 * when the user confirms the idea, never on save.
 */
export const analysisReadySchema = z.object({
  targetCustomer: z.string().trim().min(1, "Describe the target customer."),
  problem: z.string().trim().min(1, "Describe the problem."),
  proposedSolution: z.string().trim().min(1, "Describe the proposed solution."),
});

export const listProjectsQuerySchema = z.object({
  workspaceId: z.string().min(1).optional(),
  status: z.enum(ProjectStatus).optional(),
  includeArchived: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;

/**
 * Which required fields are still missing. Drives both the API gate and the
 * intake form's progress hints, so the two can never disagree.
 */
export function missingAnalysisFields(project: {
  targetCustomer?: string | null;
  problem?: string | null;
  proposedSolution?: string | null;
}): string[] {
  const result = analysisReadySchema.safeParse({
    targetCustomer: project.targetCustomer ?? "",
    problem: project.problem ?? "",
    proposedSolution: project.proposedSolution ?? "",
  });

  if (result.success) {
    return [];
  }

  return result.error.issues.map((issue) => String(issue.path[0]));
}
