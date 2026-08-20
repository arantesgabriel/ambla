# 06 — Plan TripItems and explicit Free Time with a complete manual editor

**Status:** ready-for-agent

## Milestone

M1

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

05 — Private Trip workspace

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M1
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler can build and revise an itinerary manually without Ambla or Google.

## What to build

Add TripDay and TripItem vertical contracts, partial scheduling, all V1 item types/states, explicit Free Time, create/edit/reorder/move-to-day/send-to-Ideas/skip/delete commands, revision increments, and persistence.

## Domain constraints

Idea is TripItem with IDEA/unplaced state; Free Time is explicit; Delete ≠ Skipped; false precision is forbidden.

## UX constraints

Structured rows, not oversized cards; non-drag move controls; words/icons accompany semantics.

## NFR constraints

Optimistic command boundary prepared, accessible forms preserve input on errors, indexed ordering.

## Acceptance criteria

- [ ] Traveler creates partially scheduled items and explicit Free Time, refreshes, and sees them unchanged.
- [ ] Traveler edits date/start/end/duration/order/day and can send an item to Ideas.
- [ ] Keyboard user reorders without drag.
- [ ] Skipped item remains history while deleted item is absent from active plan.

## Tests

Domain lifecycle/scheduling; application commands; PostgreSQL ordering; API integration; Playwright manual editor.

## Out of scope

Place search, map, bookings, priorities.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

