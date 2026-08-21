# 32 — Meet accessibility, browser, responsive, and performance gates

**Status:** done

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

- [x] Automated critical-flow scans report no known Critical/Serious violations.
- [x] Chromium/Firefox/WebKit critical smoke and responsive/reduced-motion tests pass.
- [x] Bundle budgets and measured API/DB directional targets pass or have no release-blocking regression.
- [x] Manual-smoke checklist is complete and ready for human execution where device access is external.

## Tests

Playwright matrix; axe; keyboard/reflow; performance/bundle/API/DB benchmarks.

## Out of scope

Formal certification, unsupported legacy browsers.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-21 — Chromium keeps the full Playwright suite. Firefox and WebKit run `e2e/critical-matrix.spec.ts` (Home/Create Trip/Join, Today, Journey) with axe Critical/Serious, 320px and 640px reflow, and reduced motion. Timeline status is named in text; item moves announce via a polite live region. First-load JS budgets exclude Next polyfill shims and pass 180 KB gzip on `/` and 250 KB gzip on Create Trip / Itinerary / Today / Journey. Core trip reads batch places and trip-list destinations/participants. CWV observers record LCP/INP/CLS locally without PII. Manual VoiceOver/Safari/Android smoke lives in `docs/qa/Closed_Alpha_Manual_Smoke.md`. Residual: human device/VoiceOver execution; field CWV once RUM exists; skip-link first Tab is Chromium-covered because WebKit does not focus links on Tab.

