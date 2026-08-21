# 15 — Plan spatially with synchronized Map and Timeline

**Status:** reopened

## Milestone

M3

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

14 — Place search; 07 — Timeline

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M3
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler selects itinerary content between Map and Timeline with mobile focus and desktop simultaneity.

## What to build

Implement lazy Google Maps presentation adapter, markers/route-ready overlays, bidirectional selection, mobile full-screen Map mode with accessible close/sheet, desktop 400–520px Timeline plus flexible map, and failure fallback.

## Domain constraints

Map renders AMBLA structures and is never a source of truth.

## UX constraints

Timeline first on mobile; simultaneous desktop; no 50/50 mandate; complete textual equivalent.

## NFR constraints

Maps lazy loaded, entry/auth bundle budgets, keyboard/non-map access, provider failure keeps Timeline.

## Acceptance criteria

- [ ] Timeline selection focuses matching marker and marker selection opens matching item context.
- [ ] Map code is absent from routes that do not need it.
- [ ] Maps failure leaves all critical itinerary information/actions in Timeline.
- [ ] Required responsive widths pass without nested-scroll trap.

## Tests

Component synchronization; lazy-load bundle check; Playwright mobile/desktop/failure.

## Out of scope

Route computation, turn-by-turn.

## Risk

MEDIUM

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — Itinerary Timeline stays the textual equivalent. Map pane is itinerary-only; missing browser key keeps Timeline plus named stop list. Desktop Timeline is 400–520px with a flexible map; mobile Map is a closeable fullscreen overlay above the shell header.
