# 28 — Discover and explain Smart Stops ahead along the route

**Status:** ready-for-agent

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

- [ ] Fixtures rank ahead candidates and eliminate behind/unsafe/closed/excessive-detour options.
- [ ] Compatible fuel/coffee/food/restroom needs combine when safe.
- [ ] Candidate displays time ahead and detour before rating.
- [ ] Provider failure returns manual stop path and preserves RoutePlan.

## Tests

Ranking worked examples; adapter fixtures; negative constraints; UI/a11y.

## Out of scope

Automatic insertion, nearby-only ranking, exact fuel autonomy.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

