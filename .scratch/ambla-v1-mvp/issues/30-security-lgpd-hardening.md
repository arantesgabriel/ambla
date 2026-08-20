# 30 — Enforce Closed Alpha security and LGPD operational paths

**Status:** ready-for-agent

## Milestone

M8

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

13 — Realtime; 20 — Apply/Undo; 26 — Location; 29 — Smart Stop Apply

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M8
- `docs/implementation/Implementation_Strategy.md`

## User outcome

Travelers' sessions, shared Trips, provider inputs, AI context, location, and privacy rights are protected across all core flows.

## What to build

Complete CSRF/CORS/headers, SSRF defense, session/token hardening, configurable rate limits/429 guidance, secret and sensitive-log controls, object authorization audit, data inventory/purpose/legal basis/retention, access/correction/export/deletion and 30-day purge workflow.

## Domain constraints

Authorization is Domain policy; external content is data not authority; deletion preserves only lawful retention.

## UX constraints

Generic auth errors, clear privacy actions, no visible AI credits/CAPTCHA default.

## NFR constraints

ASVS 5 L2 applicable baseline; log 30d default; negative role/cross-Trip suite; dependency/security gates.

## Acceptance criteria

- [ ] All role/outsider/cross-Trip negative tests pass across every object.
- [ ] CSRF/CORS/headers/rate limit/SSRF/token redaction tests pass.
- [ ] Export/access/correction/delete flows are operable and purge timing recorded.
- [ ] No prohibited token/code/location/prompt data appears in persistent logs.

## Tests

Security integration/fuzz fixtures; policy audit; privacy workflow; dependency/secret scans.

## Out of scope

Legal policy drafting beyond operational engineering, CAPTCHA by default.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

