# 08 — Accept invitations across Guest Trips

**Blocked by:** 05 — Persist the first Trip as Guest; 07 — Drive shared surfaces with capabilities  
**Status:** done

**Goal:** Reuse one browser-scoped GuestIdentity across invited Trips and enforce the one-distinct-
person quota on a Guest-created Trip.

**Why this ticket exists:** Current join creates a new GuestIdentity for another Trip and replaces the
cookie. Link rotation can otherwise bypass the stabilized Guest invitation boundary.

**User-visible behavior:** A Guest joins another shared Trip without losing prior Trips. A Guest owner
can invite one person; a second distinct person receives a clear registration/capacity outcome.

**Scope:** Extract/evolve InvitationAcceptance; reuse current GuestIdentity; support Visitor, Guest,
and User acceptance; durable distinct-acceptance accounting; link rotation/revocation/expiry;
duplicate nickname differentiation; UI/API/tests/metrics.

**Out of scope:** Identity-bound invitations, cross-device Guest matching, IdentityUpgrade collision,
resetting quota when participant leaves.

**Dependencies:** Hard: 05 and 07. Parallel-safe with 09 after shared intent contracts settle; hard
input to 11 and 16.

**Architecture / seams:** InvitationAcceptance owns link validation, actor reuse, participant
deduplication and quota; TripPolicy still controls sharing/participants; ExperiencePolicy supplies
Guest-created quota.

**Existing code likely affected:** share-link/participant/Guest models; application `joinTrip` and
workspace ports; Prisma schema/workspace; `/v1/join` and sharing routes; contracts; join/travelers UI
and tests.

**Domain invariants:** Link is capability, not identity; nickname never matches identities; one Guest
identity can span Trips; active existing participant is reused; rotation/removal does not reset quota.

**Data/schema impact:** Add accepted-invite/quota provenance independent of share-link ID; constraints
for one participant per User/Guest per Trip; migrate existing acceptances conservatively.

**API / contract impact:** Join returns stable existing/new outcome; quota denial uses canonical
Problem Details; link errors remain non-enumerating and tokens never echo.

**Frontend impact:** Join restores correct Trip; accessible duplicate-name differentiator and quota
message; forwarding semantics and revoke/expiry clarity; mobile/reduced-motion preserved.

**Security considerations:** Token hashing, CSRF/Origin/referrer/log protections, join rate limits,
cross-Trip authorization, no nickname recovery or identity takeover.

**Concurrency / idempotency:** Concurrent joins cannot exceed one distinct invitee; retries by the
same Actor return existing participant; link rotation cannot race-reset accounting.

**Observability:** Created/reused/quota-denied/expired/revoked/rotated/forwarded-like acceptance by
safe IDs; no raw token, nickname, or private Trip content.

**Tests:** Unit acceptance matrix; PostgreSQL concurrent quota/dedup; API Visitor/Guest/User and token
negatives; E2E multi-Trip preservation, forwarded/rotated/revoked/expired links, duplicate nickname.

**Acceptance criteria:**

- [x] Existing Guest joins another Trip and retains access to all prior Trips.
- [x] Guest-created Trip accepts exactly one distinct non-owner under concurrent requests.
- [x] Rotation, removal, departure, or retry does not bypass/overcount quota.
- [x] Equal nicknames never merge identities.
- [x] Registered acceptance creates no GuestIdentity.

**Rollback / rollout:** Add accounting and new acceptance behind gate; preserve current join adapter;
backfill reports ambiguous legacy identities rather than merging them.

**Definition of Done:** Full behavior/migration/tests/observability/docs complete; lint, typecheck,
build, security and accessibility checks green; prior collaboration flow retained.

**Implementation evidence (2026-08-24):** Added the `InvitationAcceptance` seam, browser-scoped
GuestIdentity reuse across invited Trips, durable acceptance provenance, and a PostgreSQL partial
unique constraint that enforces one distinct accepted companion for Guest-created Trips under
concurrency. Visitor, Guest, and Registered acceptance return explicit created/reused outcomes;
rotation and retries cannot reset quota; duplicate nicknames remain separate identities and receive
non-authoritative display labels. API/application/web behavioral tests, 19 PostgreSQL integration
tests, direct lint and typecheck are green. The feature remains behind Progressive Identity gating.

**Status:** done
