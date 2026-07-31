import { AiError } from "@/lib/ai/errors";
import type {
  AiProvider,
  StructuredRequest,
  StructuredResponse,
} from "@/lib/ai/types";
import type { AssumptionCategory } from "@/lib/generated/prisma/enums";
import type { GeneratedAssumption } from "@/schemas/assumptions";

/**
 * A provider stub for tests.
 *
 * Replaces exactly one thing — the network call. Schema validation, the agent
 * runner's retry and metadata handling, coverage checks, scoring, and the
 * workflow state machine all stay real, which is what CLAUDE.md means by "do
 * not mock away the entire domain layer".
 *
 * Responses are queued, so a test can script a failure followed by a success
 * and assert that the retry path works.
 */

type Scripted =
  | { kind: "output"; value: unknown }
  | { kind: "error"; error: AiError };

export class FakeProvider implements AiProvider {
  readonly name = "fake";
  readonly requests: StructuredRequest<unknown>[] = [];
  private readonly queue: Scripted[] = [];

  /** Queues a raw value. Passed through the real schema, so it may be rejected. */
  pushOutput(value: unknown): this {
    this.queue.push({ kind: "output", value });
    return this;
  }

  pushError(error: AiError): this {
    this.queue.push({ kind: "error", error });
    return this;
  }

  get callCount(): number {
    return this.requests.length;
  }

  async completeStructured<T>(
    request: StructuredRequest<T>,
  ): Promise<StructuredResponse<T>> {
    this.requests.push(request as StructuredRequest<unknown>);

    const next = this.queue.shift();

    if (!next) {
      throw new AiError("provider_error", "FakeProvider ran out of responses");
    }

    if (next.kind === "error") {
      throw next.error;
    }

    // The real provider guarantees schema-valid output or throws; the stub
    // honours the same contract so callers cannot tell them apart.
    const parsed = request.schema.safeParse(next.value);

    if (!parsed.success) {
      throw new AiError("invalid_output", parsed.error.message);
    }

    return {
      output: parsed.data,
      model: "fake-model",
      latencyMs: 1,
      usage: {
        inputTokens: 100,
        outputTokens: 200,
        cacheReadTokens: 0,
        cacheCreationTokens: 0,
        estimatedCostUsd: 0.001,
      },
    };
  }
}

export function validIntakeOutput(overrides: Record<string, unknown> = {}) {
  return {
    ideaSummary:
      "A prospect-intelligence tool for small web-design agencies that scores local business websites and drafts client-ready audits.",
    customerStatement: "Web-design agencies with two to ten staff.",
    problemStatement:
      "Owners spend several hours a week manually looking for local businesses worth pitching.",
    solutionStatement:
      "Scans local business websites, scores them for common weaknesses, and generates an audit.",
    buyerHypothesis: "The agency owner or principal approves the purchase.",
    currentAlternativeHypothesis:
      "Google Maps searches, spreadsheets, and referrals.",
    missingCriticalInformation: [
      "How many hours per week owners actually spend on prospecting.",
    ],
    ambiguityFlags: [],
    ...overrides,
  };
}

/** A set that satisfies every spec.md 6.3 coverage rule. */
export function validAssumptionsOutput(
  overrides: Record<string, unknown> = {},
): { assumptions: GeneratedAssumption[] } {
  const assumptions: [AssumptionCategory, string][] = [
    ["problem", "Agency owners spend at least three hours a week manually identifying local prospects."],
    ["customer", "Agencies with two to ten staff do their own prospecting rather than outsourcing it."],
    ["buyer", "The agency owner can approve a recurring software purchase without further sign-off."],
    ["pricing", "Agencies will pay ninety-nine dollars a month for a prospecting tool of this kind."],
    ["distribution", "Agency owners can be reached reliably through cold outreach from public directories."],
    ["competition", "Existing prospecting tools do not already cover local website quality scoring."],
    ["solution", "An automated site score is accurate enough for an agency to send to a prospect unedited."],
    ["retention", "Agencies keep using a prospecting tool beyond the first two months of signup."],
    ["technical_feasibility", "Public website data is sufficient to score site quality without manual review."],
    ["economics", "The cost of scanning and scoring a site stays well below the monthly subscription price."],
  ];

  return {
    assumptions: assumptions.map(([category, statement], index) => ({
      statement,
      category,
      importance: 90 - index * 3,
      uncertainty: 85 - index * 2,
      dependency: 70 - index * 4,
      rationale: `This matters because the business model depends on ${category} holding up.`,
    })),
    ...overrides,
  };
}
