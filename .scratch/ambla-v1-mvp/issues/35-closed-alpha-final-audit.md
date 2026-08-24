# 35 — Pass the final AMBLA Closed Alpha release audit

**Status:** done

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

- [x] Clean checkout passes lint/typecheck/unit/integration/build/scans/migration reconstruction.
- [x] Eight release seams and required negative/degradation/eval suites pass.
- [x] Final audit has no blocking Domain/architecture/security/privacy/accessibility/data-loss finding.
- [x] Evidence lists human-only provisioning, device dogfood, provider policy, and restore drill still pending without calling production ready.

## Tests

Entire suite and documented manual/external checkpoints.

## Out of scope

Fabricating provider credentials, billing, DNS, real device results or restore evidence.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-21 — Implementation of M0–M8 is complete in-repo. `docs/ops/Closed_Alpha_Evidence.md` maps the eight journeys to Playwright seams, evals, degradation/privacy/offline suites, and backup rehearsal. `pnpm check:closed-alpha` fails if the evidence claims production ready or checks off the restore drill. Human provisioning, device dogfood, provider-policy verification, and the real restore drill remain pending. No in-repo P1.

2026-08-21 — Superseded by `docs/qa/Implementation_Audit_2026-08-21.md`. The release suites mock
AMBLA's own API, the release checker verifies file presence/text, and multiple P1 findings remain.
This ticket is blocked by every open row in `docs/qa/Remediation_Tracker.md`.

2026-08-23 — The remediation tracker is closed. The full root gates, real-PostgreSQL integration matrix,
negative/degradation/eval suites, and eight Web → API → PostgreSQL release journeys pass. Final review
findings in this change were resolved; remaining provider provisioning, deployment/DNS, real-device
dogfood and restore drill are explicitly human checkpoints, so this does not claim production readiness.
