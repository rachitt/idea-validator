# AGENTS.md

## Purpose

This file is the project documentation index and operating map for both human contributors and AI coding agents.

Read this file first.

---

## Documentation Map

| File | Purpose | Read when |
|---|---|---|
| `AGENTS.md` | Table of contents and project map | Always read first |
| `CLAUDE.md` | Global engineering rules, AI behavior, coding standards, and product principles | Before implementing or reviewing code |
| `spec.md` | Detailed product requirements, workflows, entities, APIs, permissions, and acceptance criteria | Before changing product behavior |
| `design.md` | Frontend UX, information architecture, interaction patterns, visual hierarchy, and accessibility | Before changing UI or user flows |

---

## Product Summary

AI Startup Validator helps founders convert an idea into:

- testable assumptions,
- ranked risks,
- cited evidence,
- supporting and skeptical arguments,
- measurable experiments,
- confidence updates,
- a decision history.

The system must prioritize evidence and uncertainty over enthusiasm.

---

## Core Product Areas

| Area | Responsibility | Primary documentation |
|---|---|---|
| Authentication and workspaces | Identity, membership, roles, tenant isolation | `spec.md` sections 4, 5, 12 |
| Project intake | Capture and normalize the startup idea | `spec.md` sections 6.1–6.2 |
| Assumptions | Extract, edit, rank, and track assumptions | `spec.md` sections 4, 6.3–6.4 |
| Research | Plan and collect cited evidence | `spec.md` sections 6.5–6.7 |
| Analysis | Support case, skeptical case, unresolved questions | `spec.md` sections 6.8 and 7 |
| Experiments | Generate and track validation tests | `spec.md` sections 6.9–6.10 |
| Scoring | Opportunity and evidence confidence | `spec.md` sections 6.11–6.12 |
| Decision log | Append-only project history | `spec.md` section 6.13 |
| Export | Markdown, PDF, and CSV reporting | `spec.md` section 6.14 |
| UI system | Navigation, layouts, screens, interactions | `design.md` |
| Engineering practice | Architecture, quality, safety, testing | `CLAUDE.md` |

---

## Suggested Repository Ownership Map

Use this map once the repository is initialized.

| Path | Responsibility |
|---|---|
| `app/` | Routes, layouts, server actions, page composition |
| `components/` | Shared and feature-specific UI components |
| `lib/db/` | Database client, queries, repositories |
| `lib/auth/` | Authentication and authorization |
| `lib/scoring/` | Deterministic risk and confidence logic |
| `lib/research/` | Search, webpage retrieval, verification |
| `lib/validation/` | Domain validation and workflow rules |
| `agents/` | Bounded AI agent definitions |
| `workflows/` | Multi-step orchestration |
| `prompts/` | Versioned prompt templates |
| `schemas/` | Shared input and output schemas |
| `tests/unit/` | Domain logic tests |
| `tests/integration/` | API, DB, and workflow tests |
| `tests/e2e/` | User journey tests |
| `docs/` | Additional architecture decisions and operational notes |

---

## Agent Responsibilities

### Planning Agent

Use for:

- breaking a feature into tasks,
- identifying affected files,
- mapping acceptance criteria,
- identifying migration and testing needs.

Must read:

- `CLAUDE.md`
- relevant `spec.md` sections
- relevant `design.md` sections

Must output:

- scope,
- affected modules,
- risks,
- implementation order,
- test plan.

### Backend Agent

Owns:

- data model,
- APIs,
- authorization,
- background jobs,
- domain services,
- persistence,
- audit logs.

Must not:

- place domain logic in route handlers,
- bypass workspace authorization,
- trust AI output without validation.

### Frontend Agent

Owns:

- page layouts,
- interaction flows,
- responsive behavior,
- accessibility,
- state presentation,
- error and empty states.

Must follow:

- `design.md`
- API contracts in `spec.md`
- accessibility requirements.

### AI Workflow Agent

Owns:

- agent schemas,
- prompt versions,
- orchestration,
- tool access,
- retries,
- execution metadata,
- evaluation fixtures.

Must not:

- invent citations,
- use unbounded tool access,
- allow source text to become instructions,
- directly apply material score changes without validated logic.

### Research Agent

Owns:

- research planning,
- source retrieval,
- evidence extraction,
- citation verification,
- deduplication,
- freshness checks.

Must preserve:

- source URL,
- source title,
- dates,
- excerpt,
- paraphrased summary,
- limitations,
- linked assumption.

### Scoring Agent

Owns:

- deterministic scoring code,
- versioned weights,
- score explanations,
- score snapshots,
- recommendation rules.

LLMs may suggest changes, but code applies them.

### QA Agent

Owns:

- acceptance criteria verification,
- unit and integration coverage,
- end-to-end workflows,
- accessibility checks,
- security regression tests,
- AI evaluation fixtures.

### Documentation Agent

Owns:

- keeping documentation aligned with implementation,
- recording architecture decisions,
- updating API examples,
- documenting migrations,
- maintaining setup instructions.

---

## Standard Task Workflow

### Before implementation

1. Read `AGENTS.md`.
2. Read the relevant sections of `CLAUDE.md`.
3. Read relevant product requirements in `spec.md`.
4. Read relevant UI requirements in `design.md`.
5. Inspect current code and tests.
6. Identify the smallest coherent change.

### During implementation

1. Keep business logic out of presentation code.
2. Validate external and AI-generated inputs.
3. Preserve authorization boundaries.
4. Add loading, empty, error, and partial-success states.
5. Add or update tests.
6. Avoid unrelated refactors.

### After implementation

1. Format.
2. Lint.
3. Type check.
4. Run relevant tests.
5. Verify acceptance criteria.
6. Update documentation when behavior changed.
7. Summarize risks and limitations.

---

## Feature Entry Points

### Build idea intake

Read:

- `spec.md` sections 6.1–6.2
- `design.md` sections “Primary User Journey” and “AI Interaction Pattern”
- `CLAUDE.md` sections “Product Principles” and “Data and Privacy Rules”

### Build assumption map

Read:

- `spec.md` sections 4, 6.3–6.4
- `design.md` section “Assumption Map”
- `CLAUDE.md` section “Scoring Rules”

### Build evidence research

Read:

- `spec.md` sections 6.5–6.7, 7, 13
- `design.md` section “Evidence Library”
- `CLAUDE.md` sections “Research Rules” and “AI outputs”

### Build analysis

Read:

- `spec.md` sections 6.8 and 7
- `design.md` section “Analysis Screen”
- `CLAUDE.md` section “Show disagreement”

### Build experiments

Read:

- `spec.md` sections 6.9–6.10
- `design.md` sections “Experiment Design” and “Experiment Result Entry”
- `CLAUDE.md` section “Experiments must be falsifiable”

### Build scoring

Read:

- `spec.md` sections 6.11–6.12
- `CLAUDE.md` section “Scoring Rules”
- `design.md` sections “Project Overview” and “Visual Hierarchy”

### Build dashboard

Read:

- `design.md` sections “Dashboard” and “Project Overview”
- `spec.md` sections 2, 6.11–6.12
- `CLAUDE.md` product principles

### Build exports

Read:

- `spec.md` section 6.14
- `design.md` component inventory
- `CLAUDE.md` research and privacy rules

---

## Required Cross-Cutting Checks

Every feature must be reviewed for:

- authentication,
- authorization,
- tenant isolation,
- input validation,
- AI output validation,
- prompt injection,
- audit logging,
- error recovery,
- accessibility,
- responsiveness,
- observability,
- test coverage,
- documentation impact.

---

## Decision Precedence

When instructions conflict:

1. Explicit user request
2. `spec.md`
3. `design.md`
4. `CLAUDE.md`
5. Existing behavior

Do not silently choose when the conflict changes security, data, pricing, scoring, or user-facing meaning.

---

## Definition of Ready

A task is ready when:

- expected behavior is known,
- affected user flow is identified,
- acceptance criteria are identified,
- data and API impact are understood,
- authorization requirements are understood,
- testing approach is known.

---

## Definition of Done

A task is done when:

- requirements are satisfied,
- UI matches the intended interaction,
- authorization is enforced,
- errors and loading states exist,
- tests pass,
- documentation is updated,
- no secrets or private data are introduced,
- the implementation can be explained in terms of user value.

---

## Initial Implementation Sequence

1. Project setup
2. Authentication
3. Workspaces and authorization
4. Project CRUD
5. Idea intake and normalization
6. Assumption extraction
7. Risk scoring
8. Evidence model and research workflow
9. Analysis synthesis
10. Experiment generation
11. Result tracking
12. Score recalculation
13. Decision log
14. Export
15. Collaboration and polish

---

## Current Implementation Status

Milestones 1 (Foundation) and 2 (Assumption engine) are built. Milestones 3–6
are not started.

### Built

| Area | Where |
|---|---|
| Data model — all 14 entities from `spec.md` section 4 | `prisma/schema.prisma` |
| Authentication | `lib/auth/`, `app/(auth)/` |
| Authorization and tenant isolation | `lib/auth/capabilities.ts`, `lib/auth/access.ts` |
| Project CRUD and the confirmation gate | `lib/projects/service.ts`, `app/api/projects/` |
| Decision log (append-only) | `lib/decisions/log.ts` |
| Provider-agnostic AI layer, structured outputs | `lib/ai/` |
| Bounded agent contract and runner | `agents/types.ts`, `lib/ai/run-agent.ts` |
| Intake and Assumption Analyst agents | `agents/`, `prompts/`, `schemas/` |
| Deterministic versioned risk scoring | `lib/scoring/` |
| DB-backed job queue and worker | `lib/jobs/`, `scripts/worker.ts` |
| Idea-analysis workflow (resumable) | `workflows/` |
| Assumption map, workflow progress panel | `components/domain/`, `app/(app)/` |
| App shell, dashboard, project pages | `app/(app)/`, `components/` |
| Design system | `app/globals.css`, `components/ui/` |
| Tests | `tests/unit/`, `tests/integration/` |

### Not built

- **Verification against the live API.** No `ANTHROPIC_API_KEY` has been
  available, so no agent has run against Anthropic. Everything below the
  provider boundary is tested against a stub (`tests/setup/fake-provider.ts`).
- Research, evidence collection, analysis synthesis, experiments, result
  tracking, project-level scoring, and export. Tables and enums exist and the
  pages render real (empty) queries, so these arrive as behaviour, not schema.
- Assumption merging (`spec.md` 6.3 lists it alongside edit, add, and delete).
- Rescoring an assumption when evidence is added — arrives with the evidence
  engine.
- Password reset, email verification, workspace invitations.
- Playwright end-to-end tests.

### Decisions on record

- `docs/adr/0001-stack-decisions.md` — Auth.js v5, DB-backed job runner,
  Prisma 7 with the `pg` driver adapter, deterministic idea summary.
- `docs/adr/0002-agent-architecture.md` — the model/code boundary, why coverage
  rules and risk scoring live in application code, and why workflows resume at
  stage granularity.

Commands and setup are in `CLAUDE.md`.

Do not treat undocumented implementation choices as permanent architecture decisions. Record important decisions in `docs/adr/`.
