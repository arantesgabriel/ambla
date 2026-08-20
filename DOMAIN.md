# AMBLA — Domain Contract

> Operational domain summary. Canonical source: `docs/domain/Domain_Model.md`.

## Core modeling principle

> **The domain should support the product vision without exposing its complexity directly to the user.**

Domain comes before database/framework.

Structured entities are truth. UX projections and chat are not separate sources of truth.

## Primary conceptual boundary

The central conceptual boundary is:

> **Trip**

All relevant entities are interpreted in the context of a Trip.

This does **not** mean one physical table, one transaction, or one giant aggregate object.

## Critical semantic distinctions

Never collapse:

```text
Booking ≠ TripItem
Confirmed ≠ Fixed
Flexible ≠ Unspecified
User ≠ GuestIdentity ≠ TripParticipant
TripSuggestion ≠ TripItem
SmartStopCandidate ≠ RouteStop
CurrentPositionContext ≠ LocationHistory
TripProposal ≠ official Trip
Provider fact ≠ domain truth
Timeline/Today/Overview ≠ sources of truth
```

These distinctions are mandatory.

## Trip

A Trip represents the journey from early idea through active use and history.

Key conceptual fields include:

- identity/name;
- optional date range;
- default currency;
- owner participant;
- administrative state;
- revision;
- timestamps.

A Trip may exist **without dates**.

Administrative state is distinct from derived temporal phase.

Administrative:

```text
OPEN
ARCHIVED
CANCELLED
```

Derived temporal phase:

```text
PLANNING
UPCOMING
ACTIVE
PAST
```

## TripDestination

Represents a destination/leg stage within a Trip.

The same Place may appear multiple times as separate TripDestination instances.

## TripDay

Persistent planning entity.

May exist without a real calendar date.

Supports:

- undated planning;
- multi-city trips;
- travel days;
- Road Journey.

## TripItem

Generic timeline/planning unit.

V1 types:

```text
PLACE
RESTAURANT
LODGING
ACTIVITY
EVENT
TRANSPORT
CUSTOM
FREE_TIME
```

States:

```text
IDEA
PLANNED
CONFIRMED
COMPLETED
SKIPPED
```

Delete is not the same as Skipped.

### Ideas

`Idea` is not a separate domain entity.

An Idea is a TripItem in an idea state/unplaced planning state.

### Free Time

Free Time is explicit:

```text
TripItem.type = FREE_TIME
```

This distinguishes intentional open time from missing planning.

### Scheduling

Scheduling may be partial:

- date?;
- start time?;
- end time?;
- duration?;
- position.

Do not force false precision.

## Identity and collaboration

### User

Registered global AMBLA identity.

### GuestIdentity

Identity without a registered account.

A guest is **not** a User with a boolean flag.

### TripParticipant

Represents a person **inside a Trip**.

A participant may reference either:

- User; or
- GuestIdentity.

When a guest later registers, preserve the same TripParticipant identity so contributions/priorities/history remain linked.

### Access

V1:

```text
VIEW
PARTICIPATE
EDIT
```

Owner is an additional semantic responsibility, not an identity type.

### TripShareLink

Represents permission to join, **not identity**.

Lifecycle may include:

```text
ACTIVE
REVOKED
EXPIRED
```

## Participant priorities

Priority is a relation between Participant and TripItem:

```text
MUST_SEE
INTERESTED
IF_TIME
```

Absence means no stated priority.

Group priority is a **projection**, never a replacement for individual priorities.

## Booking

Booking represents an external commitment/reservation.

Booking is not a TripItem.

Changing timeline placement must never imply that an external reservation changed.

Booking status/confirmation is distinct from flexibility.

A confirmed Booking may still have flexible dimensions in the Trip representation, and a Fixed TripItem dimension is not the same as Booking confirmation.

## Fixed × Flexible

Flexibility is **dimensional**.

Typical dimensions:

- place;
- date;
- time;
- duration.

Values must distinguish:

```text
FIXED
FLEXIBLE
UNSPECIFIED
```

Do not reduce to one `isFixed` boolean.

## Constraints

Hard constraints outrank preferences/opportunities.

The planning hierarchy is conceptually:

```text
confirmed commitments
> hard constraints
> priorities
> preferences
> opportunities
```

Ambla may not silently violate higher-priority constraints.

## TravelLeg / RoutePlan

TravelLeg represents travel between relevant trip points.

RoutePlan represents the route structure for a Road Journey.

Keep separate:

- driving time;
- total expected journey time;
- expected arrival.

## RouteStop

A stop that is part of the official RoutePlan.

## SmartStopCandidate

Provisional recommendation only.

Flow:

```text
candidate
→ traveler accepts
→ route impact validation/preview
→ RouteStop
→ updated RoutePlan
```

Never present a candidate as already part of the official plan.

## RouteAnchor

RouteAnchor is a conceptual protected route commitment (for example, fixed-time pickup/reservation).

If modeled as a projection/role of existing structured truth, do not create a parallel source of truth unnecessarily.

## CurrentPositionContext

Ephemeral context:

- latitude;
- longitude;
- accuracy;
- observedAt;
- optional heading/speed.

It is **not location history**.

No `LocationHistory` in V1.

## Ambla outputs

Conceptual output types:

```text
ANSWER
INSIGHT
SUGGESTION
PROPOSED_CHANGE
```

### AmblaProposal

Structured proposal includes:

- scope;
- operations;
- reasons;
- impact;
- baseRevision.

Official Trip remains unchanged until Apply succeeds.

### Validation flow

```text
user request
→ Ambla
→ structured proposal / ChangeSet
→ domain validation
→ preview
→ traveler approval
→ Apply
→ ChangeRecord
→ TripRevision
```

### TripRevision

Protects against stale writes.

Never silently overwrite a newer Trip revision.

### ChangeRecord

Immutable structured history for meaningful changes and reliable Undo.

Do not reconstruct Undo from chat text.

## Money

Money has:

- decimal amount;
- ISO currency.

Never use floating point.

Original currency/value remains source truth; FX is contextual.

## Place & provider identity

AMBLA owns internal Place identity.

External provider identity remains an `ExternalPlaceReference`/source reference.

Provider data enriches AMBLA truth; it does not become the Domain model itself.

## Source & confidence

Source/provenance/confidence are transverse concepts and must remain distinct from entity lifecycle status.

For example:

```text
TripItem status ≠ confidence
Estimated ≠ Suggested by Ambla
Confirmed Booking ≠ Fixed dimension
```

## Projections, not parallel truth

Treat these primarily as projections/presentations:

- Timeline;
- Today;
- Overview;
- Group Priority;
- Trip Health;
- Cost Summary.

Do not persist duplicated parallel state unless a concrete performance/read-model requirement justifies it.
