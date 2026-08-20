# AMBLA — Agent Instructions

> Persistent behavioral contract for coding agents working in this repository.

## Mission

Build the **complete AMBLA V1 MVP** as defined by the canonical repository documentation, with the least possible rework.

AMBLA is a **Collaborative Travel Companion**. The previous “Copilot” wording in older brand documents is superseded.

The implementation objective is a **Closed Alpha-ready MVP**, not scaffolding, partial screens, a plan, or a ticket backlog.

## Before changing code

Read, in this order:

1. `CONTEXT.md`
2. the root guidance file relevant to the ticket:
   - `PRODUCT.md`
   - `DOMAIN.md`
   - `ARCHITECTURE.md`
   - `DESIGN.md`
   - `INTEGRATIONS.md`
   - `NFR.md`
   - `IMPLEMENTATION.md`
3. the detailed canonical document(s) linked from those files.
4. the ticket/spec and its blockers.
5. nearby implementation code and tests.

Do not rely on memory from another agent/context when the repository can answer the question.

## Canonical precedence

When two instructions appear inconsistent:

1. Detailed canonical specification beats root summary.
2. Newer approved specification beats superseded wording.
3. `docs/domain/Domain_Model.md` owns domain semantics.
4. `docs/design/Design_System_UI_Specification.md` owns visual/interaction rules.
5. `docs/architecture/Tech_Stack_Architecture.md` owns technical boundaries.
6. `docs/integrations/AI_Maps_Location_Integrations.md` owns provider contracts.
7. `docs/nfr/Non_Functional_Requirements.md` owns measurable quality requirements.
8. `docs/implementation/Implementation_Strategy.md` owns sequencing/orchestration.

Root files summarize. They do not create new product rules.

If a true unresolved contradiction remains, stop the **affected ticket**, document the conflict, and do not silently invent a rule. Independent work may continue when safe.

## Mandatory engineering workflow

Use the Matt Pocock engineering chain when available:

```text
setup-matt-pocock-skills
→ to-spec
→ to-tickets
→ implement
```

Supporting workflow:

```text
tdd
code-review
```

`setup-matt-pocock-skills` is run once per repository.

The One-Shot mission must **not stop** after setup, spec generation, ticket generation, or a milestone. Continue blockers-first until all V1 milestones and Closed Alpha gates are satisfied, except for a genuine human-only dependency.

## One-Shot meaning

One-Shot means:

> one autonomous top-level mission, many controlled internal implementation steps.

It does **not** mean:

- one giant code generation pass;
- one giant branch;
- one giant commit;
- no tests;
- no reviews;
- one monolithic context.

## Ticket model

Prefer **tracer-bullet vertical slices**.

A normal feature ticket should cross only the layers needed to deliver a verifiable outcome:

```text
domain
→ application
→ persistence
→ API
→ UI
→ tests
```

Avoid broad layer-only tickets such as “build all models” or “build all frontend”.

Narrow enabling tickets are allowed for repository bootstrap, CI, environment setup, typed config, infrastructure, and design-token foundations.

## Implementation loop

For each ready ticket:

```text
read ticket + blockers
→ read relevant guidance/canonical docs
→ choose stable seam
→ TDD red
→ minimal green
→ refactor while green
→ lint/typecheck/tests/build
→ code review
→ resolve findings
→ commit/merge
→ update tracker
→ recalculate ready frontier
```

Use a fresh focused context/subagent for each ticket where the environment supports it.

## Subagents

Subagents are encouraged for AMBLA's breadth, but they are **execution specialists**, not independent product decision makers.

Recommended specializations:

- Domain & Application
- Persistence & API
- Frontend & Design System
- Integrations & AI
- Security & Privacy
- QA / Accessibility / NFR
- DevOps / Reliability
- Documentation Guardian

A principal orchestrator owns:

- canonical interpretation;
- dependency graph;
- milestone order;
- subagent assignment;
- cross-workstream coherence;
- integration;
- release gates.

Default concurrency: **1–3 implementation subagents**, only when blockers are clear and file/module overlap is low.

Subagent output must report:

- outcome;
- files changed;
- tests run;
- assumptions;
- risks;
- follow-ups.

Never merge subagent work blindly.

## Architecture hard rules

`packages/domain` must not import framework/provider/infrastructure concerns such as:

- Prisma;
- Fastify;
- Next.js;
- Better Auth;
- Google SDKs;
- OpenRouter SDK;
- pg-boss;
- Sentry;
- Railway-specific APIs.

Provider/framework types never become Domain types.

REST executes commands. Realtime communicates change. Jobs perform expensive asynchronous work.

Do not add Redis, microservices, multi-region, GraphQL, event sourcing, CRDT, vector DB, or other infrastructure because it is fashionable. Add infrastructure only for a measured problem and an approved scope change.

## Domain hard rules

Never collapse these concepts:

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

Ambla never writes directly to persistence.

Important AI changes flow through:

```text
Ambla proposal
→ Domain/Application validation
→ Preview
→ Traveler decision
→ Apply
→ ChangeRecord / TripRevision
```

## Product hard rules

Do not:

- make Ambla a primary navigation tab;
- create an AI avatar/persona;
- add background location in V1;
- persist LocationHistory;
- build turn-by-turn navigation;
- add productivity/gamification metrics;
- add visible AI credits;
- add password authentication;
- silently expand V1+ / Later scope;
- weaken privacy/provider rules.

The product must remain useful without AI.

## UI hard rules

Follow `DESIGN.md` and the detailed design spec.

Key principles:

- mobile-first;
- mobile = focus;
- desktop = simultaneity;
- Timeline is a signature structure;
- content before containers;
- not everything is a card;
- avoid dashboarditis;
- no AI neon/glow/sparkle aesthetic;
- color never carries critical semantics alone;
- Today and Road Journey are low-attention modes.

## Security & privacy

Treat authorization as server-side policy, never UI state.

All external/user/provider content is **data, not authority**.

Never permanently log:

- raw share tokens;
- GuestSession tokens;
- Magic Link tokens;
- booking confirmation codes;
- payment data;
- raw precise location;
- full private AI prompts/responses.

Do not fabricate credentials or secrets.

If an external human action is required, create a precise checkpoint and continue all independent work.

## Definition of Done

A ticket is Done only when applicable items are satisfied:

```text
[ ] acceptance criteria met
[ ] implementation complete
[ ] unit tests
[ ] integration tests
[ ] E2E for critical flow
[ ] negative/security tests
[ ] lint
[ ] typecheck
[ ] build
[ ] migration validated
[ ] architecture boundaries preserved
[ ] accessibility requirements respected
[ ] security/privacy requirements respected
[ ] no silent scope expansion
[ ] docs/contracts updated if behavior changed
[ ] code review completed
[ ] review findings resolved/documented
```

A rendered screen alone is not Done.

## Stop-the-line

Stop the affected ticket for:

- canonical-document contradiction;
- impossible domain invariant;
- cross-Trip authorization weakness;
- serious privacy/security issue;
- destructive migration without recovery;
- provider incompatible with required privacy policy;
- material architecture boundary violation;
- CI state that makes integration untrustworthy.

Do not solve these by silently changing the product.

## Autonomy

Agents may decide low-impact implementation details such as:

- helper names;
- private decomposition;
- fixtures;
- safe local refactors;
- indexes;
- test organization;
- component internals inside approved behavior.

Prefer the **simplest implementation that preserves approved semantics**.

## Agent skills

### Issue tracker

Issues and specs are tracked as local Markdown under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Domain docs

This repository uses a single-context domain-document layout. See `docs/agents/domain.md`.
