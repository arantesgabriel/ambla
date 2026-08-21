# 19 — Compare and decide on an Ambla Proposed Change

**Status:** done

## Milestone

M4

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

18 — Ambla Build/Review; 12 — Revision/history

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M4
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler reviews Current × Suggested with protected context and can Adjust, Dismiss, or prepare to Apply.

## What to build

Implement AmblaProposal/ChangeSet/ChangeOperation/Reason/Evidence lifecycle, baseRevision, domain validation result, Current×Suggested ChangeDiff, Kept/Changed/Why/Impact/uncertainty, Adjust and Dismiss paths.

## Domain constraints

TripProposal ≠ official Trip; DRAFT/PRESENTED/DISMISSED/SUPERSEDED rules; fixed/confirmed/constraints protected.

## UX constraints

Outcome first, explicit preview, no magical AI visual universe, important warnings persistent.

## NFR constraints

Object authorization, stale detection, structured schema validation, no private payload logging.

## Acceptance criteria

- [x] Presenting a proposal does not change Trip revision or official state.
- [x] Preview identifies kept/changed operations and material impact.
- [x] Invalid or stale proposal cannot be presented as safely applicable.
- [x] Dismiss/Adjust transition without mutation.

## Tests

Proposal state machine; validation cases; API authorization/stale negatives; ChangeDiff accessibility.

## Out of scope

Transactional Apply and Undo.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — Present/Dismiss/Adjust persist AmblaProposal without `applyMutation`. ChangeDiff shows Kept/Changed/Why/Impact. Stale proposals disable Apply.

