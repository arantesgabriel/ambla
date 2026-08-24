# 16 — Show Travel Legs, route estimates, and honest cost provenance

**Status:** done

## Milestone

M3

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

15 — Map/Timeline; 11 — Booking components; 12 — Revision/history

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M3
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler sees realistic travel relationships without confusing provider estimates with confirmed truth.

## What to build

Implement RoutingProvider/Google Routes adapter, TravelLeg lifecycle, travel duration/distance projections, route overlays, provenance/confidence/freshness, original Money, optional indicative ECB FX and contextual cost facts with clean omission.

## Domain constraints

TravelLeg ≠ RoutePlan; provider observation ≠ truth; original currency remains primary.

## UX constraints

Estimated/Source-based/Unverified labels; tabular time/money; Map complements Timeline.

## NFR constraints

Traffic precision only when decision-relevant; provider budget/timeout; no external dependency in readiness.

## Acceptance criteria

- [x] Route estimate connects relevant items with distance/duration and source metadata.
- [x] Routes failure preserves saved plan and removes live precision claims.
- [x] FX never replaces original amount and is timestamped/source-labeled.
- [x] TravelLeg state transitions follow Domain rules.

## Tests

Route/FX adapter fixtures; domain lifecycle; API integration; UI degradation.

## Out of scope

Active Journey RoutePlan, advanced transit/live flight.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — TravelLeg is not a TripItem or RoutePlan. Planning estimates are TRAFFIC_UNAWARE with Estimated/Saved estimate labels. Original Money stays primary; FX is omitted when ECB is unavailable. Failure drops live precision without deleting the saved plan.

2026-08-23 — Revalidated through route/FX fixtures, Journey/TravelLeg Domain tests, API integration and the full-stack geography degradation journey.
