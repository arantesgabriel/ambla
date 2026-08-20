# 31 — Keep the core Trip usable under provider failure and hard budgets

**Status:** ready-for-agent

## Milestone

M8

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

29 — Smart Stop Apply; 21 — Ambla jobs/evals

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M8
- `docs/implementation/Implementation_Strategy.md`

## User outcome

Operators can control provider cost and travelers retain manual saved value during every expected provider failure.

## What to build

Implement monthly spend attribution, 70/85/95/100 actions, environment quotas, approved-provider allowlist enforcement, kill switches for complex Ambla/Smart Stop deep enrichment/Weather/fuel, circuit/bounded retry policies, and degradation test matrix.

## Domain constraints

Provider fact is never truth; privacy fail-closed; core saved Trip does not depend on external providers.

## UX constraints

Graceful omission/manual fallback with honest unavailable/freshness language.

## NFR constraints

Alerts at thresholds, no visible credits, safe telemetry, providers excluded from readiness.

## Acceptance criteria

- [ ] Budget fixtures trigger correct alert/review/degrade/block actions.
- [ ] Each OpenRouter/Places/Routes/Maps/location/Weather/fuel/FX/connectivity failure preserves documented fallback.
- [ ] Noncompliant AI endpoint is never selected.
- [ ] Kill switches preserve manual core, Timeline, and collaboration refresh.

## Tests

Budget state tests; adapter failure matrix; readiness integration; UI fallback smoke.

## Out of scope

Dynamic multi-model router, provider billing account changes.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

