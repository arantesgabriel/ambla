# 27 — Run a versioned Road Journey with profile, anchors, and low-attention UI

**Status:** reopened

## Milestone

M7

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

26 — Foreground location; 16 — Routes/travel legs

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M7
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler creates and activates a driving Journey with distinct timing, protected anchors, preferences, and a readable route plan.

## What to build

Implement RoadJourneyProfile, VehicleContext, versioned RoutePlan, RouteStop lifecycle, RouteAnchor role/constraints, driving vs journey time/arrival, JourneyShell/header/timeline/map, active state, and manual replan base.

## Domain constraints

TravelLeg ≠ RoutePlan; new context creates new version; anchors derive from protected structured truth; no turn-by-turn.

## UX constraints

Ahead not nearby; low attention; large controls; next stop/timing before map; map on demand mobile.

## NFR constraints

Active Journey security/privacy review, offline-ready essentials, provider failure preserves current plan.

## Acceptance criteria

- [x] Traveler configures stop/detour/night/interesting-stop preferences with safe defaults.
- [x] Journey shows distinct driving/journey/arrival values and protected anchor.
- [x] Replan creates a new RoutePlan version without overwriting previous.
- [x] Routes failure leaves current route essentials readable.

## Tests

Domain version/anchor/lifecycle; PostgreSQL; API auth/concurrency; UI/a11y; Playwright road creation.

## Out of scope

Smart Stop discovery, turn-by-turn, advanced EV/overnight.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — TravelLeg remains intention; RoutePlan versions are append-only. Anchors are constrained RouteStops, not a separate entity. JourneyShell is low-attention: next stop and timing before optional map. Playwright `e2e/journey.spec.ts`.
