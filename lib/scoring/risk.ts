import { evidenceGap, type WeightableEvidence } from "./evidence-weights";

/**
 * Deterministic risk scoring (spec.md 6.4).
 *
 * spec.md gives the shape:
 *
 *   risk_score = importance_weight * uncertainty_weight
 *              * dependency_weight * evidence_gap_weight
 *
 * Multiplicative rather than additive, which is the important property: a
 * near-certain assumption cannot be dragged up the ranking by being important,
 * and an unimportant one cannot be dragged up by being unknown. Risk requires
 * every factor at once, which is what makes the top of the list actionable.
 *
 * Each factor maps onto a floor..1 band rather than 0..1 so that no single
 * input can zero out the product. An assumption with no evidence and moderate
 * importance should still rank above a settled one.
 *
 * This runs in application code, never in a model. CLAUDE.md: "LLMs may
 * recommend score adjustments, but application code must apply validated
 * scoring rules."
 */

export const RISK_FORMULA_VERSION = "v1";

type Band = { floor: number; label: string };

/**
 * A lower floor means a wider band, which means more influence on the result.
 *
 * Importance, uncertainty, and the evidence gap answer "how badly could this
 * hurt, and how little do we know" — they get wide bands. Dependency answers
 * "what order should we test in", which is a sequencing concern, so it gets a
 * deliberately narrow one. An assumption that would sink the company and has no
 * evidence behind it must rank near the top even when nothing else waits on it.
 */
const BANDS = {
  importance: { floor: 0.35, label: "Importance" },
  uncertainty: { floor: 0.3, label: "Uncertainty" },
  dependency: { floor: 0.8, label: "Dependency" },
  evidenceGap: { floor: 0.35, label: "Evidence gap" },
} as const satisfies Record<string, Band>;

type FactorKey = keyof typeof BANDS;

/** Smallest and largest achievable products, used to normalise onto 0-100. */
const MIN_PRODUCT = Object.values(BANDS).reduce(
  (product, band) => product * band.floor,
  1,
);
const MAX_PRODUCT = 1;

export type RiskFactor = {
  key: FactorKey;
  label: string;
  /** The 0-100 input value. */
  value: number;
  /** The floor..1 weight it produced. */
  weight: number;
};

export type RiskInputs = {
  importance: number;
  uncertainty: number;
  dependency: number;
  evidence: readonly WeightableEvidence[];
};

export type RiskAssessment = {
  score: number;
  formulaVersion: string;
  factors: RiskFactor[];
  /** Plain-language explanation. design.md requires the UI to explain the rank. */
  rationale: string;
};

export function assessRisk(inputs: RiskInputs): RiskAssessment {
  const gap = evidenceGap(inputs.evidence);

  const factors: RiskFactor[] = [
    factor("importance", inputs.importance),
    factor("uncertainty", inputs.uncertainty),
    factor("dependency", inputs.dependency),
    factor("evidenceGap", gap),
  ];

  const product = factors.reduce((total, entry) => total * entry.weight, 1);
  const normalised = (product - MIN_PRODUCT) / (MAX_PRODUCT - MIN_PRODUCT);
  const score = Math.round(clamp(normalised, 0, 1) * 100);

  return {
    score,
    formulaVersion: RISK_FORMULA_VERSION,
    factors,
    rationale: explain(score, factors, inputs.evidence.length),
  };
}

function factor(key: FactorKey, rawValue: number): RiskFactor {
  const band = BANDS[key];
  const value = clamp(Math.round(rawValue), 0, 100);

  return {
    key,
    label: band.label,
    value,
    weight: band.floor + (1 - band.floor) * (value / 100),
  };
}

/**
 * Names the two factors doing the most work, so the explanation says something
 * specific rather than restating the score.
 */
function explain(
  score: number,
  factors: readonly RiskFactor[],
  evidenceCount: number,
): string {
  const ranked = [...factors].sort((a, b) => b.value - a.value);
  const [first, second] = ranked;

  const band =
    score >= 70
      ? "This is one of the most dangerous assumptions in the project."
      : score >= 40
        ? "This carries meaningful risk."
        : "This is comparatively settled.";

  const drivers =
    first && second
      ? ` The score is driven mainly by ${first.label.toLowerCase()} (${first.value}) and ${second.label.toLowerCase()} (${second.value}).`
      : "";

  const evidence =
    evidenceCount === 0
      ? " No evidence has been linked to it yet."
      : ` ${evidenceCount} evidence ${evidenceCount === 1 ? "item is" : "items are"} linked to it.`;

  return `${band}${drivers}${evidence}`;
}

function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) {
    return min;
  }

  return Math.min(Math.max(value, min), max);
}
