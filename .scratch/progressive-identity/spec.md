# AMBLA Progressive Identity — Executable Feature Specification

**Status:** ready-for-agent  
**Initiative:** Progressive Identity  
**Canonical initiative sources:** `docs/discovery/progressive-identity-discovery.md` and
`docs/discovery/progressive-identity-decisions.md` (PI-001 through PI-014)  
**Canonical precedence:** repository canonical product, domain, architecture, integration, design,
and NFR documents remain superior if a concrete contradiction is found.

This specification defines observable behavior and invariants. It is not a commit plan, ticket
breakdown, or authorization to weaken existing AMBLA domain, privacy, or product rules.

## 1. Problem Statement

AMBLA promises useful, collaborative travel planning before account registration, but its current
experience does not implement progressive identity end to end. A Visitor can preview value but
cannot persist a real Trip without registering; a Guest can currently originate only from an
invitation; identity and navigation state are inferred inconsistently; joining multiple Trips can
replace the prior Guest credential; onboarding has no durable semantics; and Guest claim can fail
partially or collide with an existing User participant.

Travelers need to move from Visitor to Guest to Registered User without losing their Trip, work,
collaboration context, attribution, destination, or intended action. Registration must upgrade the
current experience rather than restart it.

## 2. Goals

1. Let a Visitor obtain meaningful value and persist one real Trip as a Guest before registration.
2. Let one browser-scoped GuestIdentity collaborate in multiple invitation-based Trips.
3. Present the same product surfaces to Guest and Registered User, adapting actions through
   server-declared capabilities rather than separate products.
4. Make identity resolution, onboarding, entry intent, and capability projection coherent across
   web and API boundaries.
5. Upgrade a GuestIdentity to a User atomically and idempotently while preserving participant
   history, contributions, and exact navigation intent.
6. Define finite Guest credential, identity, Trip recovery, retention, and cleanup lifecycles.
7. Preserve AMBLA's passwordless, private-first, useful-without-AI, and server-authorized model.
8. Make security-sensitive failures explicit, recoverable where safe, and resistant to replay,
   cross-Trip access, enumeration, and bearer-token leakage.

## 3. Non-goals

- Replacing AMBLA GuestSession with Better Auth Anonymous.
- Treating a GuestIdentity as a User or an AuthUser with an anonymous flag.
- Password authentication, SMS OTP, mandatory MFA, security questions, or enterprise SSO.
- Cross-device Guest synchronization or recovery based on nickname or asserted personal data.
- Identity-bound invitations in V1.
- Background location, LocationHistory, visible AI credits, or an AI persona.
- A separate Guest product shell or Guest-only Trip surfaces.
- Using onboarding completion, UI visibility, capability snapshots, share links, nicknames, or
  resource IDs as substitutes for backend authorization.
- Deleting historical contributions that are required for the integrity of another person's Trip.
- Ticket decomposition or implementation sequencing.

## 4. Canonical Terminology

| Term | Meaning |
|---|---|
| Visitor | Browser request with no valid AMBLA registered or Guest credential. A Visitor is not an Actor. |
| AuthUser | Technical registered identity managed by Better Auth. |
| User | Global registered AMBLA identity associated with an AuthUser. |
| GuestIdentity | Pseudonymous AMBLA identity without a registered account, scoped to a browser profile and able to participate in multiple Trips. |
| Actor | Effective command subject: `GuestActor` or `UserActor`. |
| GuestSession | Opaque bearer credential authenticating a GuestIdentity in a browser/device context. It is not the person or participant. |
| AuthSession | DB-backed Better Auth credential authenticating an AuthUser. |
| TripParticipant | A person represented inside one Trip, with access, ownership, attribution, preferences, and contributions. |
| TripShareLink | Revocable, expiring bearer capability permitting entry; never proof of identity. |
| EntryIntent | Durable continuation reason such as `plan-trip`, `accept-invite`, or `return-to-product`, including the intended destination/action. |
| OnboardingProgress | Highest onboarding version completed by an identity and its completion time. |
| ExperienceCapability | Product-scope action currently available to the Actor. |
| TripPermission | Trip-scope authorization derived from the current TripParticipant through TripPolicy. |
| IdentityUpgrade | Atomic association of a GuestIdentity with a registered User, including participant reconciliation and session revocation. |
| RecoveryCredential | High-entropy, finite-lived, revocable credential issued before GuestSession loss to recover a GuestIdentity during its recovery window. |
| Recoverable/claimable Guest-created Trip | A Guest-created Trip whose identity/data can still be recovered or upgraded; administrative state and temporal phase do not determine this property. |

`ACTIVE` remains a derived temporal Trip phase and must not mean “counts against the Guest quota.”
Nickname is display data and must never be used for lookup, deduplication, authentication, or
recovery.

## 5. Domain Invariants

1. `User ≠ AuthUser ≠ GuestIdentity ≠ TripParticipant ≠ GuestSession`.
2. A Visitor is not an Actor and cannot execute an authenticated Trip command.
3. Better Auth authenticates registered accounts only; AMBLA GuestSession authenticates Guests.
4. A TripParticipant references an effective User or GuestIdentity, never a share link or nickname.
5. TripShareLink grants an opportunity to join, not continuing authority after joining.
6. Guest power derives only from an active TripParticipant and server-side TripPolicy.
7. ExperiencePolicy may narrow product availability but never grant Trip authority.
8. CapabilitySnapshot is advisory UI input; every command re-evaluates authoritative policies.
9. One GuestIdentity may own at most one recoverable/claimable Guest-created Trip and may join
   multiple invitation-based Trips.
10. Registration removes the Guest creation limit; it does not replace or reset the current Trip.
11. IdentityUpgrade never loses ownership, priorities, suggestions, preferences, Inbox additions,
    authorship, or required history.
12. The ordinary upgrade preserves the existing TripParticipant ID. A collision reconciles the two
    pre-existing participants through the algorithm in section 20 and never creates a third.
13. GuestSession expiry does not itself delete GuestIdentity, Trip, participant, or contributions.
14. Administrative states (`OPEN`, `ARCHIVED`, `CANCELLED`) and temporal phases (`PLANNING`,
    `UPCOMING`, `ACTIVE`, `PAST`) do not release the Guest-created Trip slot.
15. AI remains optional. Manual Trip creation and planning remain functional for Guests and Users.

## 6. Visitor → Guest Journey

1. A Visitor may enter through `plan-trip` and use the existing value-first experience without an
   account wall.
2. The Visitor may choose manual planning, Ambla-assisted planning, or start from existing material.
3. The product shows useful understanding or editable Trip value before requiring registration.
4. When persistence becomes necessary, the Visitor may continue as Guest.
5. AMBLA atomically creates one GuestIdentity, its Guest-created Trip, Owner TripParticipant, and
   GuestSession.
6. The browser lands on the exact Trip surface implied by EntryIntent with the draft/value intact.
7. Reloading the product with the valid GuestSession restores the same GuestIdentity and Trip.
8. The Guest uses the normal Trip surfaces, subject to ExperienceCapabilities and TripPolicy.

Creation must not create an AuthUser or User. Failure must not leave a partially created identity,
participant, session, or Trip.

## 7. Guest → Registered Journey

1. Registration is offered at a contextual value boundary, including creation of an additional
   Trip or access to a registered-only recovery/synchronization capability.
2. Before redirecting to Google OAuth or Email Magic Link, AMBLA durably preserves EntryIntent,
   destination, draft, and requested action without storing secrets in browser-readable state.
3. After registered authentication, the system resolves both the User and active Guest credential
   and invokes IdentityUpgrade.
4. IdentityUpgrade covers the entire GuestIdentity and all eligible Trips as one atomic business
   operation.
5. After success, Guest credentials are revoked, the Guest cookie is expired, onboarding progress
   is carried forward, capabilities are recomputed, and the exact interrupted action resumes.
6. Repeated callbacks, multiple tabs, and retries return a stable success result.
7. Registration must never return the traveler to a generic Home page when a valid EntryIntent has
   a more specific safe destination.

## 8. Invite → Guest Journey

1. A Visitor opens a valid link or enters a valid share code.
2. AMBLA validates capability existence, state, expiry, Trip, access level, rate limits, and origin
   controls before creating participation.
3. A Visitor supplies a nickname without email, password, or phone.
4. AMBLA creates a new GuestIdentity, TripParticipant, and GuestSession atomically and lands on the
   shared Trip.
5. A current GuestActor joining another Trip reuses the same GuestIdentity and active credential
   context; it must not replace access to prior Trips.
6. A current Actor already active in the target Trip returns the existing participant rather than
   creating a duplicate.
7. Equal nicknames never cause identity matching. The UI must distinguish duplicate display names
   enough to avoid misleading identity claims.
8. A Registered User may accept the same link as a UserActor without creating GuestIdentity.

## 9. ExperienceContext Contract

The product shell consumes one authoritative projection with at least:

```text
ExperienceContext
  actor: Visitor | GuestActor | UserActor
  registration: VISITOR | GUEST | REGISTERED
  onboarding:
    currentVersion
    completedVersion?
    required
    requiredSteps
  entryIntent?
  capabilities: ExperienceCapability[]
  destination
  relevant Trip permissions when a Trip is in context
```

The contract must be discriminated so consumers do not infer identity from nullable `User` fields
or a `/v1/me` 401. It contains no raw tokens, provider session objects, or mutable authorization
claims. It is a projection, not a persisted screen-state enum.

## 10. ActorContext Semantics

ActorContext is the application boundary that hides Better Auth resolution, Guest cookie parsing,
AuthUser-to-User materialization, and GuestSession validation.

- A valid registered session resolves a UserActor.
- Without a registered session, a valid GuestSession resolves a GuestActor.
- With neither, the request resolves as Visitor where allowed or fails authentication where an
  Actor is required.
- During upgrade, both credentials may coexist and must be available to the explicit upgrade flow.
- A malformed, revoked, expired, or participant-detached GuestSession does not resolve an Actor.
- Resolution must not touch product revision/history merely to refresh technical activity.
- All callers receive the same identity semantics; page-local Guest/User inference is prohibited.

## 11. OnboardingPolicy

OnboardingPolicy is contextual and versioned. It resolves required steps from Actor,
OnboardingProgress, EntryIntent, and current onboarding version.

Onboarding completes when the identity:

1. acknowledges how the relevant experience works;
2. supplies the minimum information required for the current intent, including nickname when
   applicable; and
3. completes a first meaningful action or explicitly chooses to continue.

Step-level visual state may remain local. Completed version and timestamp are durable identity
facts. A new intent or version presents only the relevant delta. Upgrade carries the greatest valid
Guest progress to the User. Onboarding never requests location, teaches the entire product before
value, or becomes an authorization source.

## 12. EntryIntent

Supported initial intents are at least:

- `plan-trip`;
- `accept-invite`;
- `return-to-product`.

EntryIntent includes a validated internal destination and, when required, a reference to resumable
draft/action state. It must survive authentication redirects, Magic Link completion, reloads, and
safe retries. It must be integrity-protected, finite-lived, scoped to the initiating browser where
appropriate, and rejected if it attempts an open redirect or cross-Trip escalation.

## 13. ExperienceCapabilities

ExperiencePolicy derives product-scope capabilities from identity kind, Guest quota state,
recoverability, configured AI allowance, and operational gates. It composes with, but never
replaces, TripPolicy.

The backend returns capabilities with reason/gate metadata sufficient for the UI to render an
available action, explain a conversion requirement, or omit an irrelevant action. Denial remains
authoritative even when the client has a stale positive snapshot.

## 14. Capability Matrix

| Capability | Visitor | Guest | Registered User |
|---|---:|---:|---:|
| Preview value / create local intent | yes | yes | yes |
| Persist first Guest-created Trip | yes, by becoming Guest | yes, if no occupied slot | n/a |
| Create a Trip | conversion to Guest | one recoverable/claimable Trip | yes |
| Create additional Trip | no | registration gate | yes |
| Join by valid link | yes, as new Guest | yes, reuse GuestIdentity | yes |
| Read/edit/participate in Trip | after joining | per TripPolicy | per TripPolicy |
| Invite from Guest-created Trip | no | one distinct accepted invite | per owner policy |
| Manage sharing/participants | no | owner policy, constrained by one-person quota | per owner policy |
| Manual planning | preview only until persisted | yes | yes |
| Ambla for first proposal/revision | limited preview | small invisible quota | operational fair-use policy |
| Cross-device/account recovery | no | no | yes |
| Durable history/synchronization | no | registration gate | yes |
| Guest logout | n/a | current device session | n/a |

Trip actions additionally require the current participant's `VIEW`, `PARTICIPATE`, `EDIT`, or Owner
authority as already defined by TripPolicy.

## 15. Guest-created Trip Rules

- A GuestIdentity may own at most one recoverable/claimable Guest-created Trip.
- Invitation-based participation never consumes the creation slot.
- The slot remains occupied through archive, cancellation, temporal completion, credential expiry,
  and the recovery/soft-expiry windows.
- The slot is released only after explicit discard completes its recovery semantics or lifecycle
  cleanup makes the Trip irrecoverable.
- Upgrade removes the quota because the Actor becomes registered.
- Quota evaluation is authoritative and race-safe; concurrent create requests cannot create two
  qualifying Trips.
- A failed creation leaves the slot available and no orphan graph.

## 16. Guest Invitation Quota

A Guest owner may invite at most one other distinct person to its Guest-created Trip.

- The quota counts a distinct accepted non-owner participant, not link creation, copy actions, or
  link rotation.
- Revoking or rotating a link does not reset consumed quota.
- Reopening the link as the same existing participant does not consume another unit.
- Removal or departure of the invited participant does not silently reset the quota; the Guest
  cannot cycle participants to build a larger group before registration.
- A second distinct acceptance is denied with a conversion-aware capacity error and no participant
  or GuestIdentity creation.
- Invitation-based Trips owned by someone else follow their owner's applicable policy; the Guest's
  own one-person quota is scoped to the Guest-created Trip.

## 17. Guest AI Quota Semantics

- Guest receives a small internal allowance for generating or revising the first Trip proposal.
- Manual planning remains fully available when the allowance is unavailable, exhausted, degraded,
  or denied.
- The exact allowance is configurable and may be reduced by abuse/cost controls without exposing
  visible credits.
- UI describes the available next action and, when appropriate, the registration benefit; it does
  not show token counts, credits, gamified meters, or false urgency.
- Provider limits never become authorization and never permit Ambla to write directly to Trip
  truth. Important changes still require validation, preview, traveler decision, Apply, and audit.

## 18. Additional-Trip Conversion Gate

When a Guest attempts to create another Trip:

1. the system accepts and preserves the entered draft/intent before presenting registration;
2. the gate explains that registration enables additional Trips and recovery;
3. Google OAuth and Email Magic Link remain available, with no password path;
4. cancellation returns safely to the existing experience without losing the existing Trip;
5. successful registration upgrades identity and resumes the exact create action with the preserved
   draft;
6. replay cannot create duplicate Trips.

The gate must not appear for invitation acceptance or participation in additional invited Trips.

## 19. IdentityUpgrade

IdentityUpgrade is identity-scoped, atomic, and idempotent. Given a valid active Guest credential
and registered User, one transaction must:

1. lock or compare-and-set the GuestIdentity and all affected participant rows;
2. prove the Guest credential belongs to that identity;
3. reject claim by a different User after a prior successful claim;
4. locate every eligible TripParticipant for the GuestIdentity;
5. preserve ordinary participants or execute collision reconciliation;
6. associate the claimed identity and surviving participants with the User;
7. carry applicable onboarding progress and identity preferences;
8. revoke every GuestSession for the identity;
9. record upgrade provenance and Trip changes only where domain truth changed;
10. commit all affected Trips or none;
11. emit post-commit invalidation/telemetry only after success;
12. return a stable result for the original and repeated request.

The operation must not be implemented as independent per-Trip commits or as a Better Auth provider
hook that owns domain truth.

## 20. Participant Collision Algorithm

For each Trip where both GuestIdentity and User already have participants:

1. If exactly one is Owner, that participant survives.
2. If both appear as Owner, fail safely as an invariant violation; do not guess or silently remove
   ownership.
3. If neither is Owner, the participant with the earliest `joinedAt` survives; stable ID is the
   deterministic tie-breaker if timestamps are equal.
4. The survivor receives the highest access level that was legitimately granted to either active
   participant; collision must not manufacture Owner authority.
5. Active state is not restored from a left/removed participant without a currently valid basis.
   A removal or other restrictive administrative decision takes conservative precedence where
   merging would otherwise bypass it.
6. Priorities, suggestions, Inbox contributions, authorship, and compatible participant profile
   facts are reassociated with the survivor.
7. Conflicting singular profile facts must retain source/provenance and follow existing explicit
   domain conflict semantics; they must not be silently overwritten.
8. The absorbed participant is retired from operational identity and mapped to the survivor in
   immutable provenance.
9. No third participant is created.

This is the explicit exceptional reconciliation of the canonical “preserve TripParticipant” rule.

## 21. Upgrade Provenance

After successful upgrade, the operational participant references only the User. The former
GuestIdentity is not retained as a second active authorization identity on that participant.

An immutable provenance record captures at least the upgrade identity, User, timestamp, surviving
participant IDs, absorbed participant mappings, affected Trip IDs, and idempotency identity. It
must contain no raw credential or private authentication payload. Provenance supports audit and
reconciliation; it grants no authority and is not exposed as social/profile data.

## 22. GuestSession Lifecycle

- Created server-side with a cryptographically secure, high-entropy opaque token.
- Raw token is delivered only through an appropriately scoped Secure/HttpOnly/SameSite cookie;
  persistence stores only a cryptographic hash.
- Idle lifetime is 30 days and absolute lifetime is 90 days.
- Valid activity may renew idle activity through a bounded refresh window, not a write on every
  request.
- Technical renewal produces technical telemetry, not TripRevision or ChangeRecord.
- Session becomes unusable immediately on expiry, revocation, participant inactivation, logout, or
  successful upgrade.
- Upgrade and logout expire the relevant browser cookie in the response.
- A session may authenticate its GuestIdentity across that identity's Trips, but Trip access still
  requires an active participant in the target Trip.
- Raw tokens never appear in logs, analytics, URLs, error bodies, or ChangeRecords.

## 23. GuestIdentity Lifecycle

GuestIdentity is created on first Guest Trip persistence or first invitation acceptance. It is
browser-profile scoped, may have multiple TripParticipants, and may have multiple finite-lived
technical sessions without becoming a User.

States are derived from authoritative facts rather than a UI enum: unclaimed and accessible,
unclaimed but sessionless/recoverable, soft-expired, claimed, or no longer recoverable. Claim is
one-way to one User. Nickname change never changes identity. A claimed GuestIdentity cannot be
claimed by another User and grants no authority after its sessions are revoked.

## 24. Recovery Credentials

- A recoverable Guest may be issued a recovery credential before losing GuestSession access.
- It must be high entropy, hash-at-rest, finite-lived, revocable, purpose-bound, single-use or
  rotate-on-use, and excluded from permanent logs.
- It may recover only its GuestIdentity during the defined recovery window and must not directly
  grant access beyond active TripParticipants.
- Nickname, email supplied after the fact, Trip ID, participant ID, or possession of an expired
  share link is insufficient proof.
- A still-valid invitation may support re-entry, but the acceptance flow must reconcile with the
  existing participant when proof safely permits it; it must not assume nickname equality.
- Recovery failure must not disclose whether a guessed GuestIdentity or Trip exists.

## 25. Guest Logout

“Sign out of this device” revokes the current GuestSession, expires its cookie, and clears local
identity-dependent caches/snapshots. It does not delete GuestIdentity, Trips, other sessions, or
historical contributions. Logout is idempotent. A subsequent request with that credential resolves
as Visitor and must follow uniform 401/experience recovery behavior.

## 26. Retention, Soft-expiry, and Cleanup

After the last valid GuestSession, a Guest-created Trip remains recoverable for 90 days, followed by
a 30-day soft-expired window. At the end of soft-expiry, eligible Guest-owned data may be purged or
anonymized according to canonical privacy and referential-integrity rules.

- Credential expiry is immediate for access but does not start destructive work inline.
- Recovery and soft-expiry timestamps are explicit and deterministic.
- Explicit discard follows the same safe recovery boundary unless canonical deletion/privacy rules
  require a stricter outcome.
- Claimed data follows User/Trip retention rather than Guest cleanup.
- Content required by another person's Trip is retained or anonymized without breaking attribution
  integrity.
- Cleanup is scheduled, idempotent, batched, observable, and initially deployed report-only.
- Material purge requires tested recovery/rollback, negative cross-Trip checks, and audit evidence.
- Repeated cleanup produces the same result and never revives or reclaims a quota slot incorrectly.

## 27. Invitation Semantics

V1 invitations are `LINK_BASED` bearer capabilities with high-entropy token, hash-at-rest, optional
human-entered code, explicit access level, expiry, rotation, and revocation.

Forwarding transfers the ability to request entry. Product copy must make this understandable.
`PARTICIPATE` remains the recommended default. Links may be reusable subject to owner policy and
the Guest-created Trip's one-person acceptance quota. A link never identifies its recipient,
recovers an account, or grants continuing access after participant removal. Tokens must not leak
through referrers, logs, analytics, previews, or error reporting.

## 28. Security Invariants

1. Authorization is enforced server-side on every command through ExperiencePolicy where relevant
   and TripPolicy for Trip scope.
2. Guest/session/share/recovery/Magic Link secrets are high entropy, finite-lived, hashed where
   persisted, revocable, and never permanently logged.
3. Cookie mutations retain trusted-Origin/CSRF enforcement and secure cookie attributes.
4. Claim requires simultaneous valid registered and Guest proof and binds request, identity, and
   affected Trip scope; a path parameter cannot be ignored.
5. Resource IDs, nicknames, cached capabilities, UI state, redirects, and provider claims do not
   grant Trip access.
6. Rate limits cover Magic Link, authentication, Guest creation, join, recovery, upgrade, and AI;
   distributed deployment must not silently weaken effective limits.
7. Proxy/IP interpretation is explicit and trusted only through configured infrastructure.
8. Generic responses prevent email, User, GuestIdentity, and recovery-target enumeration.
9. External/user/provider content is data, not authority.
10. Applicable OWASP ASVS 5.0 Level 2 controls remain the engineering baseline without claiming
    certification.

## 29. API Changes

Required behavior-level API surfaces:

- Query current ExperienceContext for Visitor, Guest, and User.
- Create the first Guest-created Trip atomically from a validated intent/draft.
- Complete an onboarding version idempotently.
- Create/rotate/revoke invitation capabilities and enforce distinct-acceptance quota.
- Accept an invitation while reusing the current Actor identity where applicable.
- Initiate/consume/revoke Guest recovery credentials without enumeration.
- Upgrade GuestIdentity to the current User with an idempotent, stable result.
- Log out the current GuestSession and expire its cookie.
- Expose actionable capability denial and recovery metadata through canonical Problem Details.

Existing `/v1/me` may remain temporarily for compatibility but is not the progressive identity
source of truth. The existing Trip-scoped claim endpoint may remain only as a compatibility adapter;
it must validate its Trip binding and delegate to identity-wide semantics. Better Auth wildcard
routes must not expose an alternate unthrottled Magic Link entry point.

## 30. Data/Schema Changes

Persistence must represent behavior without collapsing domain identities. Required durable facts
include:

- GuestIdentity onboarding version/completion time and claim facts;
- browser-scoped identity lifecycle/recovery and soft-expiry facts;
- GuestSession revocation, idle/absolute expiry, and bounded activity refresh;
- recovery credential hash, purpose, expiry, use, and revocation;
- Guest-created Trip origin and quota/recoverability facts;
- accepted-invite accounting that cannot be reset by link rotation;
- identity-upgrade idempotency/result and immutable participant provenance mappings;
- User onboarding progress sufficient to preserve the highest valid completed version.

Constraints must prevent two User participants or two same-Guest participants per Trip, multiple
claims to different Users, duplicate first-Trip creation under concurrency, and duplicate recovery
credential consumption. Provider/framework types must not enter Domain contracts.

## 31. Frontend State and Navigation Changes

- The root/product shell consumes ExperienceContext rather than treating `/v1/me` success as the
  only product identity.
- Guest and User render the same Home, Trips, New Trip, and Trip surfaces; capability state adapts
  actions and explanations.
- Route access and 401 handling are centralized. Expired/revoked identity clears sensitive local
  snapshots and preserves only safe EntryIntent before routing to recovery/login/join.
- Onboarding appears contextually at the relevant surface and resumes the intended destination.
- The additional-Trip gate preserves draft/action across Google and Magic Link.
- UI consumes Trip permissions already returned by the backend to avoid presenting unauthorized
  actions, while acknowledging that backend checks remain authoritative.
- Duplicate nicknames receive non-secret visual differentiation; the UI never claims nickname is
  verified identity.
- Guest logout is available and communicates device scope.
- No Guest-only navigation, AI tab, AI avatar, visible credits, or account-first tour is introduced.

## 32. Migration and Backward Compatibility

1. New lifecycle/onboarding/provenance fields are additive and nullable during expansion.
2. Existing Guests are classified from existing sessions, participants, and claim facts without
   inventing identities from nickname.
3. Multiple existing GuestIdentities caused by cross-Trip cookie replacement are detected and
   migrated only where proof is deterministic; ambiguous identities remain separate and reportable.
4. Existing claimed participants remain accessible; collision migration uses the same algorithm as
   live upgrade.
5. ExperienceContext is introduced before removing `/v1/me` assumptions.
6. Compatibility claim routes delegate to the new identity operation until clients migrate.
7. Capability display precedes enforcement gates where needed to avoid unexplained regressions,
   but server security checks are never deferred.
8. Cleanup runs report-only before purge and supplies counts/samples without sensitive tokens.
9. Backfill and migration are restartable, idempotent, and validated against cross-Trip isolation.

## 33. Observability

Emit structured, privacy-safe metrics and traces for:

- ExperienceContext resolution by coarse identity kind and outcome;
- Guest identity/session created, resolved, refreshed, expired, revoked, and logged out;
- first-Trip quota allow/deny and additional-Trip conversion completion/abandonment;
- invitation created, accepted, quota-denied, expired, revoked, and rotated;
- onboarding version completion/delta;
- upgrade attempted, succeeded, replayed, collided, rolled back, and failed by safe category;
- recovery issued, consumed, expired, revoked, and denied;
- cleanup report-only candidates, soft-expiry transitions, purge/anonymization, retry, and failure;
- AI allowance allow/deny/degrade without prompt or response contents.

Never attach raw tokens, full private prompts/responses, precise location, booking confirmation
codes, or user-provided private Trip content. Technical session refresh does not create Trip change
history. Alerts cover anomalous claim conflicts, repeated recovery attempts, cleanup failures, rate
limit saturation, and migration invariant violations.

## 34. Error and Failure Behavior

- APIs use canonical RFC 9457 Problem Details with stable machine-readable problem types.
- Invalid/expired/revoked invite or recovery credentials fail generically without existence leaks.
- Quota denial distinguishes additional-Trip registration opportunity from Guest-invite capacity,
  and returns no partial resource.
- Stale capability snapshots may produce a clear 403/409; the client refreshes ExperienceContext
  and preserves safe intent.
- Expired GuestSession produces uniform identity recovery behavior, not page-specific silent failure.
- Upgrade validation or collision failure rolls back every Trip and retains the valid pre-upgrade
  Guest experience.
- Already-successful upgrade returns the same success representation; claim by another User is a
  conflict and reveals no unnecessary account data.
- Provider/auth callback failure preserves resumable intent for safe retry and never fabricates a
  User or partially claims a Guest.
- Cleanup failure is retried and alerted; it never broadens deletion scope.
- AI denial/failure degrades to manual planning without corrupting the Trip.

## 35. Concurrency and Idempotency Requirements

- Concurrent first-Trip creation yields exactly one Guest-created Trip and one occupied slot.
- Concurrent invitation acceptances cannot exceed the one-distinct-person quota.
- Join retries return the existing participant when the Actor already belongs to the Trip.
- Onboarding completion is monotonic by version and retry-safe.
- IdentityUpgrade is one database transaction across the identity's affected rows, protected by
  row locks and/or compare-and-set constraints.
- Multiple tabs, Google callbacks, Magic Link callbacks, and HTTP retries converge on one stable
  upgrade result.
- A failed upgrade leaves Guest claim, participants, sessions, and Trip revisions unchanged.
- Post-commit notifications are emitted once logically or are safely deduplicated by consumers.
- Recovery credential consumption and Guest logout are idempotent.
- Cleanup and migration jobs are restartable and cannot double-delete or release quota early.

## 36. Test Strategy

Tests assert externally observable behavior at the highest stable seam, using pure policy tests for
decision tables and real PostgreSQL for transactional/concurrency invariants.

### Domain/application behavior

- vocabulary and identity separation;
- ExperiencePolicy capability matrix and quota boundaries;
- OnboardingPolicy versions, deltas, and upgrade carry-forward;
- recoverability/retention calculations;
- deterministic participant collision, restrictive-state precedence, and provenance;
- no nickname-based identity matching.

### PostgreSQL integration

- atomic Visitor → Guest graph creation;
- one Trip and one accepted-invite quota under races;
- multi-Trip Guest identity and cross-Trip isolation;
- identity-wide all-or-nothing upgrade, collision merge, retries, and rollback;
- concurrent AMBLA User materialization uniqueness;
- session/recovery expiry, revocation, hash lookup, and cleanup;
- migration/backfill uniqueness and restartability.

### API/security

- ExperienceContext for Visitor, Guest, User, expired session, and dual-credential upgrade;
- every capability rechecked on commands;
- ignored/mismatched Trip IDs rejected;
- CSRF, trusted Origin, cookie attributes, replay, token redaction, and enumeration resistance;
- rate limits across supported auth/join routes and trusted-proxy deployment behavior;
- uniform 401/403/409 Problem Details and cookie clearing.

### End-to-end

- landing → contextual onboarding → first Guest Trip → reload;
- Guest manual planning and limited Ambla allowance;
- Guest-created Trip → exactly one invited person; second distinct join denied;
- same Guest joins multiple invited Trips without losing prior access;
- additional-Trip gate → Google and Magic Link → exact draft/action resume;
- collision and non-collision upgrades preserving all contribution classes;
- multiple tabs/callbacks;
- logout, expiration, recovery, soft-expiry warning, and stale/offline identity state;
- duplicate nickname visual distinction;
- keyboard, screen-reader, reduced-motion, mobile, and desktop behavior.

Existing collaboration, identity, API, auth, public-experience, and Trip policy tests are prior art
and remain regression coverage.

## 37. Acceptance Criteria

1. A Visitor can persist one real Trip as Guest without creating an AuthUser/User.
2. The resulting Guest can reload and use normal Trip surfaces with authoritative capabilities.
3. A Guest cannot own a second recoverable/claimable Guest-created Trip under sequential or
   concurrent requests.
4. The same Guest can join multiple invitation-based Trips without losing previous access.
5. A Guest-created Trip admits at most one distinct invited non-owner, including across link
   rotation, participant departure, and concurrent acceptance.
6. Equal nicknames create no identity association or access transfer.
7. Guest can plan manually and use the configured invisible first-proposal/revision AI allowance.
8. A second-Trip attempt preserves draft and resumes exactly after Google or Magic Link upgrade.
9. Upgrade affects all eligible Trips atomically, is idempotent, and revokes/clears Guest sessions.
10. Ordinary upgrade preserves the participant ID; collision follows section 20, preserves all
    required history, and records provenance.
11. Onboarding is contextual, versioned, monotonic, and does not repeat completed common steps.
12. ExperienceContext is the coherent identity/capability projection for Visitor, Guest, and User.
13. Every command remains protected by server-side ExperiencePolicy and/or TripPolicy as applicable.
14. Guest logout revokes only the current session and does not delete identity or Trip data.
15. Session expiry, 90-day recovery, 30-day soft-expiry, and cleanup behave independently and
    deterministically.
16. Recovery requires a valid invitation path or previously issued secure recovery credential;
    nickname and resource IDs are insufficient.
17. Raw authentication/share/recovery secrets and prohibited private data do not appear in durable
    logs, telemetry, history, or error payloads.
18. All blocker/prerequisite gates in section 39 pass with unit, integration, negative security,
    E2E, lint, typecheck, and build evidence appropriate to the change.

## 38. Rollout Constraints

- Preserve AMBLA GuestSession; do not enable Better Auth Anonymous.
- Use expand-contract for schema/API transitions and retain safe compatibility adapters until
  clients consume ExperienceContext and identity-wide upgrade.
- Roll out capability projection before relying on it for UX, while keeping backend policy active.
- Run identity migration and cleanup in report-only/dry-run mode before material mutation.
- Do not purge without validated backup/recovery, bounded target selection, and observed candidate
  reports.
- Feature flags may control exposure but never authorization or invariants.
- Monitor upgrade failures, collisions, invite quota denial, session churn, and cleanup before
  widening Closed Alpha exposure.
- Do not enable multi-instance flows until rate limiting and proxy/IP trust remain correct for the
  deployed topology.
- Google and Magic Link require real environment smoke tests; credentials must never be fabricated.

## 39. Dependencies and Prerequisites

### Blockers

1. **Concurrent AMBLA User creation:** replace the current find-then-create race with an atomic,
   uniqueness-safe, idempotent materialization path. Progressive upgrade cannot be considered safe
   while concurrent auth callbacks can create conflicting Users.
2. **Current Guest claim:** replace per-Trip partial mutation with the identity-scoped atomic,
   idempotent upgrade and collision/provenance behavior specified here.

### Prerequisites

1. **Uniform 401 recovery:** central identity failure behavior must cover all product requests, not
   only `/v1/me`, clear unsafe stale snapshots, preserve safe EntryIntent, and route coherently.
2. **Logout:** provide registered product logout behavior and the Guest device-scoped logout in
   section 25.
3. **Alternate Magic Link endpoint:** ensure Better Auth wildcard routes cannot bypass the custom
   rate-limited Magic Link entry path; every reachable issuance route has equivalent controls.
4. **Rate limiting:** auth, Magic Link, join, Guest creation, recovery, upgrade, and AI controls must
   remain effective across the real deployment topology rather than resetting per process.
5. **IP/proxy trust:** explicitly configure and verify trusted proxy behavior so IP-derived security
   controls use the correct client address without trusting attacker-supplied forwarding headers.

### Parallel operational gate

- Production continues to fail fast without a valid `AUTH_SECRET`; release smoke tests require real
  Google/Magic Link environment configuration and must not fabricate credentials.

## User Stories

1. As a Visitor, I want to see useful Trip value before registering, so that I can evaluate AMBLA
   without an account wall.
2. As a Visitor, I want to persist my first Trip as a Guest, so that I do not lose the plan I began.
3. As a Guest, I want reloads to restore my identity and Trips, so that the product feels durable.
4. As a Guest, I want to join several invited Trips in one browser, so that collaboration does not
   require registration.
5. As a Guest owner, I want to invite one person to my Trip, so that I can test collaborative
   planning before registering.
6. As an invited traveler, I want to join with a nickname and no account, so that entry is low
   friction.
7. As a traveler, I want duplicate nicknames not to merge identities, so that display names cannot
   steal access.
8. As a Guest, I want full manual planning and a limited Ambla experience, so that AMBLA remains
   useful without forcing registration or AI.
9. As a Guest creating another Trip, I want my draft preserved through registration, so that the
   conversion does not waste my work.
10. As a Guest, I want contextual onboarding to avoid repeating what I already learned, so that I
    reach value quickly.
11. As a Guest registering through Google or Magic Link, I want all my Trips and contributions
    preserved, so that registration is an upgrade rather than a reset.
12. As a traveler already represented twice in a Trip, I want deterministic reconciliation, so
    that ownership, access, and history survive safely.
13. As a Guest, I want to sign out of this device without deleting my Trips, so that session control
    is understandable.
14. As a Guest, I want a secure recovery path during the retention window, so that accidental
    session loss need not destroy recoverable work.
15. As a Trip owner, I want forwarded and rotated invitation links to obey the same quota and
    permissions, so that collaboration limits cannot be bypassed.
16. As a traveler, I want expired or unauthorized state handled consistently, so that every page
    leads to a safe next step.
17. As a privacy-conscious traveler, I want finite retention and secret-safe observability, so that
    account-free use does not create indefinite sensitive data.
18. As an operator, I want upgrades, recovery, and cleanup to be idempotent and observable, so that
    retries and failures can be handled without corrupting Trips.

## Implementation Decisions

- Evolve AMBLA GuestSession and retain Better Auth solely for registered authentication.
- Centralize credential resolution in ActorContext and product capability projection in
  ExperiencePolicy.
- Compose ExperienceCapabilities with the existing TripPolicy rather than forming one global
  authorization matrix.
- Persist contextual, versioned onboarding progress on GuestIdentity and User.
- Use one identity-scoped transactional boundary for IdentityUpgrade.
- Preserve one canonical TripParticipant and immutable provenance in collision cases.
- Represent recovery and cleanup as explicit finite lifecycles rather than inferred UI state.
- Keep REST for commands, realtime for change notification, and jobs for cleanup/expensive work.

## Testing Decisions

- Prefer behavior tests at ExperienceContext, command/API, and real-PostgreSQL transaction seams.
- Use pure tests for policy decision tables and lifecycle calculations.
- Assert outcomes and invariants rather than private module decomposition.
- Treat concurrency, rollback, replay, cross-Trip authorization, token redaction, and migration as
  first-class test dimensions.
- Preserve existing domain/application/API/E2E tests as regression evidence and add real-provider
  smoke checkpoints where credentials are a human/environment dependency.

## Out of Scope

The items in section 3 are out of scope. In particular, this specification does not introduce
identity-bound invitations, cross-device anonymous accounts, password auth, visible AI credits,
Guest-only product surfaces, or implementation tickets.

## Further Notes

The initiative Decision Log resolves product choices PI-001 through PI-014. Any implementation
change to those choices requires a concrete contradiction with code or a superior canonical
document and an explicit update to the canonical decision/spec chain.

The configurable numeric Guest AI allowance is deliberately an operational parameter rather than
an unresolved product decision; it can be given a safe default during ticket specification without
changing PI-008.

## Implementation-blocking Ambiguities

None identified.
