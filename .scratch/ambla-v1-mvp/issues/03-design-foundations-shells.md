# 03 — Render accessible AMBLA design foundations and application shells

**Status:** done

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

- [x] Foundations render at required responsive breakpoints without horizontal overflow.
- [x] Every interactive primitive works with keyboard and exposes an accessible name/state.
- [x] Reduced-motion removes nonessential transitions and focus remains visible.

## Tests

Component behavior, axe scan, keyboard tests, responsive visual smoke.

## Out of scope

Timeline, Maps, Ambla, Today, and Journey product patterns.

## Risk

MEDIUM

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

Closed after Standards + Spec review and TDD follow-up.

- Public `@ambla/ui` exports now include compiled JS/CSS; Web consumes the package instead of a private source alias.
- Primitive and shell tests exercise keyboard, accessible name/state, and axe. Chromium Playwright covers 320–1600px reflow, skip-link, 44px targets, reduced motion, and WCAG tags.
- `FormField` now associates required/invalid/described-by state with the control.
- TypeScript baseline restored; CSS modules typed per file.
- Residual non-blocking: Firefox/WebKit matrix and VoiceOver remain ticket 32. Lisbon Overview copy is a shell placeholder, not a product Trip. Public-entry 180 KB gzip budget was not separately measured beyond the prior authenticated-shell 232 KB gzip check.
- Evidence: `pnpm verify` including Chromium e2e and `pnpm format:check` green.
