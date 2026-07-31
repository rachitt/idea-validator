import { describe, expect, it } from "vitest";

import {
  EVIDENCE_TYPE_WEIGHT,
  evidenceGap,
  weighEvidence,
  type WeightableEvidence,
} from "@/lib/scoring/evidence-weights";
import { RISK_FORMULA_VERSION, assessRisk } from "@/lib/scoring/risk";

function evidence(
  overrides: Partial<WeightableEvidence> = {},
): WeightableEvidence {
  return {
    type: "customer_interview",
    strength: "medium",
    verificationStatus: "verified",
    relevanceScore: 1,
    ...overrides,
  };
}

describe("evidence weighting", () => {
  it("ranks behaviour above stated interest", () => {
    // CLAUDE.md's evidence hierarchy, encoded as an ordering test so a future
    // weight edit cannot quietly invert it.
    const order = [
      "payment",
      "deposit",
      "repeated_usage",
      "referral",
      "demo_request",
      "signup",
      "customer_interview",
      "public_discussion",
      "survey",
    ] as const;

    for (let i = 1; i < order.length; i += 1) {
      expect(EVIDENCE_TYPE_WEIGHT[order[i - 1]!]).toBeGreaterThanOrEqual(
        EVIDENCE_TYPE_WEIGHT[order[i]!],
      );
    }

    expect(EVIDENCE_TYPE_WEIGHT.payment).toBeGreaterThan(
      EVIDENCE_TYPE_WEIGHT.survey * 4,
    );
  });

  it("gives rejected evidence no weight at all", () => {
    expect(
      weighEvidence(evidence({ verificationStatus: "rejected" })),
    ).toBe(0);
  });

  it("discounts unverified and disputed evidence", () => {
    const verified = weighEvidence(evidence({ verificationStatus: "verified" }));
    const unverified = weighEvidence(
      evidence({ verificationStatus: "unverified" }),
    );
    const disputed = weighEvidence(evidence({ verificationStatus: "disputed" }));

    expect(unverified).toBeLessThan(verified);
    expect(disputed).toBeLessThan(unverified);
  });

  it("scales weight by relevance", () => {
    const full = weighEvidence(evidence({ relevanceScore: 1 }));
    const partial = weighEvidence(evidence({ relevanceScore: 0.5 }));

    expect(partial).toBeCloseTo(full * 0.5, 10);
  });
});

describe("evidence gap", () => {
  it("is total when there is no evidence", () => {
    expect(evidenceGap([])).toBe(100);
  });

  it("treats rejected-only evidence as no evidence", () => {
    expect(
      evidenceGap([evidence({ verificationStatus: "rejected" })]),
    ).toBe(100);
  });

  it("never closes completely, no matter how much evidence arrives", () => {
    const overwhelming = Array.from({ length: 100 }, () =>
      evidence({ type: "payment", strength: "very_strong" }),
    );

    const gap = evidenceGap(overwhelming);

    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(15);
  });

  it("shows diminishing returns", () => {
    const one = evidenceGap([evidence({ type: "payment", strength: "strong" })]);
    const two = evidenceGap(
      Array.from({ length: 2 }, () =>
        evidence({ type: "payment", strength: "strong" }),
      ),
    );
    const three = evidenceGap(
      Array.from({ length: 3 }, () =>
        evidence({ type: "payment", strength: "strong" }),
      ),
    );

    expect(100 - one).toBeGreaterThan(two - three);
  });

  it("closes further for a payment than for a survey", () => {
    expect(evidenceGap([evidence({ type: "payment" })])).toBeLessThan(
      evidenceGap([evidence({ type: "survey" })]),
    );
  });
});

describe("risk scoring", () => {
  const baseline = {
    importance: 50,
    uncertainty: 50,
    dependency: 50,
    evidence: [],
  };

  it("is deterministic for identical inputs", () => {
    const a = assessRisk(baseline);
    const b = assessRisk({ ...baseline });

    expect(a.score).toBe(b.score);
    expect(a.rationale).toBe(b.rationale);
  });

  it("stays within 0-100 at both extremes", () => {
    const floor = assessRisk({
      importance: 0,
      uncertainty: 0,
      dependency: 0,
      evidence: Array.from({ length: 50 }, () =>
        evidence({ type: "payment", strength: "very_strong" }),
      ),
    });
    const ceiling = assessRisk({
      importance: 100,
      uncertainty: 100,
      dependency: 100,
      evidence: [],
    });

    expect(floor.score).toBeGreaterThanOrEqual(0);
    expect(ceiling.score).toBeLessThanOrEqual(100);
    expect(ceiling.score).toBeGreaterThan(floor.score);
  });

  it("rises with each factor independently", () => {
    const base = assessRisk(baseline).score;

    expect(assessRisk({ ...baseline, importance: 90 }).score).toBeGreaterThan(base);
    expect(assessRisk({ ...baseline, uncertainty: 90 }).score).toBeGreaterThan(base);
    expect(assessRisk({ ...baseline, dependency: 90 }).score).toBeGreaterThan(base);
  });

  it("falls as evidence accumulates", () => {
    const unevidenced = assessRisk(baseline).score;
    const evidenced = assessRisk({
      ...baseline,
      evidence: [evidence({ type: "payment", strength: "strong" })],
    }).score;

    expect(evidenced).toBeLessThan(unevidenced);
  });

  it("does not let importance alone dominate a settled assumption", () => {
    // The multiplicative form is the point: a critical but well-evidenced and
    // certain assumption must not outrank an unknown one.
    const criticalButKnown = assessRisk({
      importance: 100,
      uncertainty: 5,
      dependency: 50,
      evidence: Array.from({ length: 6 }, () =>
        evidence({ type: "payment", strength: "very_strong" }),
      ),
    });
    const moderateButUnknown = assessRisk({
      importance: 60,
      uncertainty: 90,
      dependency: 50,
      evidence: [],
    });

    expect(moderateButUnknown.score).toBeGreaterThan(criticalButKnown.score);
  });

  it("reports every factor with its input value", () => {
    const assessment = assessRisk({
      importance: 80,
      uncertainty: 70,
      dependency: 60,
      evidence: [],
    });

    expect(assessment.factors.map((f) => f.key)).toEqual([
      "importance",
      "uncertainty",
      "dependency",
      "evidenceGap",
    ]);
    expect(assessment.factors[0]?.value).toBe(80);
    expect(assessment.factors[3]?.value).toBe(100);
    expect(assessment.formulaVersion).toBe(RISK_FORMULA_VERSION);
  });

  it("explains the score by naming its largest drivers", () => {
    const assessment = assessRisk({
      importance: 95,
      uncertainty: 90,
      dependency: 20,
      evidence: [],
    });

    expect(assessment.rationale).toContain("dangerous");
    expect(assessment.rationale).toContain("evidence gap");
    expect(assessment.rationale).toContain("No evidence has been linked");
  });

  it("clamps out-of-range and NaN inputs instead of producing NaN", () => {
    const assessment = assessRisk({
      importance: 500,
      uncertainty: -20,
      dependency: Number.NaN,
      evidence: [],
    });

    expect(Number.isFinite(assessment.score)).toBe(true);
    expect(assessment.factors[0]?.value).toBe(100);
    expect(assessment.factors[1]?.value).toBe(0);
    expect(assessment.factors[2]?.value).toBe(0);
  });
});
