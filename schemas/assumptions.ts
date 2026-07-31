import { z } from "zod";

import { AssumptionCategory } from "@/lib/generated/prisma/enums";

/**
 * Assumption Analyst I/O (spec.md 6.3 and section 7).
 *
 * The scores here are the model's judgement about *this claim*, not a risk
 * ranking. Risk is computed from them by lib/scoring/risk.ts — CLAUDE.md
 * requires application code to apply scoring rules, so the model supplies
 * inputs and never the result.
 */

export const assumptionAnalystInputSchema = z.object({
  ideaSummary: z.string().min(1).max(600),
  customerStatement: z.string().min(1).max(400),
  problemStatement: z.string().min(1).max(600),
  solutionStatement: z.string().min(1).max(600),
  buyerHypothesis: z.string().min(1).max(300),
  currentAlternativeHypothesis: z.string().min(1).max(400),
  pricingHypothesis: z.string().max(200).nullable(),
  distributionHypothesis: z.string().max(4000).nullable(),
  founderAdvantage: z.string().max(4000).nullable(),
  /** Statements the founder already wrote, so the model does not restate them. */
  existingAssumptions: z.array(z.string().max(400)).max(50),
});

export type AssumptionAnalystInput = z.infer<
  typeof assumptionAnalystInputSchema
>;

export const generatedAssumptionSchema = z.object({
  /** A statement that could be shown false. Not a question, not a topic. */
  statement: z.string().min(20).max(400),
  category: z.enum(AssumptionCategory),
  /** How much of the idea collapses if this is false. 0-100. */
  importance: z.number().int().min(0).max(100),
  /** How unsure we are today, before any evidence. 0-100. */
  uncertainty: z.number().int().min(0).max(100),
  /** How much other work depends on this being settled first. 0-100. */
  dependency: z.number().int().min(0).max(100),
  /** Why it matters, in the founder's terms. Shown in the UI. */
  rationale: z.string().min(20).max(600),
});

export type GeneratedAssumption = z.infer<typeof generatedAssumptionSchema>;

export const assumptionAnalystOutputSchema = z.object({
  assumptions: z.array(generatedAssumptionSchema).min(8).max(15),
});

export type AssumptionAnalystOutput = z.infer<
  typeof assumptionAnalystOutputSchema
>;
