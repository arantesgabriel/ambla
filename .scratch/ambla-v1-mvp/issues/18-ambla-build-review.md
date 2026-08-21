# 18 — Build and review a realistic Trip through structured Ambla outputs

**Status:** done

## Milestone

M4

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

17 — Answer/Insight; 11 — Bookings; 16 — Routes; 10 — Profiles/priorities

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M4
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler can Plan with Ambla from intent or review an existing Trip and understand feasible structured results before saving or changing anything.

## What to build

Implement first-Trip intent understanding/confirmation, minimal material questions, pre-account preview, Build output, Review checks, Suggestion output, unused-candidate reasons, and deterministic validation against bookings/fixed/constraints/priorities/logistics.

## Domain constraints

Confirmed commitments > constraints > priorities > preferences > opportunities; outputs are not official Trip.

## UX constraints

INTENT→VALUE→ACCOUNT for first Trip; show distribution/sequence/approximate timing/travel/Free Time/unused items and Review issues clearly.

## NFR constraints

Pre-auth abuse limits, unsupported-fact rejection, provider degradation, accessible proposal-like presentation.

## Acceptance criteria

- [x] Natural-language intent becomes reviewable structured understanding before account persistence.
- [x] Build preserves protected commitments and explains unused candidates/free space.
- [x] Review detects fixture overlaps, infeasible travel, intervals, zig-zag/load, and supported closures.
- [x] Manual plan remains unchanged.

## Tests

Application validation; Ambla fixtures/evals; pre-auth API security; Playwright Plan with Ambla preview.

## Out of scope

Apply, direct mutation, proactive weather.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — `POST /v1/ambla/plan` is pre-auth. Review is deterministic against bookings/fixed/constraints. Eval fixtures cover unused candidates and protected commitments. Review does not bump Trip revision.

