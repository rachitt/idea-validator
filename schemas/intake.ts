import { z } from "zod";

/**
 * Intake Agent I/O (spec.md section 7).
 *
 * Every string carries a length bound. The schema is the enforcement point for
 * "the model returned something usable" — CLAUDE.md requires malformed output to
 * be rejected rather than repaired, so anything not expressible here has to be
 * caught by the agent's `validate` hook instead.
 */

export const intakeInputSchema = z.object({
  name: z.string().min(1).max(120),
  targetCustomer: z.string().min(1).max(200),
  problem: z.string().min(1).max(4000),
  proposedSolution: z.string().min(1).max(4000),
  buyer: z.string().max(200).nullable(),
  currentAlternative: z.string().max(4000).nullable(),
  pricingHypothesis: z.string().max(200).nullable(),
  distributionHypothesis: z.string().max(4000).nullable(),
  founderAdvantage: z.string().max(4000).nullable(),
  currentEvidenceSummary: z.string().max(4000).nullable(),
});

export type IntakeInput = z.infer<typeof intakeInputSchema>;

export const intakeOutputSchema = z.object({
  /** One or two sentences. The founder edits and confirms this before analysis. */
  ideaSummary: z.string().min(20).max(600),
  customerStatement: z.string().min(10).max(400),
  problemStatement: z.string().min(10).max(600),
  solutionStatement: z.string().min(10).max(600),
  /** Marked as a hypothesis because the founder may not have stated it. */
  buyerHypothesis: z.string().min(5).max(300),
  currentAlternativeHypothesis: z.string().min(5).max(400),
  /** Facts needed before the idea can be meaningfully analyzed. */
  missingCriticalInformation: z.array(z.string().min(5).max(300)).max(8),
  /** Things stated in more than one way, or too vague to test. */
  ambiguityFlags: z.array(z.string().min(5).max(300)).max(8),
});

export type IntakeOutput = z.infer<typeof intakeOutputSchema>;
