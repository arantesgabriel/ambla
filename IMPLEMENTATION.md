# AMBLA — Implementation Execution Contract

> Condensed execution strategy. Canonical source: `docs/implementation/Implementation_Strategy.md`.

## Objective

Implement the **complete V1 MVP** in one autonomous top-level mission with minimal human intervention and minimal rework.

One-Shot means:

> **one autonomous mission, many controlled internal steps.**

The agent must not stop after planning, spec, tickets or an intermediate milestone when independent implementation remains.

## Mandatory chain

```text
setup-matt-pocock-skills
→ to-spec
→ to-tickets
→ implement
```

Supporting:

```text
tdd
code-review
```

If GitHub Issues/external tracker is unavailable, use local ticket files rather than blocking the mission.

## Root/canonical documentation

Always use:

- `AGENTS.md`
- `CONTEXT.md`
- relevant root contract
- linked canonical docs
- current ticket/blockers.

Canonical docs win over root summaries.

## Ticket strategy

Prefer tracer-bullet vertical slices.

Normal feature ticket should deliver one verifiable user/system outcome and cross only necessary layers.

Example:

> Traveler can add a confirmed hotel booking to a Trip and still see it after refresh.

Avoid:

- “build all backend”;
- “build all models”;
- “build all frontend”.

Every ticket should declare:

- milestone;
- blockers;
- source docs;
- outcome;
- domain constraints;
- UX constraints;
- NFR constraints;
- acceptance criteria;
- tests;
- out of scope;
- risk;
- Done condition.

## Execution frontier

```text
calculate ready tickets
→ choose highest-priority safe ticket
→ assign principal/subagent
→ fresh focused context
→ branch/worktree
→ implement
→ TDD
→ code review
→ CI
→ merge/complete
→ update tracker
→ recalculate frontier
```

Default parallelism:

> **1–3 active implementation subagents**

only for dependency-independent, low-overlap work.

## Subagents

Recommended specialist roles:

- Domain & Application
- Persistence & API
- Frontend & Design System
- Integrations & AI
- Security & Privacy
- QA / Accessibility / NFR
- DevOps / Reliability
- Documentation Guardian

Principal orchestrator owns global coherence, dependencies and release gates.

## Milestones

### M0 — Walking Skeleton

Goal:

> reproducible, deployed/tested/observable skeleton with real PostgreSQL.

Includes:

- repository/skills;
- monorepo;
- typed environment config;
- PostgreSQL/Prisma/migrations;
- `/health/live`;
- `/health/ready`;
- Pino/Sentry foundation;
- CI/architecture checks.

Exit:

```text
repo reproducible
skills configured
CI green
real Postgres tests
web/api/worker build
health works
staging deploy possible
```

### M1 — Private Trip Core

Goal:

> one registered traveler can plan a private Trip without AI/providers.

Implement:

- Better Auth;
- Google OAuth;
- Email Magic Link;
- DB-backed session;
- Create Trip;
- Home / Trips / New Trip;
- Trip shell;
- TripItem;
- Timeline;
- explicit Free Time.

### M2 — Collaborative Planning

Implement:

- TripParticipant;
- View/Participate/Edit/Owner policies;
- TripShareLink;
- GuestIdentity;
- GuestSession;
- guest join;
- priorities;
- Fixed × Flexible;
- Booking;
- TripRevision;
- optimistic concurrency;
- initial realtime notification path.

Exit:

> two people, including guest, can collaborate safely without silent overwrite.

### M3 — Map-Aware Planning

Implement:

- provider ports;
- Google Places;
- place search → TripItem;
- Google Maps;
- Map + Timeline synchronization;
- Routes/travel estimates;
- source/confidence;
- price provenance.

Manual planning must survive provider degradation.

### M4 — Ambla Intelligence

Order:

```text
OpenRouter privacy-safe adapter
→ Answer
→ Insight
→ Suggestion
→ TripProposal
→ Current × Suggested
→ Apply / Adjust / Dismiss
→ ChangeRecord / Undo
→ complex worker jobs
→ AI evals
```

Critical:

> AI never mutates official state directly.

### M5 — Ideas, Inbox & Planning Completion

Implement:

- Ideas;
- Inbox;
- safe text/URL capture;
- structured candidates;
- candidate → accepted item/booking;
- Overview.

At exit, all main Trip destinations are meaningful:

```text
Overview
Itinerary
Ideas
Inbox
Bookings
```

### M6 — Active Trip / Today

Implement:

- Today projection;
- Now;
- Next;
- Important Change;
- Rest of Day;
- critical PWA offline read cache;
- external Directions;
- contextual foreground location;
- delay/deviation awareness;
- active replanning using existing proposal model.

No background LocationHistory.

### M7 — Road Journey & Smart Stops

Implement:

- RoutePlan;
- RouteStop;
- RouteAnchor semantics;
- Journey shell;
- driving time vs journey time;
- Search Along Route;
- SmartStopCandidate;
- progressive enrichment;
- Add Stop flow;
- route recalculation;
- fuel/toll/cost context;
- foreground journey position awareness.

Principle:

> **Ahead, not nearby.**

No turn-by-turn navigation.

### M8 — Production Hardening & Closed Alpha

Operationalize Phase 10:

- provider-degradation tests;
- performance;
- supported browsers;
- accessibility;
- auth/security/privacy;
- rate limits;
- provider hard budget;
- kill switches;
- PITR/backups;
- full restore drill;
- Sentry/logging;
- SLO/alerts;
- release smoke.

Finish:

> first safe invited-user Closed Alpha.

## Design-system implementation order

Do not prebuild every component.

Foundation first:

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

Product components appear with their first real slice:

```text
TripItemRow       → planning
Timeline          → planning
ChangeDiff        → TripProposal
TodayNow          → Today
SmartStopCandidate→ Smart Stops
```

## Database evolution order

Avoid one giant initial schema.

Suggested:

```text
auth/user/session
→ Trip
→ TripItem / FreeTime
→ participant/share/guest
→ priorities/flexibility
→ Booking
→ TripRevision/ChangeRecord
→ Ideas/Inbox
→ TripProposal/jobs
→ RoutePlan/RouteStop/RouteAnchor
→ Smart Stop persistence only if required
```

Do not persist a projection merely because it has a domain name.

## Provider implementation order

```text
1. manual core
2. Google Places
3. Google Routes / Map
4. OpenRouter low-risk Answer
5. Ambla proposal
6. complex AI jobs
7. foreground location
8. Search Along Route / Smart Stops
9. optional Weather/Fuel enrichment
```

## Migration rule

Every schema change:

```text
migration
→ empty DB apply
→ previous-schema upgrade
→ persistence tests
→ relevant application tests
```

High-risk destructive production changes require a valid recovery point and expand-contract where practical.

## Testing

Directional:

```text
Domain unit tests        ~90%+
Application tests        ~80%+
Persistence integration  real PostgreSQL
API integration          Fastify realistic boundary
E2E                      critical Playwright flows
AI                       dedicated eval suite
```

Coverage is a guardrail, not proof of correctness.

## Branch/PR

Trunk-based:

```text
main
+ short-lived ticket branch/worktree
```

Branch examples:

```text
feat/<ticket-id>-<slug>
fix/<ticket-id>-<slug>
chore/<ticket-id>-<slug>
```

Normally:

> one ticket → one PR.

## Risk

HIGH includes:

- auth;
- authorization;
- share;
- migration;
- TripRevision;
- Ambla Apply;
- realtime consistency;
- privacy/location;
- backup;
- active Journey.

High-risk tickets require specialist review.

## Dogfooding

Checkpoints:

```text
after M1 → create real Trip
after M2 → invite real guest
after M3 → plan real city trip
after M4 → use Ambla on realistic plan
after M6 → use Today on real outing
after M7 → run real road journey
```

## Human-only dependency behavior

If a real external action is needed, such as:

- provider account/key;
- OAuth credentials;
- billing authorization;
- tracker/repository permission;

then:

1. document exact human action;
2. continue all independent work;
3. use safe fixtures/mocks;
4. never fabricate credentials;
5. leave precise integration checkpoint.

Do not halt the full mission unless no meaningful independent work remains.

## Finish line

Do not declare success after:

- scaffolding;
- screens;
- spec;
- tickets;
- one milestone.

The mission is Done only when:

```text
M0
M1
M2
M3
M4
M5
M6
M7
M8
```

are complete and the Closed Alpha release gates in `NFR.md` pass.
