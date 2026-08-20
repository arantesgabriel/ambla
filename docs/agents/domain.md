# Domain Docs

How engineering skills consume AMBLA's canonical documentation.

## Before exploring or changing code

Read, in order:

1. `AGENTS.md` and `CONTEXT.md` at the repository root.
2. The root contract relevant to the ticket: `PRODUCT.md`, `DOMAIN.md`, `ARCHITECTURE.md`, `DESIGN.md`, `INTEGRATIONS.md`, `NFR.md`, or `IMPLEMENTATION.md`.
3. The detailed canonical document linked from that root contract.
4. Relevant ADRs under `docs/adr/`, when present.
5. The ticket, its blockers, nearby code, and nearby tests.

The precedence rules in `AGENTS.md` and `CONTEXT.md` remain authoritative.

## File structure

AMBLA currently uses a single-context layout:

```text
/
├── CONTEXT.md
├── DOMAIN.md
├── docs/
│   ├── adr/
│   ├── domain/
│   └── agents/
└── packages/
```

The monorepo package boundaries do not create separate domain contexts by themselves.

## Use the canonical vocabulary

Use AMBLA terms exactly as documented. In particular, preserve these distinctions:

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

If implementation would contradict a canonical decision or ADR, stop the affected ticket and surface the conflict rather than silently overriding it.
