# 05 — Create, reopen, and manage a private Trip workspace

**Status:** ready-for-agent

## Milestone

M1

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

04 — Intent/value/account authentication

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M1
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A registered traveler can save a private Trip, find it from contextual Home/Trips, and reopen its main workspace after refresh.

## What to build

Deliver Trip creation without required dates, exactly one owner participant, administrative state, derived phase, list/detail contracts, Home priority projection, Trip shell navigation, and incremental schema migration.

## Domain constraints

Trip may be undated; OPEN/ARCHIVED/CANCELLED differs from PLANNING/UPCOMING/ACTIVE/PAST; exactly one active owner.

## UX constraints

Home is contextual, not dashboard; main destinations exist without pretending unfinished areas are complete.

## NFR constraints

Server-side ownership, opaque IDs, indexed queries, migration from prior schema.

## Acceptance criteria

- [ ] Saving a draft creates a private Trip and active owner atomically.
- [ ] Owner lists/reopens the Trip after refresh; outsider cannot read it.
- [ ] Undated Trip is Planning; archive is not cancel.
- [ ] Removing/leaving cannot create zero or multiple active owners.

## Tests

Domain phase/owner tests; real PostgreSQL repository; Fastify authorization; Playwright create/reopen.

## Out of scope

TripItems, sharing, providers, Ambla.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

