# ADR 0001: Foundation stack decisions

- Status: Accepted
- Date: 2026-07-31
- Milestone: 1 (Foundation)

`AGENTS.md` requires the authentication provider, job runner, AI provider, and
migration workflow to be chosen before coding begins, and records worth keeping
to live in `docs/adr/`. This is that record.

---

## Context

`CLAUDE.md` fixes most of the stack already: Next.js, TypeScript, React,
Tailwind, PostgreSQL, Prisma, Anthropic for AI. Four things were left open.

The development machine runs PostgreSQL 17 via Homebrew on **port 5433** — port
5432 is occupied by a different, password-protected instance. This is easy to
trip over and is why `.env.example` names the port explicitly.

---

## Decision 1: Auth.js v5 with the Prisma adapter

Auth.js runs against our own PostgreSQL rather than a hosted identity service.

**Why.** `spec.md` sections 4, 5, and 12 put `User`, `Workspace`, and
`WorkspaceMember` at the centre of tenant isolation. A hosted provider would
mirror user records outside our database and split the join that every
authorization query depends on. Keeping identity in the same database means the
membership filter is a plain SQL join, which is exactly what
`lib/auth/access.ts` relies on.

Secondary reasons: no external account or API key is needed, and the app runs
offline.

**Consequences.**
- The Credentials provider forces the JWT session strategy — Auth.js does not
  issue database sessions for credentials. The `sessions` and `accounts` tables
  exist anyway so adding an OAuth provider later needs no migration.
- Password hashing is ours to own: bcrypt, cost 12, in `lib/auth/register.ts`.
- Password reset and email verification are not built. They are required before
  any real deployment.
- `requireUser()` re-reads the user from the database rather than trusting the
  JWT, so a deleted account stops working immediately instead of at token
  expiry.

**Rejected.** Clerk (mirrors user data outside our database, needs an account).
Supabase Auth (would move the database itself off local PostgreSQL — a larger
commitment than the auth decision warranted).

---

## Decision 2: DB-backed job runner

Background work will be driven by `ResearchRun` and `AgentRun` rows rather than
an external durable-execution service.

**Why.** `spec.md` section 9 wants persistent status, retries, dead-letter
handling, user-visible progress, cancellation, and token/cost tracking.
`spec.md` section 4 already models every one of those as a column, because the
UI has to display them. Adding Inngest would mean maintaining that state twice
and reconciling the two.

**Consequences.**
- The `research_runs` table carries `attemptCount` and `lockedAt`, and is
  indexed on `(status, lockedAt)` so a worker can claim work with
  `FOR UPDATE SKIP LOCKED`.
- Nothing runs the queue yet — Milestone 3 builds the worker. The schema is in
  place so it does not need a migration to arrive.
- Swapping in Inngest later means replacing the worker loop, not the state
  model.

**Rejected.** Inngest from the start (a second process to run locally and an
account for deploys, for state we must persist ourselves regardless).

---

## Decision 3: Prisma 7 with the `pg` driver adapter

**Why.** Prisma 7 compiles queries in the client and talks to PostgreSQL through
a driver adapter instead of a bundled Rust engine, so `@prisma/adapter-pg` and
`pg` are required rather than optional. The generated client lives at
`lib/generated/prisma` and is git-ignored; `pnpm db:generate` recreates it.

**Consequences.**
- Connection configuration lives in `prisma.config.ts`, not in the schema. The
  schema has no `url` field.
- `lib/db/client.ts` caches the pool on `globalThis` so hot reloads in
  development do not open a new pool per edit.
- Prisma warns that Node 26 is unsupported (it lists 20.19+, 22.12+, 24.0+).
  Everything works in practice, but this is worth remembering if a strange
  Prisma error appears.

---

## Decision 4: Deterministic idea summary before the Intake Agent

`lib/projects/summary.ts` composes the first-draft idea summary from the
founder's own words using string assembly, not a model.

**Why.** `spec.md` 6.1 requires a confirmation gate before any analysis starts,
and 6.2 forbids introducing unsupported business claims during normalization.
The gate is the part that carries the product principle, and it can be built and
tested now without an AI provider. Milestone 2 replaces the draft text with the
Intake Agent's output; the gate around it does not change.

**Consequences.** No `ANTHROPIC_API_KEY` is needed to run Milestone 1. The
summary reads plainly rather than well, which is the correct trade for now.
