# 24 — Use Today for Now, Next, changes, and Directions

**Status:** done

## Milestone

M6

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

23 — Planning completion; 20 — Proposal Apply/Undo

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M6
- `docs/implementation/Implementation_Strategy.md`

## User outcome

On an active Trip day, a traveler sees immediate operational context and can reach Booking/address/Directions quickly.

## What to build

Implement Trip phase/date derivation, Today projection (Now/Next/Important Change/Rest of Day), low-attention TodayShell, Booking/address actions, external navigation deep links, contextual Ambla entry, and provider-free fallback.

## Domain constraints

Today is projection; completed is explicit, not inferred; Trip phase remains derived.

## UX constraints

52px primary actions, low attention, tabular time, no normal-itinerary filter masquerading as Today.

## NFR constraints

Cached/healthy display target, keyboard/touch/screen reader, directions URL safety.

## Acceptance criteria

- [x] Active day orders Now/Next/change/rest correctly across time fixtures.
- [x] Booking/address detail and external Directions work without turn-by-turn implementation.
- [x] Today works with no Ambla/Maps/location.
- [x] No item auto-completes from time alone.

## Tests

Projection/timezone tests; API; UI/a11y; Playwright active-trip.

## Out of scope

Foreground location, background notifications.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — Today is a timezone-aware projection (Now/Next/Important Change/Rest of Day). Completed stays explicit. Directions are https Google/Apple Maps URLs only. Home/Overview send ACTIVE trips to `/today`. Playwright `e2e/today.spec.ts`.

