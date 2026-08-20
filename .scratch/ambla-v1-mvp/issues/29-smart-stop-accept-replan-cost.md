# 29 — Accept a Smart Stop through impact preview and coherent replanning

**Status:** ready-for-agent

## Milestone

M7

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

28 — Smart Stop discovery; 20 — Proposal Apply/Undo

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M7
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler accepts a candidate only after validated route impact, producing a RouteStop and new coherent RoutePlan with honest costs.

## What to build

Implement candidate acceptance command, route-impact/anchor validation preview, explicit approval, RouteStop creation, RoutePlan recalculation/versioning, revision/history/undo, optional fuel/toll/FX context, and location-aware progress without auto-completion.

## Domain constraints

Candidate becomes official only after decision; new plan version; costs/provenance separate; completion explicit.

## UX constraints

Current×Suggested route impact, time/detour/cost confidence, persistent undo, low-attention success.

## NFR constraints

Atomic apply after provider response, idempotency, privacy, provider degradation and cost limits.

## Acceptance criteria

- [ ] Preview leaves official RoutePlan unchanged.
- [ ] Approved candidate creates one RouteStop and new version while anchors remain valid.
- [ ] Stale/concurrent/route-failure path creates no partial stop.
- [ ] Cost unavailable/indicative states remain honest; passing nearby never completes stop.

## Tests

Domain/application; real DB transaction/race; Routes fixtures; API security; Playwright add-stop/replan/undo.

## Out of scope

Turn-by-turn, automatic stop acceptance.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

