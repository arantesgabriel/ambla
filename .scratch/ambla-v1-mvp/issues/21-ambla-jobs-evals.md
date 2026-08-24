# 21 — Run complex Ambla work as idempotent jobs with quality evals

**Status:** done

## Milestone

M4

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

20 — Apply/Undo; 02 — PostgreSQL/worker foundation

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M4
- `docs/implementation/Implementation_Strategy.md`

## User outcome

Long build/review/replan work has visible recoverable job state and measurable model quality.

## What to build

Integrate pg-boss queues/handlers, small ID payloads, QUEUED/RUNNING/SUCCEEDED/FAILED/CANCELLED status, retry/idempotency/correlation, UI polling/notification, eval harness and representative fixtures.

## Domain constraints

Jobs orchestrate application use cases and never bypass proposal/domain validation.

## UX constraints

Explicit processing/progress/failure/retry states; no fake streaming completion.

## NFR constraints

2–4 worker concurrency config, queue wait p95 <10s target, 3 complex concurrent/user, safe logs/cost.

## Acceptance criteria

- [x] Duplicate delivery produces one logical result.
- [x] Failed job reaches known recoverable state with safe retry guidance.
- [x] Eval suite covers bookings/fixed, constraints, group trade-offs, relaxed plan, tools, ChangeSet, facts, road replan.
- [x] Ordinary CI uses fixtures, not live provider uptime.

## Tests

pg-boss integration; handler idempotency; API status; UI state; eval suite.

## Out of scope

Multi-agent product swarm, Redis/BullMQ.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — pg-boss queue `ambla.complex` carries `{ jobId }` only. Kill switch `ENABLE_AMBLA_COMPLEX=false` fails closed with retry guidance. `processAmblaJob` is idempotent. Nine fixture evals run in ordinary CI.

2026-08-23 — Worker/application integration and the nine-fixture eval suite pass without live provider uptime; completion/failure/retry states remain observable through the public API/UI seams.
