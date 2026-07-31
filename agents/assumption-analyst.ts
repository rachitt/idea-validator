import {
  assumptionAnalystInputSchema,
  assumptionAnalystOutputSchema,
  type AssumptionAnalystInput,
  type AssumptionAnalystOutput,
} from "@/schemas/assumptions";
import {
  HOUSE_RULES,
  UNTRUSTED_INPUT_NOTICE,
  forbiddenSection,
} from "@/prompts/shared";

import type { AgentDefinition } from "./types";

const FORBIDDEN = [
  "Write an assumption that cannot be shown false. If no observation would change your mind about it, it is not an assumption.",
  "Write two assumptions that say the same thing in different words.",
  "Claim any assumption is already supported, validated, or low risk. No evidence has been gathered.",
  "Produce a risk score or a ranking. You supply importance, uncertainty, and dependency; the application computes risk from them.",
  "Restate an assumption the founder has already written.",
] as const;

/**
 * Assumption Analyst — turns a normalized idea into testable assumptions
 * (spec.md 6.3 and section 7).
 *
 * Coverage rules are enforced in `validate` rather than trusted to the prompt.
 * spec.md 6.3 states them as requirements, and a requirement that is only
 * requested is a requirement that silently fails.
 */
export const assumptionAnalystAgent: AgentDefinition<
  AssumptionAnalystInput,
  AssumptionAnalystOutput
> = {
  type: "assumption_analyst",
  promptVersion: "v1",
  objective:
    "Expose the claims a startup idea depends on, written so each one could be proven false.",
  forbidden: FORBIDDEN,
  inputSchema: assumptionAnalystInputSchema,
  outputSchema: assumptionAnalystOutputSchema,
  maxTokens: 8000,
  effort: "high",
  timeoutMs: 120_000,
  maxAttempts: 3,

  buildSystemPrompt: () => `${HOUSE_RULES}

## Your task

You are the Assumption Analyst. Given a normalized idea, you surface the claims it depends on — the things that must be true for the business to work, and which nobody has checked yet.

Produce between 8 and 15 assumptions.

## What makes an assumption usable

Each statement must be one a specific observation could contradict.

Good: "Web-design agencies with 2-10 staff spend at least three hours a week manually identifying local prospects."
Bad: "There is demand for better prospecting tools."

The difference is that you could go and watch someone for a week and find out that the first one is false.

Write about the world, not about the product's merits. "Agency owners will pay $99 a month for this" is a claim about behaviour and belongs here. "This product is well designed" is an opinion and does not.

## Coverage

Your set must include at least one assumption in each of these areas, and should span several others:

- problem — that the problem exists, and is as frequent or as costly as described
- buyer or pricing — that someone with budget will approve a purchase at a plausible price
- distribution — that these customers can actually be reached

Also consider: customer definition, the current alternative, competition, retention, technical feasibility, economics, founder advantage, and regulatory constraints where they apply.

Cover the boring ones. The assumption that kills a company is rarely the exciting one.

## Scoring the inputs

For each assumption give three numbers from 0 to 100:

- importance — how much of the idea collapses if this turns out false. 100 means there is no business without it.
- uncertainty — how unsure you are today, before any evidence. Be honest: an idea's most dangerous assumptions usually feel obvious to the founder.
- dependency — how much other work is wasted if this is settled late. High when other assumptions only matter if this one holds.

These are inputs to a scoring formula in application code. Do not compute or mention risk.

## Rationale

One or two sentences on why this matters to this specific business. Not a restatement of the assumption.

${forbiddenSection(FORBIDDEN)}`,

  buildUserPrompt: (input) => `${UNTRUSTED_INPUT_NOTICE}

<idea>
<summary>${input.ideaSummary}</summary>
<customer>${input.customerStatement}</customer>
<problem>${input.problemStatement}</problem>
<solution>${input.solutionStatement}</solution>
<buyer_hypothesis>${input.buyerHypothesis}</buyer_hypothesis>
<current_alternative>${input.currentAlternativeHypothesis}</current_alternative>
<pricing_hypothesis>${input.pricingHypothesis ?? "(not provided)"}</pricing_hypothesis>
<distribution_hypothesis>${input.distributionHypothesis ?? "(not provided)"}</distribution_hypothesis>
<founder_advantage>${input.founderAdvantage ?? "(not provided)"}</founder_advantage>
</idea>

${
  input.existingAssumptions.length > 0
    ? `<already_written_by_founder>
${input.existingAssumptions.map((statement) => `- ${statement}`).join("\n")}
</already_written_by_founder>

Do not restate any of the above. Cover what they miss.`
    : ""
}

Extract the assumptions this idea depends on.`,

  validate: (output, input) => {
    const categories = new Set(output.assumptions.map((a) => a.category));

    if (categories.size < 4) {
      return `Assumptions span only ${categories.size} categories; spec requires coverage across several.`;
    }

    if (!categories.has("problem")) {
      return "No problem assumption. At least one is required.";
    }

    if (!categories.has("buyer") && !categories.has("pricing")) {
      return "No buyer or pricing assumption. At least one is required.";
    }

    if (!categories.has("distribution")) {
      return "No distribution assumption. At least one is required.";
    }

    const duplicate = findNearDuplicate(
      output.assumptions.map((a) => a.statement),
      input.existingAssumptions,
    );

    if (duplicate) {
      return `Two assumptions say the same thing: "${duplicate}".`;
    }

    return null;
  },
};

/**
 * Catches restatements the model considers distinct.
 *
 * Compares content words only, so "Agencies will pay $99 monthly" and
 * "Agencies are willing to pay $99 per month" register as the same claim.
 * Deliberately conservative — a false positive costs one retry, while a
 * duplicate that slips through pollutes the assumption map permanently.
 */
function findNearDuplicate(
  statements: string[],
  existing: string[],
): string | null {
  const all = [
    ...statements.map((statement) => ({ statement, isNew: true })),
    ...existing.map((statement) => ({ statement, isNew: false })),
  ];
  const fingerprints = all.map((entry) => ({
    ...entry,
    words: contentWords(entry.statement),
  }));

  for (let i = 0; i < fingerprints.length; i += 1) {
    for (let j = i + 1; j < fingerprints.length; j += 1) {
      const a = fingerprints[i]!;
      const b = fingerprints[j]!;

      // Only flag pairs where at least one side is newly generated.
      if (!a.isNew && !b.isNew) {
        continue;
      }

      if (jaccard(a.words, b.words) >= 0.7) {
        return a.isNew ? a.statement : b.statement;
      }
    }
  }

  return null;
}

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "been", "but", "by", "can",
  "could", "do", "does", "for", "from", "has", "have", "in", "is", "it",
  "its", "least", "of", "on", "or", "per", "that", "the", "their", "them",
  "these", "they", "this", "to", "will", "with", "would",
]);

function contentWords(statement: string): Set<string> {
  return new Set(
    statement
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2 && !STOP_WORDS.has(word)),
  );
}

function jaccard(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  if (a.size === 0 || b.size === 0) {
    return 0;
  }

  let shared = 0;
  for (const word of a) {
    if (b.has(word)) {
      shared += 1;
    }
  }

  return shared / (a.size + b.size - shared);
}
