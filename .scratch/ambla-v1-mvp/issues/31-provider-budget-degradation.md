# 31 — Keep the core Trip usable under provider failure and hard budgets

**Status:** done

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

- [x] Budget fixtures trigger correct alert/review/degrade/block actions.
- [x] Each OpenRouter/Places/Routes/Maps/location/Weather/fuel/FX/connectivity failure preserves documented fallback.
- [x] Noncompliant AI endpoint is never selected.
- [x] Kill switches preserve manual core, Timeline, and collaboration refresh.

## Tests

Budget state tests; adapter failure matrix; readiness integration; UI fallback smoke.

## Out of scope

Dynamic multi-model router, provider billing account changes.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-21 — Monthly provider spend is attributed per deployment environment with 70/85/95/100 actions (internal log, never visible credits). Kill switches for complex Ambla, Smart Stop deep enrichment, Weather, and fuel default off and leave Timeline/collaboration/manual Trip usable. OpenRouter rejects a non-allowlisted provider even if the gateway returns one. Adapters use bounded retry for idempotent queries, honor Retry-After, and fail fast through an in-process circuit. Weather is omitted; fuel shows Price unavailable; Places/Routes/Maps/Ambla/location/FX/offline fallbacks remain. Residual: live Google/OpenRouter smoke and production billing-account budgets stay human checkpoints; estimated cost is operational attribution, not an invoice.

2026-08-23 — Provider budget/degradation suites and the eight full-stack journeys pass with external providers absent. Live provider policy, quotas and billing alerts remain explicit human provisioning checkpoints only.
