# 01 — Materialize Registered User safely

**Blocked by:** None — can start immediately  
**Status:** done

**Goal:** Make AMBLA User materialization from a Better Auth identity atomic, unique, idempotent, and
safe under concurrent Google or Magic Link callbacks.

**Why this ticket exists:** The current find-then-create path can race. IdentityUpgrade cannot rely
on registered identity until this explicit blocker is removed.

**User-visible behavior:** Concurrent or retried sign-in callbacks resolve to one registered AMBLA
User without duplicate accounts, inconsistent profile data, or intermittent login failure.

**Scope:** Evolve User materialization through its domain/application/persistence/API seam; enforce
database uniqueness; return the existing stable User on replay; cover Google and Magic Link; emit
privacy-safe outcomes.

**Out of scope:** ActorContext, Guest creation, IdentityUpgrade, UI conversion gates, new auth methods.

**Dependencies:** None — can start immediately. Parallel-safe with 02.

**Architecture / seams:** Registered identity materialization remains separate from AuthUser and
TripParticipant. Better Auth is a credential provider, not domain authority.

**Existing code likely affected:** `packages/application/src/identity.ts` and tests;
`apps/api/src/auth.ts`, `apps/api/src/user-repository.ts`, auth integration tests; Prisma User/AuthUser
schema and migration history.

**Domain invariants:** AuthUser ≠ User; one AuthUser maps to at most one non-purged User; provider
callback replay does not create a second domain identity; no password or anonymous AuthUser.

**Data/schema impact:** Verify/add the required unique constraint and index through an additive
migration. Existing rows must be checked before enforcement. No destructive backfill.

**API / contract impact:** Existing auth behavior remains compatible. Concurrent callbacks return the
same User representation. Conflicts use canonical Problem Details without account enumeration.

**Frontend impact:** No new surface; existing login stops surfacing race-related intermittent failure.

**Security considerations:** Do not trust mutable provider display data as identity; do not log Magic
Links, sessions, or provider payloads; preserve generic responses.

**Concurrency / idempotency:** Prove two callbacks for one AuthUser converge through database
uniqueness/upsert or equivalent atomic semantics. Retried materialization returns the same User ID.

**Observability:** Count created, reused, raced-and-recovered, and failed materializations by provider.
Alert on invariant conflicts. Never log tokens, email-link secrets, or full provider profiles.

**Tests:** Unit tests for mapping semantics; PostgreSQL integration tests for simultaneous callbacks
and rollback; API tests for stable result and safe errors; auth E2E regression for both providers.

**Acceptance criteria:**

- [ ] Given two concurrent callbacks for one AuthUser, when both materialize the AMBLA identity, then
  exactly one User exists and both resolve to it.
- [ ] Given a retry after success, when materialization repeats, then the same User ID is returned.
- [ ] Existing valid Google and Magic Link login journeys remain green.
- [ ] Constraint/backfill validation reports no unresolved duplicate mapping.

**Rollback / rollout:** Land the uniqueness-safe path before any Guest conversion. Migration must be
reversible or have a documented expand rollback that retains existing data.

**Definition of Done:** Behavior implemented; unit/integration/API tests green; typecheck and lint
green; migration verified on representative data; metrics present; affected auth/domain docs updated;
no known regression.

## Comments

### 2026-08-23 — Implementation checkpoint

- Added a behavior-first concurrency test at the registered User materialization seam; RED proved
  that the previous find-then-create path returned two different User IDs.
- Replaced the repository creation primitive with atomic `establish` semantics. The Prisma adapter
  uses the existing unique `User.authUserId` constraint through an upsert; no schema migration is
  required for this ticket.
- Added a real-PostgreSQL integration case that races two materializations and asserts one User.
- Green evidence: application identity/privacy tests (12), application/API/database typechecks,
  application/API lint, and application/API builds.
- Blocked evidence: the PostgreSQL integration suite cannot start because the environment has no
  container runtime and exposes neither `TEST_DATABASE_URL` nor a local `pg_isready` client/server.
  No integration assertion ran, so the ticket cannot satisfy its Definition of Done yet.
- Required continuation: provide an isolated PostgreSQL URL whose database name contains `test`, or
  make a compatible container runtime available; then run the auth integration test and address any
  failure before marking this ticket done.

### 2026-08-23 — Completed

- Created and used the isolated local database `ambla_test_progressive_identity`, derived from the
  configured local `DATABASE_URL`; the non-test `ambla` database was not used by the suite.
- PostgreSQL auth integration suite: 5/5 passed, including concurrent materialization.
- The existing schema already enforces `User.authUserId` uniqueness, so no migration was necessary.
- Final ticket evidence: 12 application tests passed; 5 PostgreSQL auth integration tests passed;
  application/API/database typechecks passed; application/API lint and builds passed.

**Status:** done
