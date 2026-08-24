# 28 — Discover and explain Smart Stops ahead along the route

**Status:** done

## Milestone

M7

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

27 — Journey shell/RoutePlan; 14 — Places search

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M7
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A road traveler sees provisional stop candidates that fit needs and constraints ahead, not merely nearby.

## What to build

Implement deterministic need detection, Search Along Route adapter, cheap filtering, stop windows, hard elimination, progressive enrichment, ranking/explanation, combine-needs logic, and SmartStopCandidate UI.

## Domain constraints

SmartStopCandidate ≠ RouteStop; closed/behind/backtracking/detour/anchor violations eliminated; no invented fuel range.

## UX constraints

Prioritize time ahead, detour, fit, open/status, price, rating; clearly provisional; low-attention comparison.

## NFR constraints

Field Masks, cost telemetry, kill switch for deep enrichment, provider timeout/degradation.

## Acceptance criteria

- [x] Fixtures rank ahead candidates and eliminate behind/unsafe/closed/excessive-detour options.
- [x] Compatible fuel/coffee/food/restroom needs combine when safe.
- [x] Candidate displays time ahead and detour before rating.
- [x] Provider failure returns manual stop path and preserves RoutePlan.

## Tests

Ranking worked examples; adapter fixtures; negative constraints; UI/a11y.

## Out of scope

Automatic insertion, nearby-only ranking, exact fuel autonomy.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — SmartStopCandidate stays provisional until accept. Ranking is ahead-not-nearby and eliminates behind/closed/excessive detour. Provider failure keeps the current RoutePlan and offers a manual stop path.

2026-08-23 — Revalidated deterministic ranking/elimination, Search Along Route fixtures, low-attention UI and provider-failure preservation through unit, integration and release Journey seams.
