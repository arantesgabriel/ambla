# 10 — Express individual priorities and every Fixed/Flexible dimension

**Status:** done

## Milestone

M2

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

08 — Participant policy/profiles; 09 — Share/guest claim; 06 — Manual editor

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M2
- `docs/implementation/Implementation_Strategy.md`

## User outcome

Each participant can state item priority while editors describe exactly what may change.

## What to build

Implement ParticipantItemPriority and group projection plus FlexibilityProfile for place/date/startTime/endTime/duration/participants with FIXED/FLEXIBLE/UNSPECIFIED.

## Domain constraints

Confirmed ≠ Fixed; Flexible ≠ Unspecified; group score never replaces individual relations.

## UX constraints

Use official priority language; explicit words/icons for dimensions; no color-only or opaque numeric group score.

## NFR constraints

PARTICIPATE may set own priority but not edit official item; cross-participant/cross-Trip negatives.

## Acceptance criteria

- [x] Guest and registered participant set independent priorities and see projection without lost attribution.
- [x] Every flexibility dimension round-trips independently.
- [x] Unspecified fields are not treated as permission; fixed participant set is preserved.
- [x] Permission matrix rejects unauthorized flexibility edits.

## Tests

Domain matrix/projection; application authorization; PostgreSQL; API negatives; UI behavior.

## Out of scope

Bookings, Ambla proposals.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — Individual MUST_SEE / INTERESTED / IF_TIME plus per-dimension FIXED / FLEXIBLE / UNSPECIFIED. Itinerary exposes Must see and Place and date fixed. PARTICIPATE may set own priority; official flexibility requires EDIT.

2026-08-23 — Application regression now proves registered and guest priorities coexist through claim and that a PARTICIPATE actor cannot mutate official flexibility. Domain coverage retains all six dimensions and fixed-participant semantics.
