# 02 — Harden passwordless ingress and client IP

**Blocked by:** None — can start immediately  
**Status:** done

**Goal:** Ensure every passwordless/Guest credential entry point has effective abuse controls and a
trustworthy client-IP interpretation in the deployed topology.

**Why this ticket exists:** The wildcard Better Auth route may expose an alternate Magic Link path;
fixed-window process-local limits can reset per instance; and Fastify lacks explicit trusted-proxy
policy. These are named rollout prerequisites.

**User-visible behavior:** Legitimate Google, Magic Link, join, recovery, upgrade, and AI entry points
continue to work with consistent retry guidance while abuse is throttled uniformly.

**Scope:** Inventory reachable credential endpoints; close or equivalently protect alternate Magic
Link issuance; establish a deployment-correct limiter seam; configure trusted proxies; standardize
429 responses; add release verification.

**Out of scope:** New auth providers, Guest flows themselves, password auth, enterprise infrastructure
not justified by the deployment topology.

**Dependencies:** None — can start immediately. Must land before 16; parallel-safe with 01 and 03.

**Architecture / seams:** API security boundary and rate-limiter port; config owns topology facts.
Domain policies remain independent of IP and limiter implementation.

**Existing code likely affected:** `apps/api/src/auth.ts`, `app.ts`, `server.ts`, `security.ts` and
integration tests; `packages/application/src/rate-limit.ts`; `packages/config/src`; deployment/runbook
configuration.

**Domain invariants:** Rate limits narrow access but never grant authority; all supported Magic Link
issuance paths have equivalent controls; untrusted forwarding headers cannot choose identity keys.

**Data/schema impact:** None unless the chosen deployment-correct limiter requires an approved
persistence adapter. Do not add Redis without a measured/approved need.

**API / contract impact:** Stable RFC 9457 429 shape and retry metadata across protected endpoints;
alternate unsafe issuance is unavailable or equivalently guarded.

**Frontend impact:** Existing auth/join UI renders accessible retry guidance and does not leak whether
an email or identity exists.

**Security considerations:** Validate trusted proxy hops explicitly; resist spoofed X-Forwarded-For;
generic Magic Link responses; no secrets in limiter keys/logs.

**Concurrency / idempotency:** Limiter decisions must remain correct across intended process count;
retries after the window must not duplicate downstream mutations.

**Observability:** Per-route allow/deny metrics with coarse hashed/anonymous keys; saturation alerts;
deployment check for proxy configuration. Never log raw IP with credential tokens, Magic Links,
GuestSession, invite, or recovery tokens.

**Tests:** Unit topology/key tests; API tests for every issuance path, spoofed headers, 429 shape, and
window reset; deployment integration/smoke for multi-instance behavior where applicable.

**Acceptance criteria:**

- [ ] No reachable Magic Link issuance path bypasses the approved limits.
- [ ] Given attacker-controlled forwarding headers, the server does not trust an unapproved client IP.
- [ ] Limits remain effective for the actual deployment topology.
- [ ] Valid clients receive generic, accessible retry guidance.

**Rollback / rollout:** Configuration defaults must fail safely. Do not enable Progressive Identity
until production/staging proxy and limiter behavior is verified.

**Definition of Done:** Behavior and config implemented; security/API tests green; typecheck/lint/build
green; topology runbook and alerts updated; no secret-bearing telemetry; no auth regression.

## Comments

### 2026-08-23 — Completed

- Blocked Better Auth's direct `/v1/auth/sign-in/magic-link` issuance route; only AMBLA's generic,
  rate-limited endpoint remains available.
- Added explicit trusted proxy CIDR configuration. Production fails closed without it; Fastify never
  uses `trustProxy=true` or hop-count trust.
- Made the V1 process-local limiter topology explicit with `API_REPLICA_COUNT=1`; configuration
  rejects scale-out until an approved shared limiter exists. Redis was not introduced.
- Added privacy-safe rate-limit denial events by coarse scope, plus Railway and incident runbook
  guidance.
- Green evidence: config 11/11; Fastify security 21/21; PostgreSQL auth 6/6; API unit 13/13;
  API/config typecheck, lint, build, and deploy check passed.

**Status:** done
