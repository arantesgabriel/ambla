# 13 — Sign out the current Guest device

**Blocked by:** 03 — Resolve identity through ActorContext; 05 — Persist the first Trip as Guest  
**Status:** done

**Goal:** Revoke only the GuestSession used by the current device and clear its local identity state.

**Why this ticket exists:** Guest has no logout flow today; PI-014 requires session control without
deleting identity, Trips, contributions, or other valid sessions.

**User-visible behavior:** “Sign out of this device” returns the browser to Visitor state while all
Guest data and sessions on other devices/contexts remain unchanged.

**Scope:** Idempotent current-session revoke command; expire cookie; clear private local snapshots;
shared-shell action and confirmation/feedback; ExperienceContext refresh; negative authorization.

**Out of scope:** Revoke-all, delete/discard Trip, recovery credential, Registered logout, cleanup.

**Dependencies:** Hard: 03 and 05. Parallel-safe with 06/07. Blocks 14 and 16.

**Architecture / seams:** ActorContext identifies the exact credential; GuestSession lifecycle owns
revocation; logout does not route through Trip mutation/history.

**Existing code likely affected:** Guest session domain/application/workspace; API http/cookie routes;
contracts; product shell/auth/cache helpers and tests.

**Domain invariants:** Session ≠ identity; revoking one session does not remove participants or data;
technical logout creates no TripRevision/ChangeRecord.

**Data/schema impact:** Existing revokedAt may suffice; verify index/atomic update. No destructive data
change.

**API / contract impact:** Current-Guest logout command, idempotent response, expired cookie, canonical
unauthenticated outcome.

**Frontend impact:** Device-scoped copy, accessible action/focus/status, mobile placement, central cache
clearing and safe Visitor navigation, reduced-motion compliance.

**Security considerations:** Revoke only presented valid session; CSRF/Origin; do not reveal other
sessions; clear offline/private state; no token logging.

**Concurrency / idempotency:** Multiple logout requests succeed stably; concurrent use of the revoked
token fails; unrelated valid sessions remain valid.

**Observability:** Logout/replay/failure metrics keyed by safe session outcome only; no cookie/token.

**Tests:** Unit session transition; PostgreSQL current-vs-other session; API cookie/CSRF/idempotency;
E2E logout, reload, stale cache, other-session preservation.

**Acceptance criteria:**

- [x] Current GuestSession is revoked and cookie/local private state cleared.
- [x] GuestIdentity, Trips, participants and another GuestSession remain unchanged.
- [x] Repeated logout is safe and creates no Trip history.
- [x] Subsequent current-browser request resolves as Visitor.

**Rollback / rollout:** Additive endpoint/UI behind feature flag; revocations already performed remain
valid on rollback.

**Definition of Done:** Behavior/tests/telemetry/docs complete; lint/typecheck/build, accessibility and
security checks green; no Registered logout regression.

**Implementation evidence (2026-08-24):** Added an idempotent GuestSession lifecycle command and the
feature-gated `POST /v1/identity/guest/sign-out` route. It revokes only the opaque credential
presented by the browser, expires that cookie, and emits only a privacy-safe revoked/replay outcome;
it never invokes Trip mutation/history. The shared product root exposes device-scoped Guest copy,
clears offline/private browser snapshots before the network attempt, clears remaining Guest-local
state after success, and navigates to Visitor. Application/API/web behavioral tests, PostgreSQL
current-vs-other session integration, Chromium logout/reload coverage, Registered logout regression,
OpenAPI, lint, typecheck and builds are green.

**Status:** done
