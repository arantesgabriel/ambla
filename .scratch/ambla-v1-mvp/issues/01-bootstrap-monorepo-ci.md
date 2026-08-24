# 01 — Bootstrap the reproducible AMBLA monorepo and correctness gate

**Status:** done

## Milestone

M0

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

None — can start immediately

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M0
- `docs/implementation/Implementation_Strategy.md`

## User outcome

Contributors can install once and run consistent lint, typecheck, unit, integration, build, scan, and architecture commands across web, API, worker, and packages.

## What to build

Establish the Node 24/pnpm strict-TypeScript modular-monolith workspace, minimal runnable web/API/worker entrypoints, shared tooling, test runners, CI workflow, secret/dependency scans, and forbidden Domain import checks.

## Domain constraints

The Domain package is framework/provider independent; no speculative domain model or infrastructure.

## UX constraints

Only a minimal accessible product entry is required; no speculative component library.

## NFR constraints

Deterministic installs, documented commands, cache-safe CI, and all mandatory PR gates represented.

## Acceptance criteria

- [x] A clean checkout installs with the pinned package manager and builds all three apps.
- [x] CI runs lint, typecheck, unit, integration, build, vulnerability/secret scans, and architecture checks.
- [x] A deliberate forbidden Domain import fails the architecture test.

## Tests

Tooling smoke, architecture negative fixture, workspace build.

## Out of scope

Database schema, auth, product features, deployment provisioning.

## Risk

MEDIUM

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

- Implemented in `32f9a9c`; review findings resolved in `06523d8`.
- Gates: `pnpm verify`, `pnpm scan:dependencies`, frozen offline install, formatting, 12 workspace smoke tests, Fastify integration, 3 architecture tests including cross-package relative import rejection, 11 workspace builds.
- Two-axis code review rerun after fixes: 0 Standards findings, 0 Spec findings.
- 2026-08-23 — PostgreSQL 18 compose starts healthy, migrations reconstruct an isolated database, and the root build/architecture gates pass. The migration reconstruction test uses the suite's existing 30-second integration-test allowance under parallel CI load.
