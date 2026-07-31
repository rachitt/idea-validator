import type {
  AssumptionCategory,
  AssumptionStatus,
  EvidenceStance,
  EvidenceStrength,
  EvidenceType,
  ExperimentStatus,
  ProjectStatus,
  Recommendation,
} from "@/lib/generated/prisma/enums";

/**
 * Every enum the interface shows gets a human label here rather than being
 * printed raw. design.md's UX writing rules apply to these strings: direct,
 * specific, skeptical without being discouraging.
 */

export type Tone = "support" | "contradict" | "caution" | "action" | "neutral";

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  draft: "Draft",
  analyzing: "Analyzing",
  active: "Active",
  paused: "Paused",
  validated_for_pilot: "Ready for pilot",
  invalidated: "Invalidated",
  archived: "Archived",
};

export const PROJECT_STATUS_TONE: Record<ProjectStatus, Tone> = {
  draft: "neutral",
  analyzing: "action",
  active: "action",
  paused: "caution",
  validated_for_pilot: "support",
  invalidated: "contradict",
  archived: "neutral",
};

export const ASSUMPTION_STATUS_LABEL: Record<AssumptionStatus, string> = {
  unverified: "Unverified",
  testing: "Testing",
  partially_supported: "Partially supported",
  supported: "Supported",
  contradicted: "Contradicted",
  invalidated: "Invalidated",
};

export const ASSUMPTION_STATUS_TONE: Record<AssumptionStatus, Tone> = {
  unverified: "caution",
  testing: "action",
  partially_supported: "caution",
  supported: "support",
  contradicted: "contradict",
  invalidated: "contradict",
};

export const ASSUMPTION_CATEGORY_LABEL: Record<AssumptionCategory, string> = {
  problem: "Problem",
  customer: "Customer",
  buyer: "Buyer",
  solution: "Solution",
  pricing: "Pricing",
  distribution: "Distribution",
  competition: "Competition",
  retention: "Retention",
  technical_feasibility: "Feasibility",
  economics: "Economics",
  founder_advantage: "Founder advantage",
  regulatory: "Regulatory",
  other: "Other",
};

export const EVIDENCE_STANCE_LABEL: Record<EvidenceStance, string> = {
  supporting: "Supports",
  contradicting: "Contradicts",
  neutral: "Context",
};

export const EVIDENCE_STANCE_TONE: Record<EvidenceStance, Tone> = {
  supporting: "support",
  contradicting: "contradict",
  neutral: "neutral",
};

export const EVIDENCE_STRENGTH_LABEL: Record<EvidenceStrength, string> = {
  very_weak: "Very weak",
  weak: "Weak",
  medium: "Medium",
  strong: "Strong",
  very_strong: "Very strong",
};

export const EVIDENCE_TYPE_LABEL: Record<EvidenceType, string> = {
  payment: "Payment",
  deposit: "Deposit",
  pilot: "Pilot",
  repeated_usage: "Repeated usage",
  referral: "Referral",
  demo_request: "Demo request",
  signup: "Signup",
  customer_interview: "Interview",
  survey: "Survey",
  public_discussion: "Public discussion",
  review: "Review",
  competitor_data: "Competitor data",
  market_report: "Market report",
  search_trend: "Search trend",
  founder_observation: "Founder observation",
  other: "Other",
};

export const EXPERIMENT_STATUS_LABEL: Record<ExperimentStatus, string> = {
  draft: "Draft",
  ready: "Ready",
  running: "Running",
  completed: "Completed",
  inconclusive: "Inconclusive",
  cancelled: "Cancelled",
};

export const EXPERIMENT_STATUS_TONE: Record<ExperimentStatus, Tone> = {
  draft: "neutral",
  ready: "action",
  running: "action",
  completed: "support",
  inconclusive: "caution",
  cancelled: "neutral",
};

/**
 * Recommendations are shown as sentences, not enum names — the decision banner
 * is the first thing a user reads (design.md, "Project Overview").
 */
export const RECOMMENDATION_LABEL: Record<Recommendation, string> = {
  insufficient_evidence: "Evidence is insufficient",
  clarify_problem: "Clarify the problem",
  narrow_customer: "Narrow the customer segment",
  test_willingness_to_pay: "Test willingness to pay",
  test_distribution: "Test distribution",
  run_concierge_pilot: "Run a concierge pilot",
  build_prototype: "Build a prototype",
  proceed_to_pilot: "Ready for a pilot",
  pause: "Pause this idea",
  invalidate: "Reconsider this idea",
};

export const RECOMMENDATION_TONE: Record<Recommendation, Tone> = {
  insufficient_evidence: "caution",
  clarify_problem: "caution",
  narrow_customer: "caution",
  test_willingness_to_pay: "action",
  test_distribution: "action",
  run_concierge_pilot: "action",
  build_prototype: "action",
  proceed_to_pilot: "support",
  pause: "caution",
  invalidate: "contradict",
};
