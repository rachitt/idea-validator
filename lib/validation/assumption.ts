import { z } from "zod";

import {
  AssumptionCategory,
  AssumptionStatus,
} from "@/lib/generated/prisma/enums";

/** Assumption input schemas (spec.md 6.3). */

const score = z.number().int().min(0).max(100);

export const createAssumptionSchema = z.object({
  statement: z
    .string()
    .trim()
    .min(20, "Write the assumption as a full statement someone could disprove.")
    .max(400, "Keep the statement to 400 characters or fewer."),
  category: z.enum(AssumptionCategory),
  importanceScore: score.default(50),
  uncertaintyScore: score.default(50),
  dependencyScore: score.default(50),
  rationale: z.string().trim().max(600).nullable().optional(),
});

export const updateAssumptionSchema = z
  .object({
    statement: z.string().trim().min(20).max(400).optional(),
    category: z.enum(AssumptionCategory).optional(),
    status: z.enum(AssumptionStatus).optional(),
    importanceScore: score.optional(),
    uncertaintyScore: score.optional(),
    dependencyScore: score.optional(),
    rationale: z.string().trim().max(600).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "No changes were supplied.",
  });

/**
 * spec.md 6.3: "deleting an assumption with linked evidence requires
 * confirmation". The confirmation is a required query parameter rather than a
 * UI-only dialog, so the guarantee holds for direct API callers too.
 */
export const deleteAssumptionQuerySchema = z.object({
  confirmEvidenceLoss: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
});

export const listAssumptionsQuerySchema = z.object({
  category: z.enum(AssumptionCategory).optional(),
  status: z.enum(AssumptionStatus).optional(),
});

export type CreateAssumptionInput = z.infer<typeof createAssumptionSchema>;
export type UpdateAssumptionInput = z.infer<typeof updateAssumptionSchema>;
