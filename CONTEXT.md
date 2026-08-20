# AMBLA — Repository Context

## What this repository is

This repository implements **AMBLA**, a B2C **Collaborative Travel Companion**.

AMBLA turns fragmented travel ideas, bookings, places, preferences, constraints, priorities and group context into a realistic collaborative trip that remains useful before and during travel.

Official tagline:

> **Travel better, not faster.**

Supporting message:

> **Made for the way you travel.**

Product one-liner:

> **Turn your travel ideas, bookings and preferences into a trip that actually works.**

Older files may say “Collaborative Travel Copilot”. That terminology is **superseded**. Use:

> **Collaborative Travel Companion**

Inside the interface, the intelligence is simply:

> **Ambla**

Examples:

- Ask Ambla
- Ambla suggestion
- Ambla found a conflict

There is no separate AI character.

## Current implementation objective

Implement the **complete V1 MVP** and reach the **Closed Alpha release gates** defined by the canonical documentation.

The implementation is expected to run as one autonomous mission while decomposing work internally into safe vertical tickets/milestones.

## Product principles

Keep these visible throughout implementation:

```text
Result-first
Useful without AI
AI proposes; traveler decides
Private-first
Structured truth over conversational state
Confirmed commitments are anchors
Complexity in the system, simplicity for the traveler
Travel better, not faster
```

## Where truth lives

Use this routing table before making decisions:

| Question | Read first | Canonical source |
|---|---|---|
| What should the product do? | `PRODUCT.md` | `docs/product/` |
| What does an entity/state mean? | `DOMAIN.md` | `docs/domain/Domain_Model.md` |
| How should code be structured? | `ARCHITECTURE.md` | `docs/architecture/Tech_Stack_Architecture.md` |
| How should it look/behave? | `DESIGN.md` | `docs/design/Design_System_UI_Specification.md` |
| How do providers/AI/location work? | `INTEGRATIONS.md` | `docs/integrations/AI_Maps_Location_Integrations.md` |
| What quality/security/performance is required? | `NFR.md` | `docs/nfr/Non_Functional_Requirements.md` |
| What should be built next/how? | `IMPLEMENTATION.md` | `docs/implementation/Implementation_Strategy.md` |
| How should agents work? | `AGENTS.md` | this repository + `docs/agents/` |

## Recommended canonical docs layout

```text
docs/
├── product/
│   ├── Official_Product_Definition.md
│   ├── Brand_Definition.md
│   ├── V1_Product_Definition.md
│   └── Product_Evolution_Roadmap.md
├── ux/
│   └── User_Journey_UX.md
├── domain/
│   └── Domain_Model.md
├── integrations/
│   └── AI_Maps_Location_Integrations.md
├── architecture/
│   └── Tech_Stack_Architecture.md
├── design/
│   └── Design_System_UI_Specification.md
├── nfr/
│   └── Non_Functional_Requirements.md
├── implementation/
│   └── Implementation_Strategy.md
├── agents/
├── adr/
└── runbooks/
```

## Documentation precedence

```text
Detailed canonical specification
> root summary

Newer approved wording
> superseded wording
```

Ownership:

```text
Domain Model      → domain semantics
Design System     → visual/interaction behavior
Architecture      → technical boundaries
Integrations      → provider contracts
NFR               → measurable quality requirements
Implementation    → build sequencing/orchestration
```

Root files must not invent product decisions.

## V1 in one view

Six V1 pillars:

1. **Trip Workspace**
2. **Map + Timeline**
3. **Collaborative Planning**
4. **Ambla Intelligence**
5. **Active Trip / Today**
6. **Journey / Road Trip**

Cross-cutting:

- Bookings;
- Fixed × Flexible;
- participant priorities/preferences;
- money/cost;
- source/confidence;
- collaboration;
- reversible Ambla changes.

## Navigation

Global V1:

```text
Home
Trips
New Trip
```

Trip:

```text
Overview
Itinerary
Ideas
Inbox
Bookings
```

Secondary:

```text
Travelers
Search
Share
Settings
```

Ambla is contextual/transversal, not a navigation tab.

## Important domain distinctions

```text
Booking ≠ TripItem
Confirmed ≠ Fixed
Flexible ≠ Unspecified
User ≠ GuestIdentity ≠ TripParticipant
SmartStopCandidate ≠ RouteStop
CurrentPositionContext ≠ LocationHistory
TripProposal ≠ official Trip
Provider fact ≠ domain truth
```

## Architecture in one view

```text
TypeScript monorepo

apps/
├── web      Next.js / React
├── api      Fastify REST
└── worker   pg-boss jobs

packages/
├── domain
├── application
├── contracts
├── database
├── integrations
├── ui
├── config
└── test-support
```

Persistence:

> PostgreSQL + Prisma

Auth:

> Better Auth + Google OAuth + Email Magic Link + AMBLA GuestSession

Realtime:

> REST commands + PostgreSQL NOTIFY + WebSocket notifications

## Agent execution model

```text
setup-matt-pocock-skills
→ to-spec
→ to-tickets
→ implement
→ TDD
→ code-review
→ CI
→ next ready ticket
```

Use subagents for independent specialist work, coordinated by one principal orchestrator.

Do not pause after planning/tickets/milestones when independent work remains.

## Finish line

The repository is not complete when it has:

- scaffolding;
- main screens only;
- AI chat only;
- map only;
- tickets only.

The finish line is:

> **M0–M8 complete + Phase 10 Closed Alpha release gates passing.**
