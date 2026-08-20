# 32 — Meet accessibility, browser, responsive, and performance gates

**Status:** ready-for-agent

## Milestone

M8

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

29 — Road Journey complete; 25 — Offline; 23 — Planning completion

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M8
- `docs/implementation/Implementation_Strategy.md`

## User outcome

Critical journeys are usable across supported browsers, input modes, assistive technology, zoom, motion settings, and performance budgets.

## What to build

Audit/fix all critical flows, automated axe, keyboard alternatives, VoiceOver-friendly semantics, 200% zoom/320px reflow, reduced motion, browser matrix, bundle analysis, CWV instrumentation, API/DB performance harness and N+1/query remediation.

## Domain constraints

No semantic distinction conveyed only by color; projections remain truthful under optimization.

## UX constraints

Required 320–1600 widths; touch sizes; no hover/drag/swipe-only critical action; Today/Journey low attention.

## NFR constraints

WCAG 2.2 AA, zero known Critical/Serious automated issues, LCP/INP/CLS/API/bundle/DB targets.

## Acceptance criteria

- [ ] Automated critical-flow scans report no known Critical/Serious violations.
- [ ] Chromium/Firefox/WebKit critical smoke and responsive/reduced-motion tests pass.
- [ ] Bundle budgets and measured API/DB directional targets pass or have no release-blocking regression.
- [ ] Manual-smoke checklist is complete and ready for human execution where device access is external.

## Tests

Playwright matrix; axe; keyboard/reflow; performance/bundle/API/DB benchmarks.

## Out of scope

Formal certification, unsupported legacy browsers.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

