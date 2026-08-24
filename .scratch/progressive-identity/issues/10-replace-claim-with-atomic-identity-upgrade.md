# 10 — Replace claim with atomic IdentityUpgrade

**Blocked by:** 01 — Materialize Registered User safely; 03 — Resolve identity through ActorContext  
**Status:** done

**Goal:** Build an identity-scoped, PostgreSQL-atomic, idempotent upgrade that preserves every
non-colliding TripParticipant across all eligible Trips.

**Why this ticket exists:** Current claim commits per Trip, ignores its path binding, can partially
fail, and lacks stable retry semantics. This named blocker requires the correct seam, not expansion
of the Trip-scoped loop.

**User-visible behavior:** Behind a gate, registering a Guest with non-colliding participation keeps
the same TripParticipant IDs, contributions and Trips, even with retries or concurrent callbacks.

**Scope:** IdentityUpgrade application port/service; one database transaction; locks/CAS; claim
ownership; all Guest participants; onboarding carry-forward port; revoke all sessions; stable result;
post-commit invalidation; compatibility claim adapter with Trip binding validation.

**Out of scope:** Collision merge/provenance details (11), auth/UI resume wiring (12), destructive
cleanup, Better Auth Anonymous.

**Dependencies:** Hard: 01 and 03. Parallel-safe with 05–09 if new seam avoids central command overlap.
Blocks 11 and 12. Feature remains disabled.

**Architecture / seams:** New IdentityUpgrade outside TripWorkspace command orchestration; persistence
adapter owns one transaction; Better Auth only supplies registered proof.

**Existing code likely affected:** GuestIdentity/participant/session domain behavior; application
`claimGuest` and workspace ports; Prisma workspace/repositories/schema; claim API/auth callback
adapter; contracts and collaboration tests.

**Domain invariants:** Entire GuestIdentity upgrades or none; claim belongs to one User; ordinary
participant IDs survive; no guest session remains authoritative; no partial Trip revisions.

**Data/schema impact:** Add upgrade/idempotency facts and transaction-friendly constraints/indexes;
nullable expand; retain legacy claim data; no destructive participant rewrite in this ticket.

**API / contract impact:** Identity-scoped stable result (`upgraded`/`already-upgraded`, affected Trip
and participant IDs). Legacy Trip route validates the target belongs to the Guest and delegates.

**Frontend impact:** None enabled; contract supports later callback wiring. Existing claim UI remains
on compatibility path until 12.

**Security considerations:** Require simultaneous valid User and Guest proof; bind credential to
identity; CSRF; outsider/cross-Trip/replay negatives; clear cookie only after committed success;
never log tokens.

**Concurrency / idempotency:** Concurrent callbacks converge to one committed claim and stable result;
failure at any affected Trip rolls back identity, participants, sessions, revisions, and provenance.

**Observability:** Attempt/success/replay/rollback/conflict and affected-count metrics; post-commit
events only; no token, prompt, private content, or account details in errors.

**Tests:** Unit orchestration contracts; real PostgreSQL multi-Trip atomicity, rollback and concurrent
claim; API binding/CSRF/replay; regression proving exact participant IDs and contributions.

**Acceptance criteria:**

- [x] Non-colliding Guest with multiple Trips upgrades in one transaction.
- [x] Any injected mid-operation failure leaves all pre-upgrade facts unchanged.
- [x] Retries/concurrent callbacks return one stable outcome.
- [x] Legacy route cannot ignore or mismatch its Trip path.
- [x] All GuestSessions are revoked only after successful commit.

**Rollback / rollout:** New path behind flag and compatibility adapter; retain old reads during expand,
but never enable conversion until 11. Rollback disables new invocation without undoing valid claims.

**Definition of Done:** Blocker foundation implemented; PostgreSQL concurrency/rollback evidence,
migration/contracts/telemetry/docs complete; lint/typecheck/build and regressions green.

**Status:** done

## Comments

- Implemented an application `IdentityUpgrade` seam outside `TripWorkspace` and a PostgreSQL
  adapter that upgrades one complete `GuestIdentity` in a serializable transaction.
- Added row locking, bounded retry for PostgreSQL serialization failures, stable replay records,
  simultaneous User/Guest proof validation, onboarding carry-forward, identity-wide session
  revocation, Trip revision/change history, and transaction-delivered invalidation signals.
- The legacy Trip claim route now proves the path Trip belongs to the Guest before delegating and
  preserves its legacy response while exposing the new upgrade outcome. The production flow remains
  behind `enableProgressiveIdentity`.
- Participant collisions fail atomically for ticket 11; no merge/provenance rule was implemented
  here.
- Evidence: application 72/72; database unit 7/7; database PostgreSQL integration 6/6 including
  migration N-1, with IdentityUpgrade multi-Trip/rollback/concurrency 3/3; targeted claim API 1/1;
  application/database/API lint, typecheck and build green; architecture boundary checks 5/5.
