# 20 — Apply and reliably undo an approved Ambla proposal

**Status:** done

## Milestone

M4

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

19 — Proposal preview; 12 — Revision/history

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M4
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler explicitly applies a valid proposal and can undo it through structured history.

## What to build

Implement permission/revision/confirmation revalidation, atomic ChangeSet Apply, ChangeRecord, revision increment, proposal APPLIED/UNDONE/SUPERSEDED behavior, inverse/restore strategy, notification, and contextual Undo UI.

## Domain constraints

Ambla is executionSource, traveler is actor/authority; stale writes never overwrite; Undo derives from structured history.

## UX constraints

Apply is explicit; success exposes persistent contextual Undo; conflicts preserve review input.

## NFR constraints

Idempotent Apply, atomic transaction, cross-Trip negatives, mutation latency/correlation.

## Acceptance criteria

- [x] Apply changes official state only after explicit authorized confirmation.
- [x] Concurrent revision causes safe conflict and no partial operations.
- [x] Retry cannot duplicate ChangeRecord or revision.
- [x] Undo restores validated prior structured state and records history.

## Tests

Domain/apply/undo unit; real PostgreSQL transaction/race; API security/idempotency; Playwright review/apply/undo.

## Out of scope

Undo from chat text, autonomous apply.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — Apply is explicit (dialog), uses `executionSource: AMBLA`, traveler remains actor. Idempotency is checked before stale-revision refusal. Undo restores prior item state through inverse ChangeSet.

