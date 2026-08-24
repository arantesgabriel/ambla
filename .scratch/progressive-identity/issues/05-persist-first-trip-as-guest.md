# 05 — Persist the first Trip as Guest

**Blocked by:** 03 — Resolve identity through ActorContext  
**Status:** done

**Goal:** Deliver the gated tracer bullet `Visitor → GuestIdentity → GuestSession → Owner participant
→ first Trip → reload` atomically.

**Why this ticket exists:** Visitors currently keep only a browser draft and Trip creation requires a
User. Progressive Identity needs real value before registration.

**User-visible behavior:** A Visitor can continue as Guest, persist one real Trip, land in the normal
Trip surface, and restore it after reload without creating an account.

**Scope:** Create the atomic Guest graph; mark Guest-created origin/recoverability; set secure cookie;
consume current draft/intent; expose the Trip through ExperienceContext and normal product surfaces;
feature-gate the entry.

**Out of scope:** Onboarding completion, second-Trip gate, invitations, IdentityUpgrade, recovery,
cleanup, AI quota.

**Dependencies:** Hard: 03. Soft: coordinate with 07 capability shape. Not enabled before 16.

**Architecture / seams:** ActorContext, ExperienceContext, ExperiencePolicy creation decision, existing
TripPolicy after creation, and a focused first-Trip application command rather than page orchestration.

**Existing code likely affected:** domain GuestIdentity/GuestSession/Trip/participant/draft models;
application Trip workspace/commands; Prisma schema/workspace; API Trip/http routes; contracts;
`apps/web/app/trips/new`, trip draft/auth helpers, Trip shell and tests.

**Domain invariants:** No AuthUser/User for Guest; exactly one owner; one recoverable Guest-created
Trip per GuestIdentity; failure leaves no partial graph; administrative/temporal state does not free slot.

**Data/schema impact:** Additive origin/recoverability/quota facts and indexes/constraints; nullable
expand for existing Trips; deterministic registered-origin backfill where safe.

**API / contract impact:** Add Guest first-Trip command with canonical Problem Details and secure
Guest cookie; existing registered Trip creation remains compatible.

**Frontend impact:** Continue-as-Guest affordance, pending/success/error states, exact Trip landing,
mobile-first accessible form, preserved current animations and reduced-motion fallback.

**Security considerations:** Server-generated high-entropy token, hash-at-rest, Secure/HttpOnly/
SameSite cookie, CSRF/Origin/rate-limit enforcement, no raw token or draft content in logs.

**Concurrency / idempotency:** Concurrent/retried persistence creates at most one qualifying Trip and
returns the stable result when the same idempotency intent is replayed.

**Observability:** Guest graph created/rolled back/replayed/quota-denied; no token, private draft, or
Trip content in logs.

**Tests:** Unit quota/creation invariants; PostgreSQL atomicity/race tests; API cookie/CSRF/errors;
E2E landing → Guest Trip → reload and failure rollback.

**Acceptance criteria:**

- [x] Given a Visitor draft, when continuing as Guest, then exactly one GuestIdentity, session,
  owner participant, and Trip commit together.
- [x] Reload resolves the same Guest and opens the same Trip.
- [x] No AuthUser/User is created.
- [x] Concurrent requests cannot create two Guest-created Trips.

**Rollback / rollout:** Additive migration and disabled entry flag. Rollback disables creation while
retaining already-created Guest data and read access.

**Definition of Done:** Behavior, tests, migration, contracts, observability, docs, lint, typecheck,
build, accessibility, and regression suite green.

**Implementation evidence (2026-08-23):** Added the feature-gated Visitor → Guest first-Trip command,
HMAC-derived retry-safe GuestSession credential, atomic GuestIdentity/Trip/Owner/GuestSession graph,
Guest creation-origin and claimability facts, and a partial unique slot constraint. The existing New
Trip surface now offers an accessible Guest continuation under the flag and returns to the normal
itinerary; ExperienceContext restores that destination. Empty-database migration reconstruction,
concurrent PostgreSQL replay, 78 Domain tests, 50 Application tests, 47 web tests, Chromium E2E
(4/4), architecture/OpenAPI checks, lint, typecheck, and production build are green.

**Status:** done
