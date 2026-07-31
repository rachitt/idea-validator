# CLAUDE.md

## Project Name

AI Startup Validator

## Purpose

AI Startup Validator is an evidence-backed validation workspace for founders evaluating B2B SaaS and AI product ideas.

The product must not behave like a generic business-plan generator. Its job is to help users:

1. Turn a vague idea into explicit assumptions.
2. Identify the assumptions most likely to kill the business.
3. Gather cited evidence for and against those assumptions.
4. Design fast, low-cost validation experiments.
5. Track real customer signals.
6. Update confidence as new evidence arrives.

The system should be skeptical, transparent, and action-oriented.

## Source of Truth

Read these files before making significant changes:

- `AGENTS.md` — project map and documentation table of contents.
- `spec.md` — product behavior, workflows, data model, API requirements, and acceptance criteria.
- `design.md` — frontend UX, information architecture, visual system, interaction behavior, and accessibility rules.

When requirements conflict, use this precedence:

1. Explicit user instruction
2. `spec.md`
3. `design.md`
4. `CLAUDE.md`
5. Existing implementation

Do not silently resolve meaningful conflicts. Record the conflict in the implementation notes or ask for clarification when the task cannot be completed safely without it.

---

## Product Principles

### 1. Evidence over enthusiasm

Do not tell users that an idea is good merely because the market sounds large or competitors exist.

Every meaningful claim should be associated with:

- supporting evidence,
- contradicting evidence,
- evidence strength,
- source,
- date collected,
- linked assumption.

### 2. Separate opportunity from confidence

The product must distinguish:

- `opportunity_score`: how attractive the idea appears,
- `evidence_confidence`: how much trustworthy evidence supports the assessment.

A promising idea with weak evidence must remain visibly uncertain.

### 3. Show disagreement

Do not flatten agent disagreements into a single generic summary.

The final synthesis should preserve:

- strongest supporting argument,
- strongest skeptical argument,
- unresolved questions,
- recommended next experiment.

### 4. Experiments must be falsifiable

Every validation experiment should include:

- hypothesis,
- target participant,
- action,
- success threshold,
- failure threshold,
- timebox,
- evidence strength,
- next decision.

Avoid vague recommendations such as “talk to users” or “test demand.”

### 5. Real behavior outranks stated interest

Evidence strength should generally follow this order:

1. Payment or deposit
2. Signed pilot or procurement commitment
3. Repeated usage
4. Referral or introduction
5. Demo request
6. Qualified signup
7. Interview statement
8. Survey response
9. Like, impression, or compliment

### 6. Be explicit about uncertainty

The product must use language such as:

- “The available evidence suggests…”
- “This remains unverified because…”
- “The current confidence is low due to…”
- “The next best test is…”

Avoid unsupported certainty.

---

## Recommended Technical Stack

Unless the repository already uses a different approved stack:

### Frontend

- Next.js
- TypeScript
- React
- Tailwind CSS
- shadcn/ui or equivalent accessible component primitives
- TanStack Query for server state
- React Hook Form with Zod validation

### Backend

Choose one:

- Next.js route handlers for a simple MVP, or
- FastAPI for a dedicated backend service

Preferred MVP architecture:

- Next.js application
- PostgreSQL
- Prisma ORM
- background jobs through Inngest, Trigger.dev, or equivalent
- object storage for exported reports
- PostHog for product analytics

### AI and research

- Anthropic API or Claude Agent SDK
- explicit workflow orchestration
- structured JSON outputs validated with schemas
- provider-agnostic interfaces where practical
- search and webpage-reading tools behind a tool abstraction layer

Do not introduce a heavy multi-agent framework unless the existing architecture requires it.

---

## Architecture Guidance

Prefer a deterministic workflow with bounded agent responsibilities.

Suggested workflow:

```text
Idea Intake
  -> Idea Normalization
  -> Assumption Extraction
  -> Risk Prioritization
  -> Evidence Planning
  -> Evidence Collection
  -> Support/Skeptic Analysis
  -> Synthesis
  -> Experiment Generation
  -> User Evidence Tracking
  -> Score Recalculation
```

Suggested agent roles:

- Intake Agent
- Assumption Analyst
- Market Research Agent
- Competitor Analyst
- Skeptical Investor
- Customer Advocate
- Distribution Analyst
- Technical Feasibility Analyst
- Economics Analyst
- Synthesis Agent
- Experiment Designer

Each agent must have:

- a narrow input schema,
- a narrow output schema,
- a clearly defined objective,
- explicit forbidden behaviors,
- bounded tool access,
- timeout and retry behavior,
- traceable execution metadata.

Do not allow agents to modify unrelated project state.

---

## Repository Conventions

Suggested structure:

```text
/
├── app/
│   ├── api/
│   ├── dashboard/
│   ├── projects/
│   ├── experiments/
│   └── settings/
├── components/
│   ├── ui/
│   ├── dashboard/
│   ├── evidence/
│   ├── assumptions/
│   └── experiments/
├── lib/
│   ├── ai/
│   ├── auth/
│   ├── db/
│   ├── scoring/
│   ├── research/
│   └── validation/
├── agents/
├── workflows/
├── prompts/
├── schemas/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── public/
├── AGENTS.md
├── CLAUDE.md
├── design.md
└── spec.md
```

Use feature-oriented modules when the repository grows.

---

## Coding Standards

### TypeScript

- Enable strict mode.
- Avoid `any`.
- Prefer discriminated unions for workflow states.
- Validate untrusted inputs with Zod.
- Keep domain logic outside React components.
- Keep API handlers thin.
- Prefer named exports.
- Use clear domain names rather than generic names such as `data`, `item`, or `result`.

### React

- Use server components where beneficial.
- Use client components only when interaction requires them.
- Avoid large monolithic components.
- Extract repeated stateful behavior into hooks.
- Include loading, empty, error, and partial-success states.
- Preserve accessibility when using custom components.

### Backend

- Validate every external input.
- Use transactions for multi-record writes.
- Make background jobs idempotent.
- Record workflow status and failure reasons.
- Do not expose raw provider errors to users.
- Avoid placing business logic directly in route handlers.

### AI outputs

- Require schema-constrained structured outputs.
- Reject malformed output.
- Store raw model output only when permitted and useful for debugging.
- Store prompt version, model, execution time, token usage, and tool calls.
- Do not trust model-generated URLs, citations, or numbers without validation.
- Never present invented citations.

---

## Data and Privacy Rules

The application may contain private startup ideas and interview notes.

Therefore:

- Enforce tenant isolation.
- Never expose one user’s projects to another.
- Treat startup ideas, evidence, and customer notes as confidential.
- Encrypt sensitive data at rest where supported.
- Do not use customer data for model training without explicit consent.
- Support deletion of projects and associated data.
- Redact secrets and API keys from logs.
- Store the minimum necessary personal data.
- Add audit logs for destructive or sensitive operations.

---

## Research Rules

When gathering evidence:

- Prefer primary sources.
- Preserve the source URL and source title.
- Record collection date.
- Distinguish facts from inference.
- Do not use one source to support multiple unrelated claims.
- Detect duplicated or syndicated content.
- Flag stale evidence.
- Avoid unsupported TAM calculations.
- Show assumptions behind every market-size estimate.
- Respect robots.txt, source terms, rate limits, and legal restrictions.

Research output should include:

```json
{
  "claim": "Agencies frequently use manual workflows for lead qualification.",
  "stance": "supporting",
  "sourceUrl": "https://example.com",
  "sourceTitle": "Example source",
  "publishedAt": "2026-01-10",
  "collectedAt": "2026-07-31",
  "excerpt": "Short compliant excerpt",
  "summary": "Paraphrased evidence",
  "strength": "medium",
  "relevance": 0.82,
  "linkedAssumptionId": "asm_123"
}
```

---

## Scoring Rules

Scores must be explainable.

Do not hardcode a single opaque score.

Minimum dimensions:

- problem severity,
- problem frequency,
- current spending,
- buyer clarity,
- market accessibility,
- competitive differentiation,
- technical feasibility,
- distribution feasibility,
- retention potential,
- founder advantage,
- evidence confidence.

Each score must expose:

- value,
- rationale,
- evidence count,
- strongest support,
- strongest contradiction,
- last updated time.

The scoring engine should be deterministic given the same structured evidence.

LLMs may recommend score adjustments, but application code must apply validated scoring rules.

---

## Testing Requirements

Every meaningful feature should include the appropriate tests.

Minimum expectations:

- unit tests for scoring logic,
- unit tests for assumption prioritization,
- schema validation tests,
- integration tests for workflow transitions,
- API authorization tests,
- background-job idempotency tests,
- end-to-end tests for the primary validation journey,
- accessibility checks for core screens.

Test fixtures must not contain real private customer data.

Do not mock away the entire domain layer. Test actual business behavior.

---

## Definition of Done

A task is complete only when:

- the implementation satisfies relevant acceptance criteria in `spec.md`,
- UI behavior follows `design.md`,
- loading and failure states exist,
- authorization and validation are enforced,
- tests are added or updated,
- documentation is updated when behavior changes,
- no new lint or type errors are introduced,
- secrets are not committed,
- migrations are included when the data model changes.

---

## Change Discipline

Before editing:

1. Read the relevant documentation.
2. Inspect the existing implementation.
3. Identify affected modules and tests.
4. Prefer the smallest coherent change.

After editing:

1. Run formatting.
2. Run lint.
3. Run type checking.
4. Run relevant tests.
5. Summarize changed behavior.
6. List any unresolved risks.

Do not rewrite unrelated files.

---

## Commands

The repository uses **pnpm**.

```bash
pnpm install
pnpm dev            # Next.js dev server on http://localhost:3000
pnpm worker         # job worker — run alongside `pnpm dev` for AI workflows
pnpm build          # production build
pnpm lint           # ESLint
pnpm typecheck      # tsc --noEmit
pnpm test           # Vitest (unit + integration)
pnpm test:watch     # Vitest in watch mode

pnpm db:generate    # regenerate the Prisma client into lib/generated/
pnpm db:migrate     # create and apply a migration
pnpm db:deploy      # apply existing migrations (CI and production)
pnpm db:reset       # drop, recreate, migrate, seed — destroys local data
pnpm db:seed        # demo founder and project for local development
pnpm db:studio      # Prisma Studio
```

First-time setup:

```bash
pnpm install
cp .env.example .env          # then fill in AUTH_SECRET: openssl rand -base64 32
createdb -p 5433 idea_validator
createdb -p 5433 idea_validator_test
pnpm db:migrate
pnpm db:seed
pnpm dev
```

`pnpm test:e2e` is not wired up yet. Playwright arrives with the end-to-end
journey in Milestone 6.

**Running an analysis locally** needs three things at once: `pnpm dev`,
`pnpm worker`, and `ANTHROPIC_API_KEY` in `.env`. Without the key the worker
refuses to start rather than claiming runs it would fail — enqueued runs simply
wait.

> **Local Postgres runs on port 5433, not 5432.** Port 5432 on this machine is
> held by a different, password-protected instance.

---

## Stack Decisions

Recorded in `docs/adr/0001-stack-decisions.md`. In short:

| Choice | Decision |
|---|---|
| Authentication | Auth.js v5, Credentials provider, Prisma adapter, JWT sessions |
| Database | PostgreSQL 17 (local, port 5433), Prisma 7 with the `pg` driver adapter |
| Background jobs | DB-backed — `ResearchRun` / `AgentRun` rows are the queue |
| AI provider | Anthropic API, from Milestone 2 |
| Testing | Vitest, with integration tests against a separate `idea_validator_test` database |
| Migrations | `prisma migrate`, configured through `prisma.config.ts` |

---

## Prohibited Product Behaviors

Do not:

- promise startup success,
- fabricate citations,
- fabricate interviews or customer evidence,
- claim a market is validated from web research alone,
- hide contradicting evidence,
- generate fake precision in TAM estimates,
- overwrite user-entered evidence without confirmation,
- classify a business as “good” or “bad” from a single aggregate score,
- make irreversible project changes without confirmation.

---

## Initial Build Priority

Build in this order:

1. Authentication and project isolation
2. Idea intake
3. Assumption map
4. Risk prioritization
5. Evidence collection and citation storage
6. Support vs. skeptic synthesis
7. Validation experiment generation
8. Manual evidence tracking
9. Explainable scoring
10. Export and collaboration

The MVP is complete when a founder can go from a raw idea to a prioritized, cited, and actionable validation plan.
