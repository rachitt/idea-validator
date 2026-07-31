# AI Startup Validator

An evidence-backed validation workspace for founders evaluating B2B SaaS and AI
product ideas.

It is not a business-plan generator and it does not predict success. It turns a
vague idea into explicit assumptions, ranks them by what it would cost you to be
wrong, gathers cited evidence for and against, and designs experiments with
thresholds decided in advance.

Two numbers stay separate throughout: how attractive the idea looks, and how
much trustworthy evidence supports that reading. A promising idea with weak
evidence stays visibly uncertain.

## Documentation

| File | What it covers |
|---|---|
| [`AGENTS.md`](AGENTS.md) | Project map and current implementation status — read first |
| [`CLAUDE.md`](CLAUDE.md) | Engineering rules, product principles, commands |
| [`spec.md`](spec.md) | Product requirements, entities, workflows, APIs, acceptance criteria |
| [`design.md`](design.md) | UX, information architecture, visual system, accessibility |
| [`docs/adr/`](docs/adr/) | Architecture decisions and why they were made |

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind v4 · PostgreSQL 17 · Prisma 7 ·
Auth.js v5 · Vitest

## Getting started

Requires Node 20+ and a local PostgreSQL.

```bash
pnpm install
cp .env.example .env          # fill in AUTH_SECRET: openssl rand -base64 32
createdb -p 5433 idea_validator
createdb -p 5433 idea_validator_test
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Then open http://localhost:3000 and sign in as `founder@example.test` with the
password printed by the seed script.

> This machine's Homebrew PostgreSQL listens on **5433**; port 5432 is held by a
> different instance. Adjust `DATABASE_URL` if yours differs.

To run an analysis you also need `ANTHROPIC_API_KEY` in `.env` and the job
worker running alongside the dev server:

```bash
pnpm worker
```

```bash
pnpm test        # unit and integration tests
pnpm lint
pnpm typecheck
```

## Status

**Milestone 1 (Foundation)** — authentication, workspaces, the full data model,
the authorization layer, project CRUD, the idea-confirmation gate, app shell.

**Milestone 2 (Assumption engine)** — the AI layer with schema-validated
structured outputs, two bounded agents (Intake and Assumption Analyst),
deterministic versioned risk scoring, a resumable job queue, and the assumption
map.

The agents have not yet been run against the live Anthropic API — no key was
available during development. Everything below the provider boundary is covered
by tests against a stub.

Research, evidence collection, analysis synthesis, experiments, and export are
specified but not built. See the status table in
[`AGENTS.md`](AGENTS.md#current-implementation-status).
