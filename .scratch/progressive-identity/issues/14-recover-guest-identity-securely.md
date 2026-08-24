# 14 — Recover GuestIdentity securely

**Blocked by:** 05 — Persist the first Trip as Guest; 13 — Sign out the current Guest device  
**Status:** ready-for-agent

**Goal:** Recover a browser-scoped GuestIdentity during its allowed window using a previously issued
secure RecoveryCredential or a safely reconcilable valid invitation path.

**Why this ticket exists:** Session expiry is not immediate data deletion, but nickname, Trip ID, or
asserted personal data cannot prove control. PI-013 requires a concrete secure path.

**User-visible behavior:** An eligible Guest can restore access without account registration using a
valid recovery credential; invalid attempts disclose nothing. Registration remains the durable path.

**Scope:** Issue, deliver, hash, consume, rotate/revoke and expire RecoveryCredential; recovery UI/API;
bind to GuestIdentity/browser/purpose; restore a new GuestSession; invitation re-entry dedup where
proof permits; generic failures.

**Out of scope:** Cross-device anonymous account/sync, recovery by nickname/email-after-fact, support
override, identity-bound invitation.

**Dependencies:** Hard: 05 and 13. Parallel-safe with 11/12 after shared session APIs settle. Blocks 15/16.

**Architecture / seams:** Recovery credential service is distinct from GuestSession and TripShareLink;
ActorContext consumes the restored session; InvitationAcceptance owns invitation semantics.

**Existing code likely affected:** new domain recovery model; application session/invitation ports;
Prisma schema/repositories; API security/cookie/contracts; web recovery/auth shell; worker expiry support.

**Domain invariants:** Credential proves one GuestIdentity only; it grants no Trip access without active
participant; nickname/resource IDs never authenticate; single-use or rotate-on-use; finite recovery window.

**Data/schema impact:** Hash, identity, purpose, issued/expires/used/revoked timestamps and indexes;
uniqueness for consumption; additive migration; no raw credential persistence.

**API / contract impact:** Issue/recover/revoke endpoints with generic RFC 9457 errors, secure cookie
rotation, strong rate limits and no target enumeration.

**Frontend impact:** Accessible recovery prompt/result, clear limits and registration option, safe
navigation, mobile/reduced-motion behavior; never display secret after issuance except required handoff.

**Security considerations:** High entropy, hash-at-rest, CSRF/Origin, fixation/replay/theft resistance,
rate limit, purpose binding, referrer/log redaction, generic responses.

**Concurrency / idempotency:** One credential cannot be consumed twice; concurrent consume yields one
session/result; revoke/expire races fail closed; retry after success uses stable safe continuation.

**Observability:** Issued/consumed/replayed/expired/revoked/denied metrics and abuse alerts; no token,
nickname, Trip content or guessed identifier.

**Tests:** Unit lifecycle; PostgreSQL concurrent single-use and expiry; API enumeration/CSRF/rate-limit/
cookie negatives; E2E recover/reload/failure/registration alternative/invitation dedup.

**Acceptance criteria:**

- [ ] Valid unused credential within recovery window restores the same GuestIdentity via new session.
- [ ] Nickname, Trip ID and declared data alone never recover identity.
- [ ] Concurrent/replayed/expired/revoked credentials fail safely without enumeration.
- [ ] Restored Actor still needs active TripParticipant for each Trip.

**Rollback / rollout:** Feature-gated additive table; disable issuance/consumption safely while existing
Guest data remains; document treatment of outstanding credentials.

**Definition of Done:** Lifecycle/security behavior and migrations verified; unit/integration/API/E2E,
lint/typecheck/build/accessibility green; telemetry/runbook/docs complete.

**Status:** ready-for-agent
