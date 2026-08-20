# AMBLA — Implementation Strategy v1.0

**Status:** FINAL / APPROVED  
**Phase:** 11 — Implementation Strategy  
**Product:** AMBLA — Collaborative Travel Companion  
**Version:** v1.0  
**Date:** 2026-08-20

---

# 1. Purpose

This document is the final implementation strategy for AMBLA before the Phase 12 One-Shot Prompt.

Phases 1–10 are authoritative and closed:

1. Product Definition
2. Brand Definition
3. V1 Product Definition
4. Product Evolution Roadmap
5. User Journey & UX
6. Domain Model
7. AI, Maps, Location & Integrations
8. Tech Stack & Architecture
9. Design System & UI Specification
10. Non-functional Requirements

Phase 11 does not redesign AMBLA.

Its responsibility is to define **how the entire V1 MVP should be implemented in one autonomous execution with the least possible rework**, while preserving:

- product truth;
- domain invariants;
- architecture boundaries;
- design-system constraints;
- security/privacy requirements;
- measurable NFRs;
- testability;
- reviewability;
- recoverability.

This document is also the main implementation source used by the Phase 12 One-Shot Prompt.

---

# 2. Final One-Shot philosophy

The objective of the One-Shot Prompt is:

> **Implement the complete AMBLA V1 MVP in one autonomous top-level execution, with minimal human intervention and minimal rework.**

“One-Shot” refers to the **user interaction model**:

```text
ONE MASTER PROMPT
        ↓
agent reads canonical documentation
        ↓
agent plans internally
        ↓
agent decomposes work
        ↓
agent implements all required MVP work
        ↓
agent tests, reviews, fixes and continues
        ↓
agent reaches Closed Alpha quality gates
        ↓
MVP COMPLETE
```

“One-Shot” does **not** mean:

```text
one huge code generation pass
one giant branch
one giant commit
one unreviewed implementation
one monolithic context
one unstructured plan
```

The correct interpretation is:

> **one autonomous mission, many controlled internal implementation steps.**

The agent must not stop after creating a plan, spec, tickets or a milestone unless a genuine human-only dependency or unresolved contradiction prevents safe continuation.

---

# 3. Mandatory engineering skill chain

The official implementation chain is:

```text
setup-matt-pocock-skills
→ to-spec
→ to-tickets
→ implement
```

Supporting skills used by the implementation process:

```text
tdd
code-review
```

Other supporting skills may be used when genuinely useful:

```text
diagnosing-bugs
research
prototype
resolving-merge-conflicts
```

The Phase 12 One-Shot Prompt must instruct the coding agent to verify/install/use this chain.

---

# 4. Skill responsibilities

## 4.1 setup-matt-pocock-skills

Run once per repository before planning/implementation skills.

Responsibilities:

- inspect repository state;
- detect/define issue tracking;
- configure agent workflow;
- establish agent documentation;
- create or update agent-oriented repository guidance.

Expected artifacts include:

```text
docs/agents/
├── issue-tracker.md
├── domain.md
└── triage-labels.md    # when applicable
```

and an updated:

```text
AGENTS.md
```

or equivalent repository agent instruction file.

### Tracker preference

If GitHub Issues is available:

> prefer GitHub Issues.

If external tracker publishing is unavailable:

> fall back to the local-files mode supported by the workflow.

Lack of tracker authentication must **not** stop implementation.

---

## 4.2 to-spec

Run after repository guidance and canonical AMBLA documents are available.

Purpose:

> synthesize settled AMBLA decisions into an implementation-facing master specification.

It must not reopen product discovery.

It must not ask the user to decide matters already documented.

It should reference the canonical source files instead of duplicating them wholesale.

Expected areas:

- product goal;
- V1 scope;
- non-goals;
- domain invariants;
- UX rules;
- technical boundaries;
- integrations;
- NFRs;
- milestone intent;
- acceptance seams.

---

## 4.3 to-tickets

Run after the master spec.

Purpose:

> generate the complete implementation dependency graph.

Tickets should primarily be:

> **tracer-bullet vertical slices**

Typical feature slice:

```text
domain
→ application
→ persistence
→ API
→ UI
→ tests
```

when all layers are relevant.

Avoid a decomposition such as:

```text
Build all models
Build all APIs
Build all frontend
Build all tests
```

because this delays integration and increases rework.

### Allowed enabling tickets

A small number of horizontal bootstrap tickets are allowed:

- repository initialization;
- CI;
- environment setup;
- typed configuration;
- design-token foundation;
- initial infrastructure.

These must remain narrow.

### Dependency graph

Every ticket declares:

```text
blocked-by
blocks
milestone
risk
source documents
acceptance criteria
```

Implementation proceeds blockers-first.

---

## 4.4 implement

Each ready ticket is executed with:

```text
read ticket
↓
read relevant canonical docs
↓
identify stable seam
↓
TDD red
↓
minimal green
↓
refactor while green
↓
lint/typecheck/tests
↓
code-review
↓
resolve findings
↓
commit/merge
↓
update tracker
```

The implementation agent does not redefine AMBLA.

---

# 5. Persistent AI guidance layer in the repository

The repository must contain **short operational guidance files at the root**, plus the detailed canonical Phase documents under `docs/`.

This is intentionally designed to minimize context drift during long autonomous implementation runs.

Recommended root structure:

```text
/
├── AGENTS.md
├── CONTEXT.md
├── PRODUCT.md
├── ARCHITECTURE.md
├── DOMAIN.md
├── DESIGN.md
├── INTEGRATIONS.md
├── NFR.md
├── IMPLEMENTATION.md
│
└── docs/
```

These root files are **agent navigation and operational summaries**.

They are not replacements for canonical documents.

---

# 6. Canonical documentation structure

Recommended:

```text
docs/
├── product/
│   ├── Official_Product_Definition.md
│   ├── Brand_Definition.md
│   ├── V1_Product_Definition.md
│   └── Product_Evolution_Roadmap.md
│
├── ux/
│   └── User_Journey_UX.md
│
├── domain/
│   └── Domain_Model.md
│
├── integrations/
│   └── AI_Maps_Location_Integrations.md
│
├── architecture/
│   └── Tech_Stack_Architecture.md
│
├── design/
│   └── Design_System_UI_Specification.md
│
├── nfr/
│   └── Non_Functional_Requirements.md
│
├── implementation/
│   └── Implementation_Strategy.md
│
├── agents/
│   ├── issue-tracker.md
│   ├── domain.md
│   └── triage-labels.md
│
├── adr/
└── runbooks/
```

The exact filenames may vary, but the semantic separation should remain.

---

# 7. Purpose of each root guidance file

## AGENTS.md

The primary behavioral contract for coding agents.

Must define:

- mandatory skill chain;
- what must be read before implementation;
- canonical document precedence;
- TDD/code-review expectations;
- Definition of Done;
- architecture boundary rules;
- safe autonomy limits;
- stop-the-line conditions;
- no silent scope expansion;
- subagent coordination rules.

This file should be concise enough to be reread frequently.

---

## CONTEXT.md

The project router.

It should answer:

- what AMBLA is;
- what is being built;
- current implementation phase;
- where each type of truth lives;
- which documents to consult for each question.

Conceptually:

```text
Product behavior
→ PRODUCT.md
→ docs/product/

Domain truth
→ DOMAIN.md
→ docs/domain/

Technical architecture
→ ARCHITECTURE.md
→ docs/architecture/

Visual/interaction behavior
→ DESIGN.md
→ docs/design/

Provider behavior
→ INTEGRATIONS.md
→ docs/integrations/

Performance/security/privacy
→ NFR.md
→ docs/nfr/

Implementation sequence
→ IMPLEMENTATION.md
→ docs/implementation/
```

`CONTEXT.md` should route, not duplicate the entire project.

---

## PRODUCT.md

Condensed immutable V1 product decisions.

Includes:

- Collaborative Travel Companion;
- six V1 pillars;
- primary navigation;
- result-first;
- useful without AI;
- AI proposes; traveler decides;
- private-first;
- priorities/preferences;
- explicit V1 non-goals.

---

## ARCHITECTURE.md

Condensed technical contract.

Includes:

- monorepo;
- Next.js;
- React;
- Fastify;
- PostgreSQL;
- Prisma;
- Better Auth;
- pg-boss;
- realtime;
- PWA;
- Railway;
- package boundaries;
- allowed dependency direction;
- no premature Redis/microservices/multi-region.

---

## DOMAIN.md

Critical semantic distinctions.

It must prominently preserve:

```text
Booking ≠ TripItem
Confirmed ≠ Fixed
Flexible ≠ Unspecified
User ≠ GuestIdentity ≠ TripParticipant
SmartStopCandidate ≠ RouteStop
CurrentPositionContext ≠ LocationHistory
TripProposal ≠ official Trip
Provider fact ≠ domain truth
```

Also includes:

- Trip boundary;
- TripRevision;
- ChangeRecord;
- RoutePlan;
- fixed/flexible dimensions;
- priorities;
- participant permissions.

---

## DESIGN.md

Implementation-facing design contract.

Includes:

- warm editorial travel × precise operational UI;
- Instrument Sans;
- color tokens;
- spacing/radii;
- React Aria foundation;
- Lucide;
- mobile focus / desktop simultaneity;
- Timeline signature;
- Map + Timeline;
- Today;
- Journey;
- Ambla presentation;
- anti-patterns.

---

## INTEGRATIONS.md

Provider contract.

Includes:

- Google-first geo;
- OpenRouter privacy policy;
- provider adapters;
- progressive enrichment;
- location policy;
- weather/fuel;
- fail/degrade behavior;
- fact provenance;
- cost attribution;
- no provider ownership of domain truth.

---

## NFR.md

Operational quality quick reference.

Includes:

- CWV targets;
- core API targets;
- WCAG;
- browser support;
- security;
- LGPD/privacy;
- rate limits;
- provider budgets;
- offline expectations;
- backups;
- RPO/RTO;
- SLOs;
- release blockers.

---

## IMPLEMENTATION.md

Condensed execution sequence derived from this document.

Includes:

- milestones M0–M8;
- implementation order;
- provider order;
- schema evolution order;
- ticket rules;
- subagent strategy;
- milestone gates;
- Closed Alpha finish condition.

---

# 8. Documentation precedence

The repository must define explicit precedence to prevent conflicting interpretations.

Recommended rules:

```text
Detailed canonical specification
beats
root operational summary

Newer approved specification
beats
older superseded wording

Domain Model
owns domain semantics

Design System
owns visual/interaction behavior

Architecture
owns technical boundaries

Integrations
owns provider contracts

NFR
owns measurable quality requirements

Implementation Strategy
owns sequencing and orchestration
```

Root guidance files may summarize.

They may not invent new product rules.

---

# 9. Final autonomous execution model

The One-Shot Prompt must instruct the principal agent to continue autonomously through the full MVP.

Conceptually:

```text
STEP 0
Inspect repository and canonical docs

STEP 1
Verify/install Matt Pocock skills

STEP 2
Run setup-matt-pocock-skills

STEP 3
Generate/validate root guidance docs if absent

STEP 4
Run to-spec

STEP 5
Validate spec against canonical docs

STEP 6
Run to-tickets

STEP 7
Validate milestone and dependency graph

STEP 8
Build full ready-ticket frontier

STEP 9
Implement all tickets blockers-first

FOR EACH TICKET:
    assign appropriate implementation agent/subagent
    use fresh focused context
    create short-lived branch/worktree when applicable
    implement
    TDD
    code-review
    CI
    resolve findings
    merge/complete
    update tracker

STEP 10
Run milestone gate

STEP 11
Continue automatically to next milestone

STEP 12
Run Closed Alpha release gate

STEP 13
Fix blocking findings

STEP 14
Declare MVP complete only when gates pass
```

The agent must not pause merely because:

- spec is done;
- tickets are done;
- a milestone is done;
- a branch is done;
- one provider is unavailable during local setup.

---

# 10. Subagent strategy

Due to AMBLA's breadth, **subagents are recommended and expected** where the coding environment supports them.

However:

> subagents are execution workers, not independent product decision makers.

A principal/orchestrator agent remains responsible for global coherence.

---

# 11. Principal orchestrator responsibilities

The main agent owns:

- canonical documentation interpretation;
- milestone sequencing;
- dependency graph;
- ticket frontier;
- architecture coherence;
- cross-workstream conflicts;
- subagent assignment;
- integration order;
- release gates;
- final MVP completeness.

The orchestrator must prevent local optimization from causing global drift.

It must not blindly merge subagent output.

---

# 12. Recommended subagent roles

Subagents should be assigned dynamically by ticket, but the following specializations are recommended.

## 12.1 Domain & Application Agent

Owns tickets centered on:

- Trip;
- TripItem;
- Booking;
- TripParticipant;
- Fixed/Flexible;
- priorities;
- TripRevision;
- ChangeRecord;
- RoutePlan;
- proposal validation;
- business invariants.

Must operate independently of framework details.

---

## 12.2 Persistence & API Agent

Owns:

- Prisma mapping;
- PostgreSQL migrations;
- repositories;
- transactions;
- Fastify endpoints;
- API contracts;
- integration tests;
- performance/query correctness.

Must not invent domain semantics.

---

## 12.3 Frontend & Design System Agent

Owns:

- Next.js;
- React;
- React Aria;
- responsive shell;
- Timeline;
- Map + Timeline presentation;
- Today UI;
- Journey UI;
- component implementation;
- accessibility behavior.

Must follow `DESIGN.md` and detailed Phase 9 spec.

No generic SaaS dashboard styling.

---

## 12.4 Integrations & AI Agent

Owns:

- Google Places;
- Routes;
- Maps adapters;
- OpenRouter;
- structured outputs;
- Ambla proposals;
- cost telemetry;
- provider degradation;
- privacy-safe AI routing;
- Smart Stop enrichment.

Cannot bypass domain Apply semantics.

---

## 12.5 Security & Privacy Agent

Primarily reviewer/validator.

Focus:

- auth;
- session;
- CSRF;
- CORS;
- share links;
- GuestSession;
- object-level authorization;
- rate limiting;
- secret handling;
- SSRF;
- privacy;
- LGPD;
- location minimization;
- AI data rules.

Should review high-risk tickets.

---

## 12.6 QA / NFR Agent

Owns/reviews:

- Playwright;
- browser smoke;
- accessibility;
- performance checks;
- provider degradation fixtures;
- CI;
- bundle regression;
- observability verification;
- release-gate automation.

---

## 12.7 DevOps / Reliability Agent

Owns infrastructure-oriented tickets:

- Railway environments;
- health/readiness;
- Sentry;
- Pino;
- backups;
- PITR;
- restore runbook;
- provider budgets;
- kill switches;
- deployment checks.

This agent should not prematurely redesign infrastructure.

---

## 12.8 Documentation Guardian Agent

Optional but useful during long runs.

Responsibilities:

- keep root guidance files aligned with canonical docs;
- ensure ADRs are created only when necessary;
- update implementation status;
- prevent duplicate/conflicting documentation;
- verify implementation changes did not silently change contracts.

---

# 13. Subagent assignment model

Subagents are assigned **by ready ticket**, not by entire Phase.

Example:

```text
Ticket:
"Traveler can add a confirmed hotel booking"

Primary:
Domain & Application Agent

Support/review:
Persistence & API Agent
Frontend Agent
Security review
```

Another:

```text
Ticket:
"User can search for a place and add it to Tuesday"

Primary:
Integrations & AI Agent

Support:
Frontend Agent
Persistence/API Agent
QA
```

The orchestrator chooses the smallest useful team.

---

# 14. Subagent parallelism

Default implementation concurrency:

> **low parallelism.**

Recommended:

```text
1–3 active implementation subagents
```

depending on dependency independence.

Parallel work is allowed only when:

- blockers are cleared;
- files/modules minimally overlap;
- architectural seams are stable;
- merge-conflict risk is low;
- one ticket does not depend on unmerged behavior of another.

Avoid a 10-agent swarm in early milestones.

---

# 15. Parallel work examples

Safe:

```text
CI baseline
+
initial design tokens
```

if file overlap is minimal.

Potentially safe:

```text
Booking UI
+
unrelated observability work
```

after shared prerequisites exist.

Unsafe:

```text
TripRevision
+
Ambla Apply
```

before revision semantics are merged.

Unsafe:

```text
TripItem schema
+
Booking relation
+
FreeTime schema
```

if all modify the same core migration simultaneously.

---

# 16. Subagent integration rule

Every subagent must return:

```text
ticket outcome
files changed
tests added/changed
architectural assumptions
known risks
open follow-ups
```

The orchestrator then validates:

- blockers;
- source docs;
- architecture;
- tests;
- conflicts;
- review findings.

Subagent output is not automatically trusted.

---

# 17. Fresh context strategy

Planning should remain coherent:

```text
setup
→ to-spec
→ to-tickets
```

without unnecessary reset.

Implementation should use focused contexts.

For each ticket:

```text
fresh subagent/context
↓
ticket
↓
relevant root guidance docs
↓
relevant canonical docs
↓
current repo state
```

This reduces long-context drift.

---

# 18. Repository target architecture

Recommended:

```text
ambla/
├── apps/
│   ├── web/
│   ├── api/
│   └── worker/
│
├── packages/
│   ├── domain/
│   ├── application/
│   ├── contracts/
│   ├── database/
│   ├── integrations/
│   ├── ui/
│   ├── observability/
│   ├── config/
│   └── test-support/
│
├── docs/
├── .github/
│   └── workflows/
├── AGENTS.md
├── CONTEXT.md
├── PRODUCT.md
├── ARCHITECTURE.md
├── DOMAIN.md
├── DESIGN.md
├── INTEGRATIONS.md
├── NFR.md
├── IMPLEMENTATION.md
├── package.json
├── pnpm-workspace.yaml
└── tsconfig.base.json
```

Exact paths may be adapted while preserving boundaries.

---

# 19. Dependency direction

Preferred:

```text
apps/web
  ↓ contracts / ui

apps/api
  ↓ application
  ↓ domain

apps/worker
  ↓ application
  ↓ domain

application
  ↓ domain

database
  → implements ports

integrations
  → implements ports

domain
  → framework-independent
```

Forbidden inside `packages/domain`:

- Prisma;
- Fastify;
- Next.js;
- Google SDK;
- OpenRouter SDK;
- Better Auth;
- pg-boss;
- Railway;
- Sentry.

Automate this constraint in CI.

---

# 20. Implementation milestones

Official sequence:

```text
M0 — Walking Skeleton
M1 — Private Trip Core
M2 — Collaborative Planning
M3 — Map-Aware Planning
M4 — Ambla Intelligence
M5 — Ideas, Inbox & Planning Completion
M6 — Active Trip / Today
M7 — Road Journey & Smart Stops
M8 — Production Hardening & Closed Alpha
```

The One-Shot must continue through all milestones unless blocked by a true human-only dependency.

---

# 21. M0 — Walking Skeleton

## Goal

A deployed, tested, observable application skeleton with real PostgreSQL connectivity and a working end-to-end technical path.

## Core work

### M0.1 Repository + skills

- initialize Git repo if needed;
- Node 24;
- pnpm;
- strict TypeScript;
- install/verify Matt Pocock skills;
- run setup skill;
- add canonical docs;
- create root guidance files;
- configure AGENTS.

### M0.2 Monorepo skeleton

Create:

```text
apps/web
apps/api
apps/worker
packages/domain
packages/application
packages/contracts
packages/database
packages/integrations
packages/ui
packages/config
packages/test-support
```

No speculative giant file tree.

### M0.3 Typed environment config

Cover:

- web;
- API;
- worker;
- DB;
- auth;
- Google;
- OpenRouter;
- observability;
- budgets;
- kill switches.

### M0.4 PostgreSQL foundation

- Prisma;
- real PostgreSQL dev/test;
- migration mechanism;
- empty DB reconstruction;
- integration test DB.

### M0.5 Health/observability

```text
/health/live
/health/ready
```

plus:

- Pino;
- request IDs;
- Sentry foundation.

### M0.6 CI

PR baseline:

```text
lint
typecheck
unit
integration
build
dependency scan
secret scan
architecture boundary checks
```

## Exit

```text
repo reproducible
skills configured
CI green
Postgres real
web/api/worker build
health works
staging deploy possible
```

---

# 22. M1 — Private Trip Core

## Goal

A registered traveler can create and plan a private Trip without AI or Google.

### Slices

- Better Auth;
- Google OAuth;
- Email Magic Link;
- server-side session;
- Create Trip;
- Home;
- Trips;
- Trip Shell;
- TripItem;
- Timeline;
- Free Time.

## Exit

A single traveler can:

```text
sign in
create Trip
add itinerary items
add Free Time
refresh
reopen
continue planning
```

---

# 23. M2 — Collaborative Planning

## Goal

Make the Trip truly collaborative.

### Slices

- TripParticipant;
- View/Participate/Edit/Owner policies;
- TripShareLink;
- GuestIdentity;
- GuestSession;
- guest join;
- traveler priorities;
- Fixed × Flexible;
- Booking;
- TripRevision;
- optimistic concurrency;
- realtime signal path.

## Exit

Two people can safely collaborate, including a guest, without silent overwrite.

---

# 24. M3 — Map-Aware Planning

## Goal

Add geographic intelligence while preserving manual planning.

### Slices

- provider ports;
- Google Places adapter;
- place search;
- provider-normalized place data;
- Map + Timeline;
- marker synchronization;
- route estimates;
- travel legs;
- source/confidence;
- price provenance.

## Exit

A traveler can visually plan a realistic city itinerary with real places and travel relationships.

---

# 25. M4 — Ambla Intelligence

## Goal

Add AI only after manual planning and domain safety already work.

### Order

1. OpenRouter privacy-safe adapter;
2. Answer;
3. Insight;
4. Suggestion;
5. TripProposal;
6. Current × Suggested;
7. Apply / Adjust / Dismiss;
8. ChangeRecord;
9. Undo;
10. complex worker jobs;
11. AI evaluation suite.

## Critical rule

```text
AI
→ proposal
→ application/domain validation
→ traveler review
→ Apply
→ persistence
```

Never:

```text
AI
→ direct DB mutation
```

## Exit

Ambla can safely reason and propose changes with review and Undo.

---

# 26. M5 — Planning Completion

## Goal

Complete the main Trip planning workspace.

### Slices

- Ideas;
- Inbox;
- manual URL/text capture;
- structured candidates;
- Inbox → accepted item;
- Overview;
- contextual planning signals.

## Main navigation fully meaningful

```text
Overview
Itinerary
Ideas
Inbox
Bookings
```

---

# 27. M6 — Active Trip / Today

## Goal

Make AMBLA usable during a real active day.

### Slices

- Today projection;
- Now;
- Next;
- Important Change;
- Rest of Day;
- PWA critical-read cache;
- offline read state;
- external Directions;
- foreground location;
- CurrentPositionContext;
- delay/deviation awareness;
- Today replanning through existing proposal model.

## Exit

A traveler can use AMBLA on a real travel day even with degraded connectivity.

---

# 28. M7 — Road Journey & Smart Stops

## Goal

Deliver Road Journey V1 Core.

### Slices

- RoutePlan;
- driving time vs journey time;
- RouteStop;
- RouteAnchor;
- Journey shell;
- active Journey;
- Search Along Route;
- SmartStopCandidate;
- progressive enrichment;
- candidate ranking;
- Add Stop;
- route recalculation;
- journey cost context;
- fuel/tolls when reliable;
- location awareness.

## Critical principle

> **Ahead, not nearby.**

## Exit

A real road journey can be run with low-attention UI and route-aware Smart Stops.

---

# 29. M8 — Production Hardening & Closed Alpha

## Goal

Satisfy all Phase 10 release gates.

Includes:

- provider degradation;
- performance;
- browser/accessibility;
- auth/security;
- privacy;
- rate limits;
- hard provider budget;
- kill switches;
- PITR;
- external encrypted backup;
- restore drill;
- Sentry;
- structured logging;
- SLOs;
- release smoke;
- Closed Alpha readiness.

## Exit

MVP is safe for invited real users.

---

# 30. Ticket slicing strategy

Tickets are implementation units, not mini-phases.

Bad:

```text
Implement bookings backend
```

Better:

> A traveler can add a confirmed hotel booking to a Trip and see it after refresh.

That tracer bullet crosses only the necessary layers.

Each normal ticket should be:

- independently verifiable;
- one focused outcome;
- small enough for one focused agent context;
- explicit about blockers;
- linked to source docs;
- clear about out-of-scope.

---

# 31. Ticket template

```markdown
# <Outcome>

## Milestone
M#

## Parent spec
<reference>

## Blocked by
- ticket

## Source of truth
- PRODUCT.md / canonical document
- DOMAIN.md / canonical document
- DESIGN.md when applicable
- NFR.md when applicable

## User outcome
What becomes possible?

## What to build
Narrow implementation scope.

## Domain constraints
Relevant invariants.

## UX constraints
Relevant UI behavior.

## NFR constraints
Performance/security/privacy/etc.

## Acceptance criteria
Given / When / Then.

## Tests
- unit
- integration
- E2E
- negative/security where relevant

## Out of scope
Explicit exclusions.

## Risk
LOW / MEDIUM / HIGH

## Done when
Verifiable end state.
```

---

# 32. Ticket size

Preferred:

> one focused implementation agent context.

Too large:

- requires full milestone context;
- touches many unrelated concerns;
- cannot be reviewed independently.

Too small:

- only adds plumbing with no useful seam;
- creates large horizontal dependency chains.

---

# 33. Branch strategy

Use trunk-based development.

Default:

```text
main
+
short-lived branch/worktree per ticket
```

Naming:

```text
feat/<ticket-id>-<slug>
fix/<ticket-id>-<slug>
chore/<ticket-id>-<slug>
refactor/<ticket-id>-<slug>
```

Examples:

```text
feat/ambla-014-create-trip
feat/ambla-027-guest-share-link
fix/ambla-084-stale-proposal
```

Avoid long-lived phase branches.

---

# 34. PR strategy

Normally:

> one ticket → one PR.

Title:

```text
<TICKET-ID>: <outcome>
```

Description:

```text
What changed
Why
Spec/ticket source
How tested
Screenshots when useful
Migration notes
Risk
Known follow-ups
```

---

# 35. Risk classes

## LOW

- docs;
- isolated styling;
- non-behavioral cleanup.

## MEDIUM

- normal feature;
- common application/API changes.

## HIGH

- auth;
- authorization;
- share;
- migration;
- TripRevision;
- Ambla Apply;
- realtime consistency;
- privacy;
- location;
- backup;
- Journey active state.

High-risk tickets require specialist review.

---

# 36. TDD strategy

Test stable behaviors.

Preferred seams:

- domain rules;
- application use cases;
- authorization policies;
- proposal validation;
- concurrency;
- provider normalization;
- API contracts;
- critical UI flows.

Avoid brittle tests tied to internal implementation details.

---

# 37. Test strategy

## Domain

Fast unit tests.

Directional coverage:

```text
~90%+
```

## Application

Use-case tests.

Directional coverage:

```text
~80%+
```

## Persistence

Real PostgreSQL.

Test:

- transactions;
- Prisma mappings;
- constraints;
- revisions;
- migrations.

No SQLite substitute.

## API

Fastify integration with auth/policy paths.

## E2E

Playwright for critical journeys only.

## AI

Separate eval suite.

---

# 38. Design-system implementation order

Do not prebuild every component.

First:

```text
tokens
typography
Button
IconButton
Link
TextField/FormField
Dialog/Sheet
Tabs
Menu/Popover
StatusLabel
layout primitives
```

Then introduce product patterns when needed:

```text
TripItemRow
Timeline
ChangeDiff
TodayNow
JourneyHeader
SmartStopCandidate
```

Avoid speculative abstractions.

---

# 39. Database evolution order

Do not create the full Domain Model schema on day one.

Suggested order:

```text
auth/user/session
↓
Trip
↓
TripItem / FreeTime
↓
TripParticipant/share/guest
↓
priorities/flexibility
↓
Booking
↓
TripRevision/ChangeRecord
↓
Ideas/Inbox
↓
TripProposal/jobs
↓
RoutePlan/RouteStop/RouteAnchor
↓
Smart Stop persistence only if required
```

A named domain concept does not automatically require persistence.

---

# 40. Migration strategy

Every schema ticket must:

```text
create migration
↓
apply to empty DB
↓
apply from previous schema
↓
run persistence tests
↓
run relevant application tests
```

For destructive high-risk changes:

> expand-contract where practical.

Before high-risk production migration:

> valid recovery point required.

---

# 41. Provider implementation order

Official order:

```text
1. manual product
2. Google Places
3. Google Routes / Map
4. OpenRouter low-risk Answer
5. Ambla proposal
6. complex AI jobs
7. foreground location
8. Search Along Route / Smart Stops
9. optional Weather/Fuel enrichment
```

This prevents provider lock-in at the product core.

---

# 42. CI/CD implementation order

## First

PR correctness:

```text
lint
typecheck
unit
integration
build
architecture check
security scans
```

## Then

staging deployment.

## Then

critical Playwright and browser checks.

## Then

operational provider/observability gates.

## Before Closed Alpha

Phase 10 production gate.

---

# 43. Environments

```text
local
staging
production
```

Local:

- real PostgreSQL;
- provider fixtures by default;
- optional live provider mode.

Staging:

- representative;
- restricted quotas;
- integration verification.

Production:

- strict secrets;
- privacy routing;
- hard budgets;
- backups;
- alerts.

---

# 44. Kill switches

Use typed config.

Examples:

```text
ENABLE_AMBLA_COMPLEX
ENABLE_SMART_STOP_ENRICHMENT
ENABLE_WEATHER_ENRICHMENT
ENABLE_FUEL_PRICE_ENRICHMENT
```

No dedicated feature-flag SaaS required.

---

# 45. Dogfooding checkpoints

## After M1

Create a real Trip.

## After M2

Invite a real guest/collaborator.

## After M3

Plan a real city trip.

## After M4

Use Ambla on realistic itinerary decisions.

## After M6

Use Today on a real outing/travel day.

## After M7

Perform at least one real road-journey dogfood.

Dogfooding is part of validation, not an afterthought.

---

# 46. UX review checkpoints

At relevant milestones, review actual UI against Phase 9:

- content before containers;
- no dashboarditis;
- no card explosion;
- no badge/chip explosion;
- Timeline remains signature structure;
- mobile focus;
- desktop simultaneity;
- no AI aesthetic;
- Fixed/Flexible distinction;
- source/confidence distinction;
- Today hierarchy;
- Journey low-attention quality.

A technically functional screen may still fail Definition of Done if it violates the approved UX.

---

# 47. Performance checkpoints

At the end of each milestone:

- inspect bundle delta;
- inspect slow queries;
- inspect provider-call count;
- inspect rendering waterfalls;
- confirm Maps/provider lazy loading.

Do not postpone all performance validation to M8.

---

# 48. Security checkpoints

High-risk tickets receive dedicated security review.

Mandatory areas:

- auth;
- GuestSession;
- share links;
- permissions;
- URLs;
- AI tool boundaries;
- provider secrets;
- location;
- Apply/Undo;
- account deletion;
- realtime conflicts.

Negative authorization tests are mandatory.

---

# 49. Subagent review matrix

Recommended:

| Ticket type | Primary | Mandatory reviewer |
|---|---|---|
| Domain invariant | Domain Agent | Orchestrator |
| Auth/share | Backend/Security | Security Agent |
| UI system | Frontend Agent | QA/A11y |
| Google integration | Integration Agent | Backend + QA |
| Ambla proposal | AI Agent | Domain + Security |
| Migration | Persistence Agent | Domain/Orchestrator |
| Today/location | Frontend/Integration | Privacy + QA |
| Journey/Smart Stop | Domain/Integration | Frontend + QA |
| Backup/release | DevOps Agent | Orchestrator |

---

# 50. Autonomous agent decisions

Agents may autonomously decide low-impact implementation details:

- helper names;
- private function structure;
- fixtures;
- safe local refactor;
- index improvements;
- component internals;
- test organization;
- simple accessibility refinements;
- small dependency-free utilities.

Prefer:

> simplest implementation preserving approved semantics.

---

# 51. Decisions agents may not change

Without explicit approved spec change, agents may not:

- change V1 scope;
- add primary navigation;
- make Ambla a tab/avatar;
- change category/positioning;
- collapse Booking and TripItem;
- collapse Confirmed and Fixed;
- collapse Flexible and Unspecified;
- add background location;
- persist LocationHistory;
- allow AI direct DB mutation;
- remove proposal preview;
- add password auth;
- add Redis preemptively;
- add microservices;
- add multi-region;
- add visible AI credits;
- implement turn-by-turn GPS;
- add gamification/productivity scoring;
- weaken provider privacy rules.

---

# 52. Stop-the-line conditions

Stop the affected ticket and escalate internally when encountering:

- contradiction between canonical docs;
- impossible domain invariant;
- security/privacy flaw;
- cross-Trip authorization weakness;
- destructive migration without recovery;
- provider incompatible with privacy policy;
- critical CI failure making integration untrustworthy;
- material architecture boundary violation.

Do not invent a new product rule.

Other independent tickets may continue if safe.

---

# 53. Dependency introduction rule

Before adding a runtime dependency:

1. confirm existing stack cannot reasonably solve the problem;
2. confirm maintenance status;
3. evaluate bundle/runtime cost;
4. review security implications;
5. preserve ownership/boundaries.

Dependencies must solve current ticket needs.

No speculative infrastructure dependencies.

---

# 54. Ticket frontier execution

After `to-tickets`:

```text
calculate ready frontier
↓
rank by milestone/priority/risk
↓
assign principal/subagent
↓
create branch/worktree
↓
implement
↓
tests
↓
code-review
↓
CI
↓
merge
↓
close ticket
↓
recalculate frontier
```

Parallelism is constrained by dependency and code-overlap safety.

---

# 55. Milestone gate

Do not broadly advance to the next milestone until the current milestone outcome is demonstrably working.

Independent enabling work may start early if:

- no blocker violation;
- minimal overlap;
- no product scope skipped;
- integration remains clear.

Do not accumulate half-built layers across five milestones.

---

# 56. Definition of Done per ticket

A ticket is Done only when applicable items are satisfied:

```text
[ ] implementation complete
[ ] acceptance criteria met
[ ] unit tests
[ ] integration tests
[ ] E2E where relevant
[ ] negative/security tests
[ ] lint
[ ] typecheck
[ ] build
[ ] migration validated
[ ] architecture boundaries respected
[ ] accessibility respected
[ ] privacy/security respected
[ ] no silent scope expansion
[ ] docs/contracts updated if changed
[ ] code review complete
[ ] review findings resolved/documented
```

---

# 57. Definition of Done for a subagent

A subagent may report completion only with:

```text
Outcome
Files changed
Tests executed
Tests passing/failing
Architecture assumptions
Relevant NFR checks
Risks
Follow-ups
```

The orchestrator decides whether the ticket is actually complete.

---

# 58. Closed Alpha completion condition

The One-Shot mission is complete only when:

```text
M0 complete
M1 complete
M2 complete
M3 complete
M4 complete
M5 complete
M6 complete
M7 complete
M8 complete
```

and Phase 10 Closed Alpha gates pass.

The agent must not stop at:

- “the codebase is scaffolded”;
- “the main screens exist”;
- “the spec is complete”;
- “the tickets are created”;
- “most features work”.

The objective is:

> **complete MVP suitable for first safe Closed Alpha use.**

---

# 59. Human-only dependencies

The agent may require user intervention only for genuinely external actions such as:

- creating provider accounts;
- supplying API keys;
- authorizing OAuth credentials;
- changing DNS/domain ownership;
- authorizing external tracker/repository permissions;
- approving irreversible external billing actions.

When one appears:

1. clearly document the exact action;
2. continue all independent implementation;
3. use fixtures/mocks where appropriate;
4. do not fabricate secrets;
5. leave a precise integration checkpoint.

The entire One-Shot should not halt unless the dependency blocks all remaining meaningful work.

---

# 60. Final prompt implications

Phase 12 must create a single master prompt that says, in substance:

> Read and obey the repository's canonical AMBLA documentation.  
> Treat settled decisions as authoritative.  
> Verify/install the Matt Pocock skill chain.  
> Run setup-matt-pocock-skills.  
> Run to-spec.  
> Run to-tickets.  
> Validate blockers and milestone ordering.  
> Use subagents where useful.  
> Implement every ready ticket with implement/TDD/code-review.  
> Merge validated work.  
> Continue autonomously through all milestones.  
> Do not ask for approval of documented decisions.  
> Do not stop after planning or intermediate milestones.  
> Reach the full V1 MVP and Closed Alpha quality gates.  

This is the intended meaning of AMBLA One-Shot.

---

# 61. Final Phase 11 decisions

## One-Shot goal

> **Complete autonomous V1 MVP implementation in one top-level execution.**

## Internal execution

> **Controlled decomposition, not monolithic generation.**

## Required skills

> **setup-matt-pocock-skills → to-spec → to-tickets → implement**

## Persistent agent context

> **Root guidance files + detailed canonical docs.**

## Root agent files

```text
AGENTS.md
CONTEXT.md
PRODUCT.md
ARCHITECTURE.md
DOMAIN.md
DESIGN.md
INTEGRATIONS.md
NFR.md
IMPLEMENTATION.md
```

## Work decomposition

> **Tracer-bullet vertical tickets with explicit blockers.**

## Implementation autonomy

> **Continue through the complete dependency graph without user prompting between tickets/milestones.**

## Subagents

> **Recommended for independent specialized workstreams, coordinated by one principal orchestrator.**

## Parallelism

> **Low and dependency-aware by default.**

## Context hygiene

> **Fresh focused implementation contexts/subagents per ticket.**

## Database

> **Incremental schema evolution with vertical slices.**

## Providers

> **Manual core first; external intelligence added progressively.**

## AI

> **Manual product/domain safety before Ambla mutation proposals.**

## Quality

> **TDD + code review + CI + Phase 10 gates.**

## Finish line

> **Closed Alpha-ready MVP, not scaffolding or partial implementation.**

---

# 62. Phase 11 Definition of Done

Phase 11 is complete because it now defines:

```text
[✓] full One-Shot objective
[✓] autonomous continuation model
[✓] mandatory Matt Pocock skill chain
[✓] persistent AI guidance files
[✓] canonical documentation hierarchy
[✓] document precedence
[✓] root guidance responsibilities
[✓] repository target architecture
[✓] dependency direction
[✓] M0–M8 implementation sequence
[✓] vertical-slice ticket rules
[✓] ticket template
[✓] branch/PR strategy
[✓] TDD strategy
[✓] test strategy
[✓] design-system implementation order
[✓] database evolution order
[✓] provider implementation order
[✓] CI/CD sequencing
[✓] environments
[✓] kill switches
[✓] dogfooding
[✓] UX/performance/security checkpoints
[✓] subagent model
[✓] subagent roles
[✓] subagent concurrency
[✓] subagent review rules
[✓] agent autonomy boundaries
[✓] stop-the-line conditions
[✓] human-only dependency behavior
[✓] Closed Alpha finish condition
[✓] Phase 12 prompt requirements
```

---

# 63. Status

## PHASE 11 — IMPLEMENTATION STRATEGY

> **STATUS: FINAL / COMPLETE**

The only remaining planning artifact is:

> **Phase 12 — Final One-Shot Prompt**

Phase 12 should be produced only after the root agent guidance documents are prepared from the canonical specifications, because the prompt should reference those repository files instead of trying to reproduce the entire AMBLA knowledge base inline.
