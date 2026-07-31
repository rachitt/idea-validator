import type {
  EvidenceStrength,
  EvidenceType,
  VerificationStatus,
} from "@/lib/generated/prisma/enums";

/**
 * Evidence weighting (spec.md 6.7).
 *
 * The ordering encodes the product's central claim, from CLAUDE.md: real
 * behaviour outranks stated interest. A payment counts twenty times a survey
 * response, and that ratio is a deliberate product decision rather than a
 * tuning parameter — changing it changes what the product tells founders.
 *
 * Weights are versioned. Recomputing an old score with new weights would make
 * the decision log lie about why a score changed, so every ScoreSnapshot
 * records the version that produced it.
 */

export const EVIDENCE_WEIGHTS_VERSION = "v1";

/** spec.md 6.7, extended to cover every EvidenceType in the schema. */
export const EVIDENCE_TYPE_WEIGHT: Record<EvidenceType, number> = {
  payment: 1.0,
  deposit: 0.95,
  pilot: 0.95,
  repeated_usage: 0.9,
  referral: 0.8,
  demo_request: 0.65,
  signup: 0.55,
  customer_interview: 0.45,
  review: 0.35,
  competitor_data: 0.35,
  public_discussion: 0.25,
  market_report: 0.25,
  search_trend: 0.2,
  survey: 0.2,
  founder_observation: 0.15,
  other: 0.1,
};

/** The collector's own read on quality, applied on top of the type weight. */
export const STRENGTH_MULTIPLIER: Record<EvidenceStrength, number> = {
  very_strong: 1.0,
  strong: 0.85,
  medium: 0.65,
  weak: 0.4,
  very_weak: 0.2,
};

/**
 * Unverified evidence still counts, at a discount. Disputed evidence counts for
 * very little. Rejected evidence is filtered out before weighting rather than
 * given a zero, so it cannot drag an average around.
 */
export const VERIFICATION_MULTIPLIER: Record<VerificationStatus, number> = {
  verified: 1.0,
  unverified: 0.6,
  disputed: 0.25,
  rejected: 0,
};

export type WeightableEvidence = {
  type: EvidenceType;
  strength: EvidenceStrength;
  verificationStatus: VerificationStatus;
  /** 0-1. How directly this bears on the assumption. */
  relevanceScore: number;
};

/** Weight of one evidence item, 0-1. */
export function weighEvidence(evidence: WeightableEvidence): number {
  if (evidence.verificationStatus === "rejected") {
    return 0;
  }

  const relevance = clamp01(evidence.relevanceScore);

  return (
    EVIDENCE_TYPE_WEIGHT[evidence.type] *
    STRENGTH_MULTIPLIER[evidence.strength] *
    VERIFICATION_MULTIPLIER[evidence.verificationStatus] *
    relevance
  );
}

/**
 * How much is still unknown about an assumption, 0-100. 100 means nothing is
 * known; 0 is unreachable by design.
 *
 * Coverage saturates: the first strong item moves the number a long way and the
 * tenth barely does, because ten interviews are not ten times one interview.
 * A residual floor of 8 keeps the gap from ever reaching zero — CLAUDE.md
 * requires that a promising idea with weak evidence stay visibly uncertain, and
 * no amount of evidence makes a claim about the future certain.
 */
export function evidenceGap(evidence: readonly WeightableEvidence[]): number {
  const usable = evidence.filter(
    (item) => item.verificationStatus !== "rejected",
  );

  if (usable.length === 0) {
    return 100;
  }

  const coverage = usable.reduce((total, item) => total + weighEvidence(item), 0);

  // 1 - e^(-coverage) approaches 1 asymptotically: diminishing returns without
  // a hard cap on how much evidence can help.
  const satisfied = 1 - Math.exp(-coverage);

  return Math.round(8 + (100 - 8) * (1 - satisfied));
}

function clamp01(value: number): number {
  if (Number.isNaN(value)) {
    return 0;
  }

  return Math.min(Math.max(value, 0), 1);
}
