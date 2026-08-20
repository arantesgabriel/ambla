# 33 — Deploy observable services with SLO and release smoke controls

**Status:** ready-for-agent

## Milestone

M8

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

31 — Provider budgets; 32 — Quality gates; 02 — Health foundation

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M8
- `docs/implementation/Implementation_Strategy.md`

## User outcome

Operators can deploy web/API/worker to Railway, correlate failures, see user-impact alerts, and run safe post-deploy smoke.

## What to build

Finalize Railway service/deploy definitions, apps/api migration pre-deploy ownership, environment separation, health routing, Sentry web/API/worker, Pino/OTel correlation, product/provider/AI metrics, rolling-30d SLOs, error-budget actions, alerts, rollback and smoke scripts.

## Domain constraints

Operational telemetry carries IDs/metadata, not private content; external providers do not gate readiness.

## UX constraints

User-facing failures map to recoverable states without leaking internals.

## NFR constraints

99.5% availability/mutation, 99% worker recoverable, 50/80/100 error-budget actions, user-impact-first alerts.

## Acceptance criteria

- [ ] Local/staging definitions build all services and enforce migration ownership/order.
- [ ] Request → job → provider correlation is testable without sensitive payloads.
- [ ] SLO/alert/runbook definitions cover core error, budget, backup failure, worker backlog.
- [ ] Post-deploy smoke covers health, auth/session, Trip read/write, worker and degradation.

## Tests

Config/schema tests; telemetry/redaction integration; deployment dry-run; smoke fixtures.

## Out of scope

Actual Railway authorization, DNS, 24/7 on-call.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

