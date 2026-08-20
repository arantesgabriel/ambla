# 23 — Complete Overview and every main Trip destination

**Status:** ready-for-agent

## Milestone

M5

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

22 — Ideas/Inbox/URL; 11 — Bookings; 20 — Apply/Undo

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M5
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler can move coherently among Overview, Itinerary, Ideas, Inbox, and Bookings with useful contextual planning signals.

## What to build

Implement Overview projections for trip context, next planning action, conflicts/changes, participants, cost/source summaries, and navigation/deep-link/state polish across all main destinations.

## Domain constraints

Overview/health/group/cost are projections, not persisted parallel truth.

## UX constraints

No dashboarditis/KPI cards/productivity score; content before containers; Ambla contextual only.

## NFR constraints

Fast indexed/read-model queries, responsive navigation, accessible loading/empty/error states.

## Acceptance criteria

- [ ] All five main destinations contain real functionality and consistent Trip context.
- [ ] Overview reflects source entities after refetch without duplicate truth.
- [ ] Free Time never causes incompleteness warning.
- [ ] Mobile/desktop navigation preserves deep-linked state.

## Tests

Projection unit; API read integration; UI/a11y; Playwright planning completion.

## Out of scope

Today/Journey operational shells.

## Risk

MEDIUM

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

