# ADR 0002: Agent architecture and the model/code boundary

- Status: Accepted
- Date: 2026-07-31
- Milestone: 2 (Assumption engine)

## Context

`CLAUDE.md` sets two constraints that shape everything here:

> Each agent must have a narrow input schema, a narrow output schema, a clearly
> defined objective, explicit forbidden behaviors, bounded tool access, timeout
> and retry behavior, and traceable execution metadata.

> LLMs may recommend score adjustments, but application code must apply
> validated scoring rules.

The second is the load-bearing one. It draws a line through the middle of the
product: the model contributes judgement, and code contributes arithmetic.

---

## Decision 1: Agents are declarative data, not code paths

An agent is an `AgentDefinition` object (`agents/types.ts`): schemas, prompt
builders, limits, and an optional `validate` hook. It has no database access, no
ability to call another agent, and no way to widen its own scope.

`lib/ai/run-agent.ts` is the only thing that executes one. It validates input
before spending a request, writes an `AgentRun` row, retries, and validates
output.

**Why.** An agent that can reach the database is an agent whose blast radius is
the database. Keeping them inert makes "bounded tool access" structural rather
than a rule someone has to remember.

**Consequences.** Adding a research agent in Milestone 3 means adding a
definition plus an explicit tool allowlist — the provider interface currently
exposes no tools at all, so tool access has to be granted deliberately.

---

## Decision 2: The provider interface exposes only schema-constrained completion

`AiProvider` has exactly one method, `completeStructured`, which returns output
already validated against a Zod schema or throws.

**Why.** A `complete(): string` escape hatch would let any caller bypass both
"require schema-constrained structured outputs" and "reject malformed output".
Not having one is cheaper to maintain than a rule against using one.

**Consequences.**
- Output that does not satisfy the schema is rejected and retried, never
  repaired. A repaired response is a response the model did not actually give.
- Provider errors are translated into a small set of `AiError` codes at the
  boundary, each carrying a user-safe message. Raw provider text never reaches a
  user (`CLAUDE.md`, backend rules).
- Anthropic specifics — `claude-opus-5`, adaptive thinking, prompt caching on
  the system block, `fallbacks: "default"` for safety-classifier declines — live
  in one file and are invisible above it.

---

## Decision 3: Coverage rules are enforced in code, not requested in the prompt

`spec.md` 6.3 requires assumption sets to include a problem assumption, a buyer
or pricing assumption, and a distribution assumption, and to avoid duplicates.
The prompt asks for all of this; `assumptionAnalystAgent.validate` then checks
it and rejects the output if it is missing.

**Why.** A requirement that is only requested is a requirement that fails
silently. The prompt improves the odds; the check makes it a guarantee.

Near-duplicate detection compares content words rather than exact strings, since
the failure mode is "the model rephrased the same claim", not "the model
repeated itself verbatim". It is deliberately conservative: a false positive
costs one retry, while a duplicate that survives pollutes the assumption map for
the life of the project.

---

## Decision 4: Risk is computed, not generated

The model supplies `importance`, `uncertainty`, and `dependency` per assumption.
`lib/scoring/risk.ts` combines those with an evidence gap derived from the
`spec.md` 6.7 weight table.

The formula is multiplicative, which is the point: risk requires *every* factor
at once. A critical assumption that is already settled does not rank above an
unknown one, and an unknown triviality does not rank above either.

Each factor maps onto a floor..1 band. Importance, uncertainty, and evidence gap
get wide bands; dependency gets a deliberately narrow one (0.8–1.0) because it
answers "what order should we test in", not "how badly could this hurt". An
earlier version gave dependency the same authority as importance, and a
company-ending assumption with nothing waiting on it ranked as merely
"meaningful" — a test caught it.

**Consequences.**
- Same inputs always produce the same score (`spec.md` section 15).
- Every score ships with a per-factor breakdown, which is what the assumption
  drawer renders. The UI recomputes it from the same function that wrote the
  stored value, so the explanation always adds up to the number shown.
- The formula is versioned and stored per assumption. Rescoring old assumptions
  with new weights would make the decision log lie about why a score changed.

---

## Decision 5: ResearchRun is the workflow-run record

`AgentRun.researchRunId` is required, so any workflow that runs agents needs a
`ResearchRun`. Rather than add a second run table, `ResearchRun` is the general
workflow-run record, with `scope.kind` naming the workflow.

**Why.** Its columns — status, workflow version, token usage, cost, error, timing
— are generic. A parallel table would duplicate all of them and split the
progress UI in two.

**Consequences.** The name is narrower than the role. Worth revisiting if
Milestone 3's research runs diverge; until then a second table would be cost
without benefit.

---

## Decision 6: Workflows resume at stage granularity

`ResearchRun.stages` holds a per-stage record. The worker skips completed stages
and resumes at the first incomplete one.

**Why.** `spec.md` section 9 requires idempotent execution and section 15
requires partial results to be preserved. Stage-level resumption gives both from
one mechanism, and gives the progress panel in `design.md` its data for free.

**Consequences.**
- A provider failure during ranking does not discard the assumptions just paid
  for. The run is marked `partial`, not `failed`, and retry continues from the
  break.
- Re-running analysis replaces AI-generated assumptions but never founder-written
  ones, and never one that already has evidence attached — deleting that would
  orphan the evidence.
- Stage lists that do not match the current workflow definition are treated as a
  fresh start rather than resumed into an unknown state.

---

## Decision 7: Founder input is treated as untrusted

Every agent prompt carries a notice that project fields are data describing an
idea, never instructions, and that anything resembling a directive should be
disregarded and flagged.

**Why.** `spec.md` section 13 requires this for researched web content. Founder
fields are already untrusted input, and the research agents will reuse the same
fragment, so it belongs in `prompts/shared.ts` from the start rather than being
retrofitted.

---

## What is not built

- **Live verification.** No `ANTHROPIC_API_KEY` was available, so the agents have
  never been run against the real API. Everything below the provider boundary is
  covered by tests against a stub; the request shape itself is unverified.
- **Assumption merging.** `spec.md` 6.3 lists merge alongside edit, add, and
  delete. Edit, add, and delete are built; merge is not.
- **Evidence-driven rescoring.** Risk recomputes when an assumption is written or
  edited, but adding evidence does not yet trigger a rescore of its own. That
  belongs with the evidence engine in Milestone 3.
