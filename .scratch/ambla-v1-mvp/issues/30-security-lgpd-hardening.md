# 30 — Enforce Closed Alpha security and LGPD operational paths

**Status:** done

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

- [x] All role/outsider/cross-Trip negative tests pass across every object.
- [x] CSRF/CORS/headers/rate limit/SSRF/token redaction tests pass.
- [x] Export/access/correction/delete flows are operable and purge timing recorded.
- [x] No prohibited token/code/location/prompt data appears in persistent logs.

## Tests

Security integration/fuzz fixtures; policy audit; privacy workflow; dependency/secret scans.

## Out of scope

Legal policy drafting beyond operational engineering, CAPTCHA by default.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-21 — CSRF Origin allowlist on cookie-authenticated unsafe requests; HSTS/CSP/nosniff/Referrer-Policy/Permissions-Policy on API and Next; configurable public 60/min/IP and authenticated 300/min/user with `Retry-After`; join/share baseline 30/10min. Privacy inventory, `GET /v1/me/export`, `PATCH /v1/me`, `POST /v1/me/deletion-requests` with 30-day purge. Outsider 403 suite covers trip objects. Residual: some mutation routes still validate the body before trip access (400 instead of 403) when the payload is empty — not a privilege escalation. CAPTCHA remains out of scope.

2026-08-21 — Reopened by implementation audit. Missing Origin failed open, arbitrary cookies selected
the authenticated limiter, Inbox remained vulnerable to DNS rebinding, and `completeDuePurges` was
not scheduled nor complete for the primary-data inventory. SI-03 through SI-08 are active.

2026-08-21 — SI-03 through SI-08 complete. Production-cookie CSRF is fail-closed; a cheap pre-auth
IP guard bounds session lookups before the separate verified-actor budget; Inbox fetching pins a
validated public address at each redirect hop. The worker schedules idempotent purges every minute.
PostgreSQL 18 proves solo deletion, collaborative preservation/anonymization, auth/session cleanup,
participant dissociation and repeated execution; Playwright proves offline account isolation.
