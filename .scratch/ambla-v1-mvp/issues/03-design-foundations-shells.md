# 03 — Render accessible AMBLA design foundations and application shells

**Status:** ready-for-agent

## Milestone

M0

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

01 — Bootstrap monorepo and correctness gate

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M0
- `docs/implementation/Implementation_Strategy.md`

## User outcome

Travelers receive a responsive, recognizable AMBLA shell ready for real vertical features.

## What to build

Implement semantic tokens, Instrument Sans loading/fallback, typography, Button/IconButton/Link/TextField/FormField/Dialog/Sheet/Tabs/Menu/Popover/StatusLabel, layout primitives, and minimal Global/Trip/Focus shell composition using React Aria.

## Domain constraints

UI labels must not collapse Booking/TripItem, status/confidence, or Fixed/Flexible semantics.

## UX constraints

Warm editorial travel × precise operational UI; mobile focus, desktop simultaneity; visible focus; reduced motion; 44px controls.

## NFR constraints

WCAG 2.2 AA baseline, 320px reflow, no second primitive foundation, public bundle budget.

## Acceptance criteria

- [ ] Foundations render at required responsive breakpoints without horizontal overflow.
- [ ] Every interactive primitive works with keyboard and exposes an accessible name/state.
- [ ] Reduced-motion removes nonessential transitions and focus remains visible.

## Tests

Component behavior, axe scan, keyboard tests, responsive visual smoke.

## Out of scope

Timeline, Maps, Ambla, Today, and Journey product patterns.

## Risk

MEDIUM

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

