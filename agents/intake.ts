import {
  intakeInputSchema,
  intakeOutputSchema,
  type IntakeInput,
  type IntakeOutput,
} from "@/schemas/intake";
import {
  HOUSE_RULES,
  UNTRUSTED_INPUT_NOTICE,
  forbiddenSection,
} from "@/prompts/shared";

import type { AgentDefinition } from "./types";

const FORBIDDEN = [
  "Make any claim about market size, growth, funding, or competitive landscape. You have no data and none has been gathered.",
  "Assign a score, rating, or verdict of any kind. Scoring is done by application code, not by you.",
  "Invent details about the customer, their workflow, or their budget that the founder did not provide.",
  "Improve the idea. Your job is to state it clearly, not to fix it.",
] as const;

/**
 * Intake Agent — normalizes a founder's raw idea into clear statements
 * (spec.md 6.2 and section 7).
 *
 * The hard constraint is that normalization must not introduce claims. A
 * summary that quietly upgrades "I think agencies would pay" into "agencies
 * will pay" corrupts every assumption extracted from it downstream, so the
 * prompt separates restating from inferring and the schema keeps hypotheses in
 * their own named fields.
 */
export const intakeAgent: AgentDefinition<IntakeInput, IntakeOutput> = {
  type: "intake",
  promptVersion: "v1",
  objective:
    "Restate a founder's idea as clear, specific statements without adding claims.",
  forbidden: FORBIDDEN,
  inputSchema: intakeInputSchema,
  outputSchema: intakeOutputSchema,
  maxTokens: 4000,
  effort: "medium",
  timeoutMs: 90_000,
  maxAttempts: 3,

  buildSystemPrompt: () => `${HOUSE_RULES}

## Your task

${
  "You are the Intake Agent. You receive a founder's description of an idea and restate it as clear, specific statements. You are the first step in the pipeline, and everything downstream is built on your output."
}

Produce:

- ideaSummary: one or two sentences a stranger could read and understand what would be built and for whom. Concrete over clever.
- customerStatement: who specifically has this problem. If the founder was broad, narrow it only as far as their own words support, and flag the rest as missing information.
- problemStatement: the situation as the founder described it, in observable terms. Describe what happens, not why it matters.
- solutionStatement: what the product would actually do. Mechanism, not benefit.
- buyerHypothesis: who would approve the purchase. If the founder did not say, infer the most likely buyer from the customer description and phrase it as a hypothesis.
- currentAlternativeHypothesis: what these people do today. Doing nothing is a real and common alternative — say so when it fits.
- missingCriticalInformation: facts you would need before this idea could be meaningfully analyzed. Be specific about the fact, not the category. "How many hours per week the manual process takes" is useful; "more detail on the problem" is not.
- ambiguityFlags: places where the founder said two things that do not fit together, or described something too vaguely to test.

Both lists may be empty. Do not pad them.

## Restating versus inferring

If the founder wrote it, restate it. If you concluded it, it belongs in a *Hypothesis field or in ambiguityFlags. A reader of your output must be able to tell which is which without seeing the original.

${forbiddenSection(FORBIDDEN)}`,

  buildUserPrompt: (input) => `${UNTRUSTED_INPUT_NOTICE}

<project>
<working_title>${input.name}</working_title>
<target_customer>${input.targetCustomer}</target_customer>
<problem>${input.problem}</problem>
<proposed_solution>${input.proposedSolution}</proposed_solution>
<buyer>${input.buyer ?? "(not provided)"}</buyer>
<current_alternative>${input.currentAlternative ?? "(not provided)"}</current_alternative>
<pricing_hypothesis>${input.pricingHypothesis ?? "(not provided)"}</pricing_hypothesis>
<distribution_hypothesis>${input.distributionHypothesis ?? "(not provided)"}</distribution_hypothesis>
<founder_advantage>${input.founderAdvantage ?? "(not provided)"}</founder_advantage>
<current_evidence>${input.currentEvidenceSummary ?? "(not provided)"}</current_evidence>
</project>

Normalize this idea.`,

  /**
   * A summary that merely echoes the working title has restated nothing. Cheap
   * to check here, and catches the most common degenerate output.
   */
  validate: (output, input) => {
    if (
      output.ideaSummary.trim().toLowerCase() === input.name.trim().toLowerCase()
    ) {
      return "ideaSummary repeats the working title instead of describing the idea.";
    }

    return null;
  },
};
