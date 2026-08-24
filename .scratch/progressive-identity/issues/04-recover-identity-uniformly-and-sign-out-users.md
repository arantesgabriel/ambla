# 04 — Recover identity uniformly and sign out Users

**Blocked by:** 03 — Resolve identity through ActorContext  
**Status:** done

**Goal:** Give every product request a consistent expired/unauthorized recovery path and provide
complete Registered User logout.

**Why this ticket exists:** Only `/v1/me` currently drives central identity/cache behavior; other 401s
fail locally. Registered logout also lacks a product journey. Both are rollout prerequisites.

**User-visible behavior:** Expired access from any page clears unsafe cached identity data, preserves a
safe destination intent, and leads to login/join/recovery. Registered Users can sign out predictably.

**Scope:** Central request error handling; safe EntryIntent capture; cache/snapshot clearing rules;
registered logout UI/API integration; accessible loading/error/retry states across shared shells.

**Out of scope:** Guest logout, recovery credential, additional-Trip conversion gate, IdentityUpgrade.

**Dependencies:** Hard dependency: 03. Parallel-safe with 05 after shared client boundaries settle.
Must land before 09 and 16.

**Architecture / seams:** ExperienceContext drives navigation recovery; ActorContext remains identity
source; frontend handling does not become authorization.

**Existing code likely affected:** `apps/web/lib/auth.ts`, request client/cache helpers, root/product
layouts and login page; Better Auth logout route/client; page-local Trip fetch handlers and E2E auth
tests.

**Domain invariants:** A 401 means no valid Actor for that request, not “Guest”; safe intent cannot
contain secrets or authorize access; logout does not delete User/Trip data.

**Data/schema impact:** None.

**API / contract impact:** Normalize 401/403 Problem Details where needed; use existing Better Auth
session revocation for Registered logout; expose no account-existence detail.

**Frontend impact:** Central navigation and feedback; exact safe internal URL preservation; keyboard-
accessible logout; mobile and reduced-motion behavior; remove duplicated page-local identity guesses.

**Security considerations:** Prevent open redirects and cross-Trip intent escalation; clear private
offline snapshots on identity loss; retain only non-secret resumable intent.

**Concurrency / idempotency:** Multiple simultaneous 401s cause one coherent recovery transition.
Repeated logout is safe and leaves no valid registered cookie.

**Observability:** Count recovery causes and logout outcomes by safe category; never log cookies,
intents containing private draft content, Magic Links, or tokens.

**Tests:** Unit intent sanitization; API logout/session tests; web tests for simultaneous 401s and cache
clearing; E2E expired session from multiple product routes and Registered logout.

**Acceptance criteria:**

- [x] Given a 401 from any product endpoint, the shell performs one safe recovery transition.
- [x] Safe internal destination is restored after authentication; unsafe destinations are rejected.
- [x] Registered logout revokes the session, clears private state, and resolves the next request as Visitor.
- [x] Existing authorized 403 behavior is not misrepresented as authentication loss.

**Rollback / rollout:** Introduce centrally behind client configuration; preserve old handlers until
coverage proves parity, then remove duplicated inference in later contract work.

**Definition of Done:** Behavior implemented; unit/API/E2E tests green; typecheck/lint/build green;
accessibility checked; telemetry/docs updated; no stale-private-data regression.

**Implementation evidence (2026-08-23):** Centralized product-request 401 recovery in the shared
request seam, coalesced concurrent failures, sanitized the retained internal destination, and cleared
private offline/service-worker state without treating 403 as identity loss. Added an accessible
Registered User sign-out action backed by Better Auth session revocation and privacy-safe outcome
logging. Unit/component tests (46/46), API tests (13/13), isolated PostgreSQL auth integration (7/7),
Chromium auth/recovery E2E (3/3), lint, typecheck, and production build are green.

**Status:** done
