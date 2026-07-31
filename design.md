# design.md

## Product

AI Startup Validator

## Design Goal

Create a calm, evidence-first product that helps founders think clearly.

The interface should feel like a combination of:

- a research workspace,
- a decision-support system,
- an experiment tracker,
- a lightweight investment memo.

It must not feel like:

- a generic AI chatbot,
- a motivational startup coach,
- an overloaded analytics dashboard,
- a form-heavy consulting portal.

The primary emotional outcome is:

> “I know what is uncertain, why it matters, and what I should test next.”

---

## Target User

Primary user:

- solo founder,
- technical founder,
- product manager exploring a venture,
- early-stage team validating a B2B SaaS or AI product.

Typical context:

- limited time,
- incomplete evidence,
- strong personal bias toward the idea,
- uncertainty about what to test first,
- desire for a concrete next action.

---

## Core Experience

The product should guide the user through five mental stages:

1. Define the idea.
2. Expose assumptions.
3. Evaluate evidence.
4. Choose an experiment.
5. Update the decision.

The user should always know:

- where they are,
- what the system is doing,
- what remains uncertain,
- what action comes next.

---

## Information Architecture

Primary navigation:

```text
Dashboard
Projects
Experiments
Evidence Library
Templates
Settings
```

Inside a project:

```text
Overview
Assumptions
Evidence
Analysis
Experiments
Decision Log
```

Recommended desktop layout:

```text
┌──────────────────────────────────────────────────────────┐
│ Global navigation                                        │
├───────────────┬──────────────────────────────────────────┤
│ Project nav   │ Page header                              │
│               │                                          │
│ Overview      │ Main workspace                           │
│ Assumptions   │                                          │
│ Evidence      │                                          │
│ Analysis      │                                          │
│ Experiments   │                                          │
│ Decision Log  │                                          │
└───────────────┴──────────────────────────────────────────┘
```

On smaller screens, the project navigation becomes a drawer or horizontal tab scroller.

---

## Primary User Journey

### Step 1: New project

The entry point should say:

> What are you considering building?

The form should capture:

- idea name,
- target customer,
- problem,
- proposed solution,
- current alternative,
- expected price,
- current evidence,
- founder advantage.

Use progressive disclosure. Do not show every field at once.

Recommended structure:

1. Core idea
2. Customer and problem
3. Business model
4. Existing evidence

The user can save a draft at any time.

### Step 2: Clarification

After initial submission, the system displays a concise normalized idea statement.

Example:

> A prospect-intelligence platform for small web-design agencies that identifies local businesses with weak websites and generates client-ready sales audits.

The user can edit this before analysis begins.

### Step 3: Analysis progress

Do not show a fake chat transcript.

Show a structured progress screen:

```text
Extracting assumptions        Complete
Prioritizing risks            Complete
Collecting evidence           In progress
Reviewing contradictions      Waiting
Generating experiments        Waiting
```

Each step can reveal a short explanation.

The user may leave the page. Progress should persist.

### Step 4: Project overview

The overview must answer:

- What is the current verdict?
- How confident is the system?
- What is the riskiest assumption?
- What is the next best experiment?
- What changed recently?

### Step 5: Experiment execution

The user selects an experiment, records outcomes, and updates associated assumptions.

---

## Visual Hierarchy

Use a restrained hierarchy.

### Level 1

Page title and primary decision.

Example:

> Evidence is promising, but willingness to pay remains unverified.

### Level 2

Core status cards:

- Opportunity
- Evidence confidence
- Riskiest assumption
- Next experiment

### Level 3

Detailed evidence, reasoning, and activity.

Avoid showing ten equal-weight cards at the top of a page.

---

## Visual Language

### Overall tone

- calm,
- credible,
- analytical,
- modern,
- slightly editorial,
- not playful,
- not corporate-heavy.

### Shape

- medium corner radius,
- clear card boundaries,
- limited elevation,
- generous spacing,
- compact data rows,
- stronger visual treatment only for decisions and warnings.

### Color semantics

Do not use color as the only status indicator.

Recommended semantic roles:

- positive/supporting,
- negative/contradicting,
- caution/unverified,
- neutral/context,
- action/primary.

Use labels and icons in addition to color.

### Typography

Use a highly readable sans-serif for interface text.

Optional: use a restrained serif only for major research conclusions or report exports.

Typography scale should clearly distinguish:

- page title,
- section title,
- card title,
- body text,
- metadata,
- labels.

Avoid tiny metadata text.

---

## Dashboard

The dashboard should prioritize active decisions rather than vanity metrics.

Recommended sections:

### Continue validating

Cards for active projects showing:

- current status,
- confidence,
- riskiest assumption,
- next experiment,
- last activity.

### Needs attention

Examples:

- experiment overdue,
- contradictory evidence added,
- analysis failed,
- assumption has no evidence,
- decision review due.

### Recent evidence

Show the latest meaningful evidence, not every system event.

### New project

Prominent but not dominant.

Avoid large charts on the initial dashboard unless enough historical data exists.

---

## Project Overview

Recommended page order:

### 1. Decision banner

Example states:

- Explore further
- Run a payment test
- Narrow the customer segment
- Reconsider the idea
- Ready for a pilot
- Evidence insufficient

The banner should include:

- current recommendation,
- confidence,
- last updated,
- one-sentence rationale.

### 2. Key metrics

Display:

- opportunity score,
- evidence confidence,
- verified assumptions,
- contradicted assumptions.

Never show scores without labels explaining what they mean.

### 3. Riskiest assumption

Prominent card with:

- assumption statement,
- risk category,
- why it matters,
- supporting evidence,
- contradicting evidence,
- next test.

### 4. Next best experiment

Display:

- objective,
- target,
- timebox,
- success threshold,
- estimated effort,
- start action.

### 5. Evidence balance

A simple breakdown of:

- supporting,
- contradicting,
- neutral,
- stale,
- low-confidence.

### 6. Recent changes

Show score or decision changes and their causes.

---

## Assumption Map

The assumption map is a core screen.

Use a table or board with:

- assumption,
- category,
- risk,
- status,
- evidence confidence,
- linked experiment,
- last updated.

Recommended categories:

- Problem
- Customer
- Buyer
- Solution
- Pricing
- Distribution
- Competition
- Retention
- Feasibility
- Economics

Status options:

- Unverified
- Testing
- Partially supported
- Supported
- Contradicted
- Invalidated

Interactions:

- filter,
- sort by risk,
- open side panel,
- link evidence,
- create experiment,
- edit wording,
- mark as founder-entered or AI-generated.

The highest-risk unverified assumptions should appear first by default.

Do not represent the assumption map as a decorative network graph in the MVP.

---

## Evidence Library

Each evidence item should display:

- claim,
- stance,
- source,
- date,
- strength,
- linked assumption,
- short summary.

Evidence strength labels:

- Very strong
- Strong
- Medium
- Weak
- Very weak

Evidence types:

- Payment
- Pilot
- Usage
- Interview
- Survey
- Public discussion
- Review
- Competitor data
- Market report
- Search trend
- Founder observation
- Other

Use a split view:

```text
Evidence list | Evidence details
```

The detail pane should show:

- source metadata,
- excerpt,
- paraphrased summary,
- why it matters,
- limitations,
- linked assumptions,
- citation link,
- user notes.

Contradicting evidence must be as visible as supporting evidence.

---

## Analysis Screen

The analysis screen should be organized by argument, not by agent personality.

Recommended sections:

### Why this may work

Strongest supporting evidence and reasoning.

### Why this may fail

Strongest skeptical argument.

### What remains unknown

Unresolved questions.

### Strategic options

Examples:

- narrow segment,
- change buyer,
- change pricing,
- reposition product,
- test manually,
- stop.

Agent identities may be visible as metadata, but should not dominate the page.

---

## Experiment Design

Experiment cards must include:

- hypothesis,
- linked assumption,
- participant profile,
- method,
- success threshold,
- failure threshold,
- timebox,
- effort,
- estimated cost,
- evidence strength,
- status.

Experiment statuses:

- Draft
- Ready
- Running
- Completed
- Inconclusive
- Cancelled

Primary CTA examples:

- Start experiment
- Record result
- Invite participant
- Add evidence
- Complete experiment

Avoid a generic “Run” button without context.

---

## Experiment Result Entry

When recording a result, ask for:

- participant or source,
- observed behavior,
- quantitative result,
- qualitative notes,
- outcome,
- attached evidence,
- confidence,
- linked assumption updates.

The system may suggest an interpretation, but the user must confirm before scores change materially.

Show:

> This result would move “Agencies will pay monthly” from Unverified to Partially supported.

---

## Decision Log

The decision log creates trust.

Each entry should include:

- date,
- decision,
- rationale,
- evidence considered,
- score changes,
- author,
- whether AI suggested or user confirmed.

Examples:

- Narrowed target from all agencies to web-design agencies.
- Reduced price hypothesis from $149 to $49.
- Paused idea after failed payment test.
- Approved concierge pilot.

The log should be chronological and immutable except for corrections with audit history.

---

## AI Interaction Pattern

Use AI through structured actions, not an always-open chatbot.

Recommended actions:

- Rewrite assumption
- Find contradicting evidence
- Explain score
- Generate experiment
- Challenge this conclusion
- Summarize evidence
- Suggest a narrower segment

A contextual assistant drawer may exist, but it should reference the current project state.

The assistant must show when it is:

- analyzing existing data,
- searching external sources,
- making an inference,
- waiting for user confirmation.

---

## Loading States

For long-running analysis:

- show real workflow stages,
- persist progress,
- support refresh,
- show partial results when safe,
- provide retry for failed stages,
- never display indefinite generic spinners.

Example:

> 14 sources reviewed. 5 evidence items accepted. Competitor analysis is still running.

---

## Empty States

Empty states should teach the next action.

Examples:

### No evidence

> This assumption has no evidence yet. Add a source or create an experiment to test it.

### No experiments

> Start with the riskiest unverified assumption. The system can generate a test with measurable thresholds.

### No projects

> Create a project to turn an idea into assumptions, evidence, and a validation plan.

---

## Error States

Errors should include:

- what failed,
- what was preserved,
- what the user can do next.

Example:

> Competitor research failed after reviewing 3 sources. Your project and existing evidence are safe. Retry this step or continue with partial results.

Do not show raw provider errors.

---

## Accessibility

Minimum requirements:

- WCAG 2.2 AA target,
- keyboard navigation,
- visible focus indicators,
- semantic headings,
- descriptive labels,
- no color-only meaning,
- sufficient contrast,
- accessible tables,
- screen-reader announcements for workflow progress,
- reduced-motion support,
- clear error association with form fields.

Charts must include text summaries.

---

## Responsive Behavior

### Desktop

Use side navigation and split-pane evidence views.

### Tablet

Collapse secondary panels. Keep primary actions sticky when helpful.

### Mobile

Prioritize:

- decision,
- riskiest assumption,
- next experiment,
- result entry.

Convert tables to stacked cards where necessary.

Do not force horizontal scrolling for core workflows.

---

## UX Writing

Voice:

- direct,
- calm,
- specific,
- skeptical without being discouraging.

Use:

> Evidence is currently insufficient.

Not:

> Your idea is bad.

Use:

> Two interviews support this assumption, but no payment behavior has been observed.

Not:

> Customers love this.

Use:

> Run this test before building the product.

Not:

> You are ready to disrupt the market.

---

## Component Inventory

Core components:

- App shell
- Project switcher
- Project status badge
- Decision banner
- Score card
- Confidence meter
- Assumption table
- Assumption detail drawer
- Evidence row
- Evidence detail pane
- Citation link
- Contradiction badge
- Experiment card
- Experiment builder
- Result entry form
- Workflow progress panel
- Decision log timeline
- Empty state
- Error state
- Confirmation dialog
- Export preview

---

## Design Acceptance Criteria

The design is successful when a first-time user can answer these questions within 30 seconds of opening a project:

1. What is the current recommendation?
2. How confident is the system?
3. What is the riskiest assumption?
4. What evidence supports or contradicts it?
5. What should I do next?

The interface should make uncertainty easier to understand, not hide it behind polished AI output.
