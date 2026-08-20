# 35 — Pass the final AMBLA Closed Alpha release audit

**Status:** ready-for-agent

## Milestone

M8

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

30 — Security/LGPD; 31 — Provider resilience/budgets; 32 — Accessibility/performance; 33 — Observability/deployment; 34 — Backup/restore

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M8
- `docs/implementation/Implementation_Strategy.md`

## User outcome

The repository proves all eight product journeys and clearly distinguishes implementation completeness from external provisioning readiness.

## What to build

Run full clean install/migrations/gates, eight E2E seams, AI evals, architecture/domain/UI/security/privacy/database/realtime/offline/Journey audit, regression/finding fixes, dogfood fixtures/checklists, release evidence index, known-issue/P1 review, and final operator instructions.

## Domain constraints

Audit every critical distinction and forbid direct Ambla/provider mutation or cross-Trip access.

## UX constraints

Verify design thesis, navigation, Timeline, contextual Ambla, Today/Journey low attention, and no dashboard/AI/productivity anti-patterns.

## NFR constraints

All PR/Main/production gates; no P1/high-risk blocker; external checkpoints explicitly statused.

## Acceptance criteria

- [ ] Clean checkout passes lint/typecheck/unit/integration/build/scans/migration reconstruction.
- [ ] Eight release seams and required negative/degradation/eval suites pass.
- [ ] Final audit has no blocking Domain/architecture/security/privacy/accessibility/data-loss finding.
- [ ] Evidence lists human-only provisioning, device dogfood, provider policy, and restore drill still pending without calling production ready.

## Tests

Entire suite and documented manual/external checkpoints.

## Out of scope

Fabricating provider credentials, billing, DNS, real device results or restore evidence.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

