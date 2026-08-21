# 26 — Use ephemeral foreground position for contextual Today replanning

**Status:** done

## Milestone

M6

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

25 — Offline read; 20 — Proposal Apply/Undo; 16 — Routes

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M6
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler may share current foreground context for a clear benefit, or deny it and still use Today/Journey.

## What to build

Implement WebGeolocationAdapter modes, one-shot/moderate/active foreground tracking, accuracy/freshness/throttling, derived CurrentPositionContext, consent UI, manual delay/deviation input, proposal-based replan, and teardown.

## Domain constraints

CurrentPositionContext ≠ LocationHistory; no auto-complete/proximity authority; important change reuses proposal flow.

## UX constraints

Ask only contextually, no onboarding nag, explain benefit, clear denied/unavailable/manual path.

## NFR constraints

No persistence/raw precise logs/LLM coordinates when derived context suffices; 60/min/user; privacy/security review.

## Acceptance criteria

- [x] Permission denial leaves Today/Journey functional.
- [x] Poor/stale accuracy limits claims and does not trigger false delay.
- [x] Raw positions disappear after need/session and are absent from DB/logs.
- [x] Manual or reliable contextual delay produces preview, not direct mutation.

## Tests

Location adapter fixtures; privacy persistence/log scan; UI permissions; Playwright denial/proposal.

## Out of scope

Background location, history, silent sharing, proactive urban running-late product.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — `CurrentPositionContext` is ephemeral. Accuracy/freshness gates delay inference. Manual delay creates a PRESENTED proposal via `UPDATE_SCHEDULE` without bumping TripRevision. Location is 60/min/user and is not persisted. Playwright `e2e/location-delay.spec.ts`.

