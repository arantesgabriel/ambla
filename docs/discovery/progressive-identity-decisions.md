# AMBLA — Progressive Identity Decision Log

Status: discovery / product grill  
Purpose: record stabilized decisions that will become inputs to `/to-spec`. This is not yet the
feature specification.

## PI-001 — Guest Trip cardinality

Status: **stabilized**  
Decision date: 2026-08-23

A `GuestIdentity` may create and own at most **one recoverable/claimable Guest-created Trip** at a
time. The same `GuestIdentity` may participate in multiple invitation-based Trips. Registering upgrades the
identity and removes the Guest creation limit without replacing the existing Trip or
`TripParticipant` identities.

The limit applies to creation/ownership, not collaboration. A Guest invited to other Trips must not
lose access to the Guest-created Trip or to previously joined Trips.

### Rationale

- lets a Visitor experience the real product before registration;
- preserves account-free collaboration across multiple Trips;
- creates a contextual conversion opportunity when the Guest attempts to create another Trip;
- avoids treating registration as a prerequisite for accepting invitations;
- requires one browser-scoped `GuestIdentity` to remain stable across the Guest's Trips.

### Consequences for the future specification

- use recoverability/claimability, not the canonical temporal phase `ACTIVE`, to evaluate the limit;
- expose the creation limit as a backend capability/policy;
- the second-Trip action must preserve intent through registration and resume creation afterward;
- invitation joins must reuse the current `GuestIdentity` instead of replacing its credential;
- claim must support one GuestIdentity associated with multiple Trips;
- lifecycle and cleanup rules must not silently make invited Trips inaccessible.

### Rejected alternatives

- one total Trip, because it would block account-free collaboration;
- unlimited Guest-created Trips, because it weakens the contextual conversion boundary and expands
  abuse/orphan-resource exposure;
- no Guest-created Trip, because it contradicts progressive identity.

## PI-002 — Release of the Guest-created Trip slot

Status: **stabilized**  
Decision date: 2026-08-23

The Guest creation slot remains occupied while the Guest-created Trip is recoverable or claimable,
independently of its administrative state or temporal phase. `OPEN`, `ARCHIVED`, `CANCELLED`,
`PLANNING`, `UPCOMING`, `ACTIVE`, and `PAST` do not by themselves release the slot.

The slot is released only after either:

1. the Guest explicitly discards the Trip and its recovery window ends; or
2. the applicable retention period expires and the Trip becomes irrecoverable.

Identity upgrade removes the Guest creation limit rather than releasing a Guest slot.

### Rationale

- avoids overloading the canonical temporal phase `ACTIVE`;
- prevents archive/cancel cycles from becoming an unlimited orphan-resource loophole;
- preserves claim and post-trip continuity while data remains recoverable;
- makes the quota boundary correspond to a durable product promise rather than a presentation state.

### Consequences for the future specification

- define retention and recovery durations separately from GuestSession expiry;
- provide an explicit, confirmed discard flow and state its recovery semantics;
- calculate the creation capability from recoverability/claimability;
- cleanup must be scheduled, idempotent, observable, and report-only before material purge;
- copy must not imply that archiving, cancelling, or finishing a Trip frees the Guest quota.

### Rejected alternatives

- archive or cancel releases the slot, because it permits unlimited recoverable Guest-created Trips;
- temporal phase `PAST` releases the slot, because post-trip access and claim may still be required;
- a new Trip automatically replaces the previous one, because it risks unexpected data loss.

## PI-003 — Guest retention and recovery

Status: **stabilized**  
Decision date: 2026-08-23

After the last valid GuestSession, a Guest-created Trip remains recoverable for 90 days, followed
by a 30-day soft-expired window before eligible purge or anonymization. Content required to
preserve the integrity of Trips owned by others is not deleted with the GuestIdentity.

GuestSession expiration, GuestIdentity recoverability, Trip retention, and historical-content
retention are separate lifecycle concepts.

## PI-004 — Scope of GuestIdentity

Status: **stabilized**  
Decision date: 2026-08-23

A `GuestIdentity` is a pseudonymous identity scoped to a browser profile. It may participate in
multiple Trips, but it has no cross-device synchronization or recovery before registration.
Nicknames are presentation attributes, not identifiers or authentication factors.

## PI-005 — Guest owner powers and invitation quota

Status: **stabilized**  
Decision date: 2026-08-23

A Guest may create its one permitted Guest-created Trip and invite at most **one other person** to
that Trip. The invitation quota is a product-scope capability and must be enforced server-side.

The response used the word “campanhas”; this log interprets it as Trips/viagens because Campaign is
not an AMBLA domain concept. Guest administration beyond this explicit invitation rule must remain
consistent with the owner policy and must not bypass the one-invite quota through link rotation.

## PI-006 — V1 invitation semantics

Status: **stabilized**  
Decision date: 2026-08-23

V1 invitations remain `LINK_BASED` bearer capabilities. Forwarding the link transfers the ability
to enter. Expiration, rotation, and revocation must be clear. An invitation nickname is neither
proof of identity nor an account lookup key.

## PI-007 — Onboarding completion

Status: **stabilized**  
Decision date: 2026-08-23

Onboarding is complete when the identity acknowledges how the experience works, supplies the
minimum data required by the current EntryIntent, and either completes a first meaningful action
or explicitly chooses to continue. Progress is versioned; another intent runs only its relevant
delta rather than repeating the whole journey.

## PI-008 — Guest AI capability

Status: **stabilized**  
Decision date: 2026-08-23

A Guest receives a small internal quota to generate or revise the first proposal while retaining
full manual planning. Further expensive generations, synchronization, and advanced history require
registration. The product explains available actions without exposing AI credits.

The exact quota value remains a configurable product/abuse-control parameter for `/to-spec` unless
product sets a fixed number.

## PI-009 — Additional-Trip conversion gate

Status: **stabilized**  
Decision date: 2026-08-23

Attempting to create another Trip opens a contextual registration gate. All entered intent and
draft data are preserved, and successful Google or Magic Link registration resumes the action at
the same point.

## PI-010 — Identity-wide upgrade

Status: **stabilized**  
Decision date: 2026-08-23

Registration upgrades the entire GuestIdentity as one business operation. Every eligible Trip
participation is associated with the User or no change is committed. The outcome is idempotent for
retries and concurrent callbacks.

## PI-011 — Participant collision during upgrade

Status: **stabilized**  
Decision date: 2026-08-23

When the GuestIdentity and User already have participants in the same Trip, the survivor is chosen
to preserve the strongest historical identity: Owner prevails; otherwise the oldest participant
prevails. The survivor receives the highest legitimately granted access. Authorship, priorities,
contributions, and applicable profiles are reassociated without silent reactivation. The absorbed
participant remains represented in immutable audit provenance.

## PI-012 — Provenance after upgrade

Status: **stabilized**  
Decision date: 2026-08-23

The operational participant points only to the User after upgrade. Guest origin is retained in an
immutable upgrade/audit record rather than remaining a second active identity on the participant.

## PI-013 — Recovery after GuestSession expiration

Status: **stabilized**  
Decision date: 2026-08-23

After the last GuestSession expires, access can be recovered through a still-valid invitation or,
within the recovery window, through a previously issued recovery credential. Nickname, Trip id,
or asserted personal data alone never proves control of a GuestIdentity. Registration before
expiration is the durable continuity path.

The future specification must reconcile invitation-based re-entry with participant deduplication;
it must not silently create a second person merely because the session expired.

## PI-014 — Guest logout

Status: **stabilized**  
Decision date: 2026-08-23

“Sign out of this device” revokes the current GuestSession and clears local identity state. It does
not delete the GuestIdentity, its Trips, or any other valid session.
