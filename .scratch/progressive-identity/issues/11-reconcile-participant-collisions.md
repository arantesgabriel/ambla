# 11 — Reconcile participant collisions with provenance

**Blocked by:** 08 — Accept invitations across Guest Trips; 10 — Replace claim with atomic IdentityUpgrade  
**Status:** done

**Goal:** Complete IdentityUpgrade for Trips where GuestIdentity and User already have participants,
preserving one canonical participant and immutable origin/merge provenance.

**Why this ticket exists:** Database uniqueness currently turns this scenario into failure. PI-011 and
PI-012 define deterministic behavior needed to fully resolve the claim blocker.

**User-visible behavior:** Registration succeeds without losing ownership, access, priorities,
suggestions, Inbox work, profiles, authorship, or history when the traveler already participates.

**Scope:** Owner-wins/oldest-wins algorithm; deterministic tie break; highest legitimate access;
restrictive inactive-state semantics; reassociate all contribution relations; compatible profile
merge; immutable upgrade/absorbed-participant provenance; atomic integration into IdentityUpgrade.

**Out of scope:** Inventing conflict UI, silently choosing when both records are Owner, deleting audit
history, changing TripPolicy levels.

**Dependencies:** Hard: 08 and 10. Not parallel-safe with changes inside IdentityUpgrade. Blocks 12.

**Architecture / seams:** Collision policy is pure/testable; IdentityUpgrade owns orchestration;
persistence performs atomic relation moves; provenance grants no authority.

**Existing code likely affected:** participant/profile/priority/contribution domain/application models;
Trip workspace/persistence relations; Prisma schema/migrations; IdentityUpgrade tests; Trip history and
invalidation paths.

**Domain invariants:** Owner wins; otherwise oldest wins; no third participant; no manufactured Owner;
no silent reactivation; operational survivor points only to User; absorbed identity remains auditable.

**Data/schema impact:** Immutable upgrade and participant-merge records; constraints/indexes; relation
updates for every participant-owned fact; migration audit for existing duplicates/claimed states.

**API / contract impact:** Stable collision outcome included only as necessary safe metadata; both-
Owner/invariant conflict rolls back with canonical conflict error and no private identity disclosure.

**Frontend impact:** No merge-choice UI; after success the same Trip surface shows preserved data and
one operational traveler. Duplicate display-name differentiation remains intact pre-upgrade.

**Security considerations:** Merging cannot bypass removal or increase access beyond legitimate grants;
provenance is server-only/audit-authorized; no participant IDs alone authorize.

**Concurrency / idempotency:** Row locks/CAS protect both participants and dependent relations;
repeated merge resolves to stored survivor/result; failure rolls back every reassociation.

**Observability:** Collision type, survivor rule, reassociated entity counts, rollback/invariant alerts;
no raw identity credentials, profile contents, or private contributions.

**Tests:** Unit decision table including both-Owner and inactive combinations; PostgreSQL tests for all
relation classes, concurrency and rollback; API safe conflict; E2E visible preservation.

**Acceptance criteria:**

- [x] Owner survives; without Owner the oldest participant survives deterministically.
- [x] Highest legitimately granted access survives without creating Owner authority.
- [x] Removed/left state is not silently reactivated.
- [x] Every specified contribution/profile relation remains associated and visible.
- [x] Provenance maps absorbed to survivor and grants no access.
- [x] Both-Owner invariant conflict rolls back everything.

**Rollback / rollout:** Expand provenance and merge adapters first; run collision audit/report before
enablement. Valid committed merges are not automatically reversed; rollback disables future upgrades.

**Definition of Done:** Current claim blocker fully resolved; migrations and exhaustive PostgreSQL/
API/E2E tests green; lint/typecheck/build, telemetry, docs and security review complete.

**Status:** done

## Implementation evidence (2026-08-24)

- Added a pure collision policy covering Owner, both-Owner failure, oldest/ID tie-break, active-only
  access grants and restrictive-state precedence.
- Integrated reconciliation into the serializable `IdentityUpgrade` transaction. Participant-owned
  priorities, compatible profiles, authorship, Inbox work, Ambla proposals, invitation evidence,
  idempotency facts and participant arrays converge on one User-backed operational participant.
- Conflicting non-null singular profile facts fail atomically instead of being overwritten. Duplicate
  item priorities preserve the strongest expressed priority.
- A collision that combines the sole Owner with a restrictive inactive duplicate fails atomically,
  avoiding both silent reactivation and a Trip with no active Owner.
- Added immutable participant-merge provenance and removed the absorbed participant only after every
  dependent fact and GuestSession proof has been reassociated. Replays and concurrent callbacks
  converge on one stored result and one provenance mapping.
- Evidence: collision policy 4/4; application 76/76; database unit 7/7; PostgreSQL IdentityUpgrade
  9/9 including relation preservation, both-Owner/profile-conflict rollback, injected rollback,
  immutable provenance and concurrent replay; Trips API PostgreSQL 20/20; workspace typecheck,
  application/database/API lint, targeted builds and architecture checks green.
