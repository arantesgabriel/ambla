# 07 — Navigate destinations and days through the signature Timeline

**Status:** done

## Milestone

M1

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

06 — Manual itinerary editor

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M1
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler can organize repeated destinations and dated or undated days in an accessible Timeline.

## What to build

Add TripDestination and day management, timeline projection, travel/free-time row language, selection/deep-link state, mobile and desktop layout, and complete textual equivalent for future map state.

## Domain constraints

Same Place may back repeated TripDestinations; Timeline is projection, never parallel truth.

## UX constraints

Timeline articulates time/order/place/state/commitments; mobile focus; preserve day/scroll/selection; content before containers.

## NFR constraints

320–1600 responsive checks, keyboard/screen-reader navigation, no map dependency.

## Acceptance criteria

- [x] Repeated destinations and undated days are representable.
- [x] Timeline reflects current structured truth after mutations/refetch.
- [x] Deep links and back navigation preserve selected day/item context.
- [x] Timeline remains fully usable with no provider code loaded.

## Tests

Projection unit tests; API read integration; component/a11y; Playwright solo-planning seam.

## Out of scope

Google Maps, travel estimates, collaboration.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

Implemented 2026-08-20. Timeline is a projection of days, destinations and items. Query `?day=&item=` preserves selection. No map or Places provider is loaded.

