# AMBLA V1 MVP — Dependency Graph

**Validated:** 2026-08-20  
**Parent spec:** `.scratch/ambla-v1-mvp/spec.md`

## Validation result

- 35 tracer-bullet/enabling tickets exist as individual files.
- Every blocker references an earlier ticket, so the graph is acyclic.
- M0 precedes manual M1 core; M1 precedes collaboration; manual core precedes providers; Places precedes Maps/Routes; Domain safety and TripRevision precede Ambla Apply; proposal Apply precedes Today replanning and Smart Stop Apply; all functional milestones precede the final M8 audit.
- Database evolution follows auth/session → Trip → items → participants/share/profiles → flexibility/priorities → Booking → revision/history → Ideas/Inbox → proposal/jobs → RoutePlan/RouteStop.
- Provider evolution follows manual core → Places → Maps/Routes → OpenRouter Answer → proposal/apply/jobs → foreground location → Search Along Route/Smart Stops → optional contextual enrichment.
- HIGH-risk tickets explicitly cover auth, authorization, sharing, migrations, TripRevision, Ambla Apply, realtime, privacy/location, Journey active state, security, and backup/restore.

## Milestone map

| Milestone | Tickets | Outcome |
|---|---:|---|
| M0 | 01–03 | Reproducible, typed, observable monorepo with real PostgreSQL |
| M1 | 04–07 | Private manual Trip, passwordless persistence, editor, Timeline |
| M2 | 08–13 | Safe guest collaboration, profiles, priorities, Bookings, revision, realtime |
| M3 | 14–16 | Places, Map + Timeline, Routes/Travel Legs, provenance |
| M4 | 17–21 | Privacy-safe Ambla, Build/Review, proposal, Apply/Undo, jobs/evals |
| M5 | 22–23 | Ideas, Inbox/URL candidates, complete planning navigation |
| M6 | 24–26 | Today, offline critical read, optional foreground context/replanning |
| M7 | 27–29 | Versioned Road Journey and controlled Smart Stops |
| M8 | 30–35 | Security/privacy, resilience/cost, quality, operations, recovery, final audit |

## Current ready frontier

The 2026-08-21 implementation audit invalidated the previous all-Done claim. The authoritative
remediation state is `docs/qa/Remediation_Tracker.md`.

Active Phase 1 frontier:

```text
09  GuestSession cookie hardening
12  optimistic concurrency / strict CAS
25  offline private-snapshot isolation
30  CSRF, rate-limit identity, SSRF and operational LGPD purge
```

Tickets 01, 04, 06, 13, 15–17, 21, 27–28, 31, 33–34 are reopened for later phases. Ticket 35 is
blocked until remediation evidence replaces file-presence/mock-only release claims. External
provisioning remains a later human checkpoint and does not satisfy these implementation gaps.

## Critical spine

```text
01
├── 02 ─┬─ 04 → 05 → 06 → 07 ─┬─ 14 → 15 → 16 → 17 → 18 → 19 → 20 → 21
│      │                       │
│      └───────────────────────┘
└── 03 ───────────────────────→ 04

05 → 08 → 09 → 10 → 11 → 12 → 13
20 + 09 + 06 → 22 → 23 → 24 → 25 → 26 → 27 → 28 → 29
30 + 31 + 32 + 33 + 34 → 35
```

The diagram is wayfinding only; each ticket's `Blocked by` section is authoritative.
