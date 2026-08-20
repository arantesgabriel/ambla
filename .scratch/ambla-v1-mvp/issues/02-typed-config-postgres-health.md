# 02 — Run typed services against real PostgreSQL with health and observability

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

- [x] Invalid required config fails startup with a safe actionable error.
- [x] Live reports process health; ready reports database readiness without depending on Google/OpenRouter.
- [x] Migrations reconstruct an empty real PostgreSQL database and integration tests connect to it.
- [x] Logs carry request/job correlation without prohibited sensitive fields.

## Tests

Config unit tests; PostgreSQL migration/readiness integration; log-redaction tests.

## Out of scope

Production secrets, real Railway/Sentry provisioning.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

Closed after reaudit of `93abfbd` + `58f0dbb` and a follow-up OTel fix.

- Spec review: no blocking gaps. First-review findings (CORS, bounded readiness, Prisma URL, Web config, Pino redaction, Sentry scrub, OTel seam, Web Sentry, N−1 harness) remain resolved.
- Standards review: `url.path` now records pathname only and omits query strings. Unused `startRuntimeSpan` helper removed.
- Residual non-blocking: `apps/api/src/observability.ts` still re-exports config; PostgreSQL URL validation still exists in both config and Prisma environment. Consolidate later if they diverge.
- Evidence: `pnpm verify` (lint, typecheck, unit, PostgreSQL 18 Testcontainers, API integration, architecture, secret scan) green; `pnpm scan:dependencies` reported no known high vulnerabilities.
