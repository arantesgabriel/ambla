# 01 — Bootstrap the reproducible AMBLA monorepo and correctness gate

**Status:** ready-for-agent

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

- [ ] A clean checkout installs with the pinned package manager and builds all three apps.
- [ ] CI runs lint, typecheck, unit, integration, build, vulnerability/secret scans, and architecture checks.
- [ ] A deliberate forbidden Domain import fails the architecture test.

## Tests

Tooling smoke, architecture negative fixture, workspace build.

## Out of scope

Database schema, auth, product features, deployment provisioning.

## Risk

MEDIUM

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

