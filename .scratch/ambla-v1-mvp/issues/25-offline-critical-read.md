# 25 — Read critical Trip and Journey data offline honestly

**Status:** done

## Milestone

M6

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

24 — Today/Directions; 23 — Planning completion

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M6
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler can reopen previously loaded Trip, Itinerary, Today, Bookings, addresses, and Journey essentials during poor connectivity.

## What to build

Implement PWA manifest/service worker strategy, scoped authenticated cache, critical snapshot storage/expiry, offline status/freshness labeling, logout/user isolation, and recovery/refetch behavior.

## Domain constraints

Cache is not truth and never accepts offline domain mutations.

## UX constraints

Clearly label offline/stale live facts; preserve core navigation; no false current traffic/weather.

## NFR constraints

Privacy-safe per-user cache, cache invalidation, public shell budget, visible critical data ≤1s target.

## Acceptance criteria

- [x] Previously loaded critical views reopen offline for the same user.
- [x] Live-only facts are labeled unavailable/stale, not current.
- [x] Mutation actions explain online requirement and do not queue silently.
- [x] Logout/account change prevents another user reading cached private Trip.

## Tests

Service-worker/cache unit; Playwright offline/read/isolation; security review.

## Out of scope

Full offline collaborative editing, mutation queue.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — PWA manifest + shell service worker (never caches `/v1`). Critical GET snapshots are per-user in localStorage, expire in 7 days, and clear on account change. Cache reads wait for `/v1/me` so a later user cannot inherit another traveler's snapshot. Mutations fail closed with an online-required message. Playwright `e2e/offline.spec.ts`.

2026-08-21 — Reopened by implementation audit. When identity lookup itself is offline, the previous
local identity remains selected and its private snapshots can still be served. SI-06 requires a
positive current-session identity before private offline reads.

2026-08-21 — SI-06 complete. Private snapshots require an identity confirmed in the current browser
tab; logout clears snapshots and service-worker state before the network call. Playwright passed
the same-user, account-change and logout-then-offline cases (3/3; full browser matrix 27/27).
