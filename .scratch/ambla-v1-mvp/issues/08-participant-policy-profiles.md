# 08 — Model participants, central Trip policies, preferences, and constraints

**Status:** done

## Milestone

M2

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

05 — Private Trip workspace

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M2
- `docs/implementation/Implementation_Strategy.md`

## User outcome

Trip membership, permission, personal preferences, and hard constraints have one safe Domain policy seam.

## What to build

Implement User/GuestIdentity/TripParticipant distinctions, VIEW/PARTICIPATE/EDIT plus owner responsibility, canonical policy matrix, TripProfile, ParticipantTripProfile, TravelConstraint, Effective/Group context projections, and lifecycle safeguards.

## Domain constraints

User ≠ GuestIdentity ≠ TripParticipant; preference ≠ constraint; item priority ≠ interest; exactly one active owner.

## UX constraints

Permissions recompose available actions; progressively request pace/walking/interests/budget only when valuable.

## NFR constraints

Every object policy server-side; negative outsider/cross-Trip tests; no mutable permission claims in sessions.

## Acceptance criteria

- [x] Central policy matrix returns consistent permissions for every access level and owner action.
- [x] Trip and participant preferences remain separately retrievable and group disagreement is visible.
- [x] Hard constraints outrank preferences.
- [x] Owner lifecycle commands cannot violate exactly-one-active-owner.

## Tests

Domain policy/context tests; application authorization; cross-Trip API negatives; PostgreSQL lifecycle.

## Out of scope

Share token transport, item priorities, Ambla reasoning.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — Implemented with tickets 09–13 as M2. Domain `policy.ts` / `profile.ts`, application authorization, Prisma participants/profiles/constraints, travelers UI, and cross-Trip API negatives. Owner lifecycle still refuses leaving the only active owner.

2026-08-23 — Revalidated through the Domain policy/context suite and retained API cross-Trip/PostgreSQL lifecycle coverage. All four acceptance criteria have executable assertions.
