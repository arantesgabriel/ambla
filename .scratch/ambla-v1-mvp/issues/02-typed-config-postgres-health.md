# 02 — Run typed services against real PostgreSQL with health and observability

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

Operators can start web, API, and worker with validated configuration and distinguish liveness from readiness.

## What to build

Add typed per-runtime environment contracts, Prisma/PostgreSQL foundation, initial migration, isolated integration database flow, `/health/live`, `/health/ready`, Pino correlation, and Sentry/telemetry no-op-safe foundations.

## Domain constraints

Prisma remains outside Domain; providers are not readiness dependencies; apps/api is the sole migration owner.

## UX constraints

Health is operational; web retains the AMBLA visual baseline without dashboard UI.

## NFR constraints

Empty-DB reconstruction, previous-schema upgrade harness, redacted logs, graceful missing optional credentials.

## Acceptance criteria

- [ ] Invalid required config fails startup with a safe actionable error.
- [ ] Live reports process health; ready reports database readiness without depending on Google/OpenRouter.
- [ ] Migrations reconstruct an empty real PostgreSQL database and integration tests connect to it.
- [ ] Logs carry request/job correlation without prohibited sensitive fields.

## Tests

Config unit tests; PostgreSQL migration/readiness integration; log-redaction tests.

## Out of scope

Production secrets, real Railway/Sentry provisioning.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

