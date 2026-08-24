# 17 — Answer and explain with privacy-safe Ambla context

**Status:** done

## Milestone

M4

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

16 — Routes/travel legs; 12 — Revision/history; 10 — Profiles/priorities

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M4
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler asks Ambla about the Trip and receives an Answer or Insight without any state mutation.

## What to build

Implement relevant-context assembler, structured Answer/Insight schemas, OpenRouter adapter using approved ZDR allowlist and DeepSeek V4 Flash default, streaming/processing state, telemetry metadata, privacy fail-closed behavior, and contextual UI entry.

## Domain constraints

Conversation is not truth; Insight cannot mutate; rules/calculations remain deterministic.

## UX constraints

Ambla is contextual, not a tab/persona; no neon/sparkle; uncertainty and evidence are clear.

## NFR constraints

No prompt/output logs, quick state ≤2s p95 and ~20s deadline, 20/min/user, privacy outranks availability.

## Acceptance criteria

- [x] Answer references only assembled relevant context and produces no repository command.
- [x] Unavailable/noncompliant endpoint fails closed while manual Trip remains usable.
- [x] Raw prompt/response absent from logs and cost telemetry stores safe metadata.
- [x] Structured invalid output is rejected.

## Tests

Context minimization; adapter/privacy fixtures; schema tests; API/UI degradation.

## Out of scope

Proposed changes, direct database access, sophisticated model router.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — Ask Ambla uses assembled context only (no confirmation codes/coords). OpenRouter adapter fails closed without key/ZDR/allowlist. HTTP omits telemetry; `ambla_usage_events` stores metadata only. Invalid structured output is rejected. Manual plan remains usable.

2026-08-23 — Revalidated through privacy/adapter fixtures, structured-output tests and the real full-stack Ambla fail-closed journey with the manual itinerary still available.
