# 03 — Resolve identity through ActorContext

**Blocked by:** 01 — Materialize Registered User safely  
**Status:** done

**Goal:** Provide one coherent Visitor, GuestActor, or UserActor resolution and expose it through
ExperienceContext without changing Trip authorization.

**Why this ticket exists:** Identity is currently split across `/v1/me`, `requireActor`, cookies, and
page-local checks. Progressive journeys require one application-owned projection.

**User-visible behavior:** Product shells can recognize Visitor, Guest, and Registered User
consistently on initial load and reload without treating a Guest as an unauthenticated error.

**Scope:** Introduce ActorContext; define discriminated ExperienceContext contract/query; support
Visitor-safe resolution and dual credentials for future upgrade; adapt current API resolution;
provide a minimal shell consumer behind a gate.

**Out of scope:** Full capability matrix, onboarding, first Guest Trip, uniform redirect UX,
IdentityUpgrade.

**Dependencies:** Hard dependency: 01. Parallel-safe with 02. Soft coordination with 10 on the dual-
credential interface.

**Architecture / seams:** ActorContext hides Better Auth, User materialization, cookie parsing, and
GuestSession validation. ExperienceContext is a projection, not persisted screen state. TripPolicy is
unchanged.

**Existing code likely affected:** `apps/api/src/http.ts`, `auth.ts`, `app.ts`, `realtime.ts`;
application actor/identity modules and Guest session commands; contracts client/generated API;
`apps/web/app/layout.tsx`, public/product layouts, auth client/tests.

**Domain invariants:** Visitor is not Actor; AuthUser/User/GuestIdentity remain distinct; registered
session wins ordinary resolution while both proofs remain available only to explicit upgrade;
CapabilitySnapshot does not authorize.

**Data/schema impact:** No required domain mutation. Any activity refresh remains technical and must
not create Trip revisions or ChangeRecords.

**API / contract impact:** Add ExperienceContext query for all three states. Keep `/v1/me` as a
compatibility adapter. No raw provider/session/token values in response.

**Frontend impact:** Add a typed context provider/loading state usable by shared shells; preserve
mobile-first behavior, keyboard access, existing transitions, and reduced-motion preferences.

**Security considerations:** Invalid/revoked/expired GuestSession resolves no GuestActor; every later
Trip command still checks active participation; dual credentials are not exposed to the browser model.

**Concurrency / idempotency:** Context reads are side-effect-free except bounded technical session
refresh. Repeated reads return coherent state and never mutate Trip history.

**Observability:** Resolution counts/outcomes by coarse kind; invalid credential metrics without raw
cookies, User PII, or Trip data.

**Tests:** Unit ActorContext table; API states for Visitor/Guest/User/expired/dual proof; integration
test that refresh does not create ChangeRecord; web provider/reload tests.

**Acceptance criteria:**

- [x] Visitor, Guest, and User receive distinct typed ExperienceContext responses.
- [x] Guest is not represented as `/v1/me` failure in the new shell seam.
- [x] Expired/revoked GuestSession grants no Actor or Trip access.
- [x] Context resolution creates no product change history.

**Rollback / rollout:** Additive endpoint and shell gate; retain old callers until migrated. Turning
off the consumer restores prior navigation without changing identity data.

**Definition of Done:** End-to-end projection implemented; tests/typecheck/lint/build green; contracts
generated/verified; telemetry and docs updated; no TripPolicy or identity regression.

**Implementation evidence (2026-08-23):** Added application-owned `ActorContext`, the additive
`/v1/experience` contract and endpoint, a feature-gated web consumer, privacy-safe resolution
telemetry, and bounded GuestSession activity refresh that bypasses Trip history. Verified application,
domain, API, web, and isolated PostgreSQL behavior; monorepo typecheck, lint, architecture, OpenAPI,
and production build are green. `/v1/me` remains available as the compatibility path.

**Status:** done
