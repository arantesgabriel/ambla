# 11 — Store complex Bookings without collapsing them into itinerary items

**Status:** done

## Milestone

M2

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

10 — Priorities/flexibility

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M2
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler records a confirmed or pending multi-component Booking and still sees it after refresh without implying timeline changes.

## What to build

Implement Booking lifecycle, BookingComponent segments with places/civil times/timezones, optional explicit relations to TripItems/TravelLegs, confirmation/flexibility mismatch signaling, original Money, safe confirmation-code handling, and Bookings UI.

## Domain constraints

Booking ≠ TripItem; component cardinality is not forced 1:1; confirmation ≠ flexibility; money is decimal plus ISO currency.

## UX constraints

Booking summary remains visually distinct; source/confidence and original currency are explicit.

## NFR constraints

Sensitive confirmation codes never log; object authorization; NUMERIC persistence; migration validation.

## Acceptance criteria

- [x] Multi-segment Booking persists components with distinct schedules/timezones.
- [x] Editing linked TripItem does not mutate Booking facts.
- [x] Confirmed Booking may retain flexible dimensions and mismatch is surfaced.
- [x] Unauthorized and cross-Trip access fails.

## Tests

Domain booking/money; repository mapping; API security; Playwright start-from-bookings base.

## Out of scope

Automatic email import, live offer management.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — Bookings persist independently of TripItems. Confirmed + flexible plan mismatch is signaled. Confirmation codes are stored and redacted from logs; never returned as a log field.

2026-08-23 — HTTP/PostgreSQL regression explicitly asserts both schedules and timezones after reload; application coverage proves linked-item edits leave Booking facts unchanged and surfaces confirmed-versus-flexible mismatch. Cross-Trip read remains denied.
