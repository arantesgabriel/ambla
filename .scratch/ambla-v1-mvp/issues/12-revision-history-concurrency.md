# 12 — Reject stale writes and record meaningful Trip changes

**Status:** done

## Milestone

M2

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

11 — Booking components; 06 — Manual editor

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M2
- `docs/implementation/Implementation_Strategy.md`

## User outcome

Collaborators never silently overwrite newer Trip state and can attribute meaningful manual changes.

## What to build

Implement monotonic TripRevision, ETag/If-Match/base revision, idempotency keys, immutable ChangeRecord with actor separate from executionSource, conflict Problem Details, and safe transaction boundaries for all meaningful mutations.

## Domain constraints

Official current state remains relational; audit history is not event sourcing; merge requires an explicit proven-safe rule.

## UX constraints

Conflict explains refresh/review action and never silently discards input.

## NFR constraints

Atomic revision+change transaction; retry-sensitive commands idempotent; core transaction budget.

## Acceptance criteria

- [x] Two clients editing same revision cause one success and one 409 without overwrite.
- [x] Manual meaningful mutation increments revision and records actor/executionSource.
- [x] Retry with same idempotency key does not duplicate effects.
- [x] Unrelated automatic merge is absent unless explicitly modeled.

## Tests

Domain revision; application idempotency; PostgreSQL race integration; Fastify 409 contract.

## Out of scope

Ambla proposal Apply/Undo, realtime transport.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — Mutations use `SELECT … FOR UPDATE`, If-Match, 409 Problem Details, ChangeRecord with actor vs executionSource, and Idempotency-Key replay.

2026-08-21 — Reopened by implementation audit. The transaction accepted both the base and output
revision, so two clients could write the same N+1 without a conflict. Phase 1 requires strict CAS
and a real PostgreSQL race proving one success, one 409 and no overwrite (SI-01).

2026-08-21 — Phase 1 remediation complete. Strict PostgreSQL CAS permits exactly one writer for a
base revision; the losing command returns 409 without overwrite. Every command that mutates the
official Trip aggregate requires `If-Match`, and the Web client propagates the loaded revision.
API integration passed 43/43, including the real PostgreSQL race and immutable change evidence.
