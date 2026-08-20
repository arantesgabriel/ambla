# AMBLA V1 MVP — Closed Alpha Implementation Specification

**Status:** ready-for-agent  
**Mission:** One-Shot implementation of M0–M8  
**Canonical parent:** repository contracts and detailed specifications listed below

## Problem Statement

Travelers, especially couples and small groups, hold trip truth across disconnected bookings, links, notes, places, preferences, constraints, messages, maps, and partial plans. Existing tools tend to optimize one fragment: reservation storage, calendars, map discovery, generic AI itinerary generation, or chat. They do not reliably turn those fragments into a realistic shared plan that preserves commitments, makes individual priorities visible, explains trade-offs, remains editable without AI, and continues to help during an active day or road journey.

AMBLA must implement the complete V1 cycle rather than a collection of isolated screens:

```text
create
→ structure
→ collaborate
→ plan
→ review and revise
→ use during the active trip
→ use during a Road Journey
```

The repository currently contains canonical product documentation only. The implementation must therefore establish the complete technical foundation and deliver all M0–M8 outcomes without replacing settled product, domain, design, provider, privacy, or quality decisions.

## Solution

Build AMBLA as a mobile-first Collaborative Travel Companion in a TypeScript modular monolith. A traveler can create a private Trip, structure days and explicit Free Time, add Bookings without collapsing them into TripItems, invite a guest without an account, express per-person priorities, plan with Timeline and Map, receive explainable Ambla proposals, approve or dismiss changes, undo applied changes, use a low-attention Today view, and operate a Road Journey with route-aware Smart Stops ahead.

The manual core remains useful when Ambla, Google, live location, or connectivity is unavailable. External providers enrich AMBLA-owned truth through ports and adapters. Ambla may answer, explain, suggest, and propose, but important changes always pass through structured validation, preview, traveler decision, transactional Apply, ChangeRecord, and TripRevision.

The implementation target is a safe invited-user Closed Alpha. Local code, fixtures, tests, configuration, runbooks, and deployment definitions must be complete. External provisioning that requires human accounts, credentials, billing, DNS, or an actual restore environment is recorded as a precise checkpoint and never bypassed with fabricated secrets.

## Product Objective and Principles

Official category: **Collaborative Travel Companion**. Historical “Collaborative Travel Copilot” wording is superseded.

Official tagline: **Travel better, not faster.**

The implementation preserves these principles:

1. Result-first.
2. Useful without AI.
3. AI proposes; traveler decides.
4. Private-first.
5. Structured truth over conversational state.
6. Confirmed commitments are anchors.
7. Complexity stays in the system; the traveler sees clear choices.
8. Free Time is legitimate content, not a planning failure.
9. Provider facts enrich AMBLA truth but never become domain authority.
10. Enrichment may degrade; the core saved Trip remains usable.

## V1 Scope

### Pillar 1 — Trip Workspace

- Home, Trips, New Trip, and the Trip shell.
- Overview, Itinerary, Ideas, Inbox, and Bookings as meaningful main destinations.
- Destinations, persistent planning days, partially scheduled TripItems, explicit Free Time, Travel Legs, notes and source references.
- Bookings as external commitments composed of one or more BookingComponents and separate from timeline placement.
- Dimensional Fixed, Flexible, and Unspecified semantics for place, date, start time, end time, duration, and participants.
- Progressive TripProfile, ParticipantTripProfile, TravelConstraint, pace, walking, interests, and budget-sensitivity inputs that remain distinct from per-item priorities.
- Original currency and amount as source truth, with contextual estimates and provenance.

### Pillar 2 — Map + Timeline

- Timeline as the primary accessible itinerary structure.
- Manual ordering and movement across days with non-drag alternatives.
- Google place search and normalized AMBLA Place identity.
- Responsive Map + Timeline synchronization.
- Travel durations and Travel Legs without making the map a source of truth.
- Timeline remains usable when Maps or Routes fail.

### Pillar 3 — Collaborative Planning

- Registered User, GuestIdentity, and TripParticipant remain distinct.
- Owner responsibility and View, Participate, Edit access policies.
- High-entropy, hashed, revocable, optionally expiring TripShareLinks with a share code and default `PARTICIPATE` access.
- GuestSession with persistent participant identity and later account claim.
- Per-participant Must-see, Interested, and If-there's-time priorities.
- Suggestions and shared Inbox contributions that do not silently edit the official plan.
- TripRevision optimistic concurrency and initial realtime invalidation path.

### Pillar 4 — Ambla Intelligence

- Contextual Answer, Insight, Suggestion, and Proposed Change outputs.
- Build, Review, Change, and Explain operations.
- A first-Trip “Plan with Ambla” intent flow that turns natural-language input into structured understanding, asks only materially necessary questions, previews value before account creation, and confirms understanding before persistence.
- Privacy-safe OpenRouter adapter with approved-provider allowlist and fail-closed routing.
- Context assembly limited to relevant structured facts.
- Current × Suggested preview with Why, Kept, Changed, Impact, and uncertainty.
- Apply, Adjust, Dismiss, ChangeRecord, TripRevision, and reliable Undo.
- pg-boss worker path for expensive asynchronous work.
- AMBLA-specific evaluation suite.

### Pillar 5 — Active Trip / Today

- Today projection with Now, Next, Important Change, and Rest of Day.
- Quick Booking access and external Directions handoff.
- Offline read access to previously loaded critical Trip data.
- Contextual foreground location only, producing ephemeral CurrentPositionContext.
- Manual/contextual delay or deviation can create a proposal; proactive urban “I’m running late” automation remains outside V1.
- Today works when location is denied and when providers are unavailable.

### Pillar 6 — Journey / Road Trip

- TravelLeg, versioned RoutePlan, RouteStop, protected RouteAnchor semantics, RoadJourneyProfile, and VehicleContext.
- Distinct driving time, expected total journey time, and arrival.
- Low-attention Journey shell and active state.
- Search Along Route and Smart Stops ranked by time ahead, detour, fit, open/status, price, then rating.
- Progressive enrichment and hard validation before deeper provider calls.
- SmartStopCandidate remains provisional until traveler acceptance, route-impact preview, validation, and new RoutePlan.
- Basic fuel, toll, and journey cost context only when reliable, with provenance and confidence.
- Progressive RoadJourneyProfile inputs for stop style, detour tolerance, night driving, and interesting stops, with preference for one safe stop that combines compatible needs.
- External navigation apps own turn-by-turn guidance.

## User Stories

1. As a traveler, I want to sign in with Google when persistence or collaboration requires an account, so that I can use AMBLA without creating a password.
2. As a traveler, I want to request a single-use Email Magic Link, so that I have a passwordless alternative.
3. As a traveler, I want authentication responses not to reveal whether an email exists, so that my identity remains private.
4. As a traveler, I want a secure database-backed session, so that I can safely return to my Trips.
5. As a traveler, I want to create a private Trip with only a name, so that uncertain dates do not block planning.
6. As a traveler, I want optional dates and a default currency, so that the Trip can gain precision when known.
7. As a traveler, I want Home to surface the most contextually relevant Trip or Journey, so that I avoid dashboard clutter.
8. As a traveler, I want to list, reopen, archive, and distinguish active, upcoming, planning, and past Trips, so that I can manage travel over time.
9. As a traveler, I want a consistent Trip shell with Overview, Itinerary, Ideas, Inbox, and Bookings, so that the workspace has a stable mental model.
10. As a traveler, I want to add destinations that may repeat, so that multi-city and return visits are represented honestly.
11. As a traveler, I want planning days that may be undated, so that early planning does not fabricate calendar precision.
12. As a traveler, I want to add a TripItem manually, so that the core product works without providers or AI.
13. As a traveler, I want partially scheduled items, so that unknown date, time, or duration remains explicit.
14. As a traveler, I want to change an item's date, start/end time, duration, order, day, flexibility, idea placement, or deletion state, so that the manual editor remains complete without Ambla.
15. As a keyboard or screen-reader user, I want Move up, Move down, and Move to day actions, so that drag is never required.
16. As a traveler, I want to mark an item as idea, planned, confirmed, completed, or skipped, so that lifecycle meaning is preserved.
17. As a traveler, I want explicit Free Time, so that an intentionally relaxed day is not treated as incomplete.
18. As a traveler, I want a Timeline that shows time, order, place, travel, state, and commitments, so that the itinerary is understandable without a map.
19. As a traveler, I want to start from existing Bookings, so that confirmed commitments anchor the rest of the plan.
20. As a traveler, I want a Booking to remain separate from its optional TripItem or TravelLeg relationship, so that itinerary edits never imply external reservation changes.
21. As a traveler, I want a confirmed Booking not to be treated as automatically Fixed, so that confirmation and planning flexibility remain distinct.
22. As a traveler, I want place, date, start time, end time, duration, and participants flexibility recorded independently, so that Ambla knows what may change.
23. As a traveler, I want Unspecified to remain different from Flexible, so that missing information is not mistaken for permission.
24. As a traveler, I want original booking values and confirmation details protected from unsafe logs, so that sensitive data remains private.
25. As a Trip owner, I want to create a share link and code with an explicit permission, so that collaboration is intentional.
26. As a Trip owner, I want share links to be revocable and optionally expire, so that access remains controllable.
27. As a guest, I want to join with a nickname without creating an account, so that I can contribute with low friction.
28. As a guest, I want my finite-lived, revocable GuestSession to restore the same TripParticipant, so that my contributions persist.
29. As a guest who later registers, I want the same participant identity claimed by my User, so that priorities, suggestions, and history are preserved.
30. As a viewer, I want to read the Trip without mutation controls, so that permission semantics are clear.
31. As a participant, I want to express priorities and make suggestions without editing the official plan, so that collaboration remains safe.
32. As an editor, I want to modify allowed Trip content, so that delegated planning works.
33. As an owner, I want to manage sharing and participants without ever leaving zero or multiple active owners, so that responsibility remains valid and separate from identity type.
34. As any participant, I want authorization enforced server-side on every Trip object, so that opaque IDs cannot enable cross-Trip access.
35. As a participant, I want to mark a TripItem Must-see, Interested, or If-there's-time, so that individual item priorities remain understandable.
36. As a group, I want aggregated priority shown as a projection without erasing individual inputs, so that trade-offs remain transparent.
37. As a collaborator, I want stale writes rejected rather than silently overwriting new work, so that concurrent edits are safe.
38. As a collaborator, I want realtime signals to prompt a current-state refresh, so that I see committed changes without treating WebSocket as truth.
39. As a traveler, I want to search for a place and add normalized details to my Trip, so that external facts enrich AMBLA-owned Place identity.
40. As a traveler, I want manual entry to continue when Places fails, so that planning is resilient.
41. As a traveler, I want the map and Timeline selection synchronized, so that spatial and temporal planning reinforce one another.
42. As a mobile traveler, I want Timeline first and a full-screen Map mode on demand, so that the map does not dominate a small screen.
43. As a desktop traveler, I want Timeline and Map visible simultaneously, so that I can compare sequence and geography.
44. As a traveler, I want route estimates and Travel Legs with clear provenance, so that I understand what is observed, estimated, or confirmed.
45. As a traveler, I want price and external facts labeled with freshness and confidence, so that estimates never masquerade as truth.
46. As a traveler, I want to ask Ambla a contextual question, so that I can understand the current plan.
47. As a traveler, I want Ambla to identify a conflict or insight without mutating anything, so that analysis remains safe.
48. As a traveler, I want Ambla to suggest an option with reasons and uncertainty, so that I can judge its usefulness.
49. As a traveler, I want Ambla to build around Bookings, fixed fields, hard constraints, and participant priorities, so that generated plans respect what matters.
50. As a traveler, I want a Proposed Change to show Current × Suggested, Kept, Changed, Why, Impact, and uncertainty, so that I can review it.
51. As a traveler, I want the official Trip unchanged until I explicitly Apply, so that Ambla never takes control.
52. As a traveler, I want to Adjust or Dismiss a proposal, so that I can shape or reject recommendations.
53. As a traveler, I want stale proposals rejected or revalidated against the current TripRevision, so that old AI output cannot overwrite new work.
54. As a traveler, I want an applied proposal recorded as an immutable ChangeRecord, so that important changes are auditable.
55. As a traveler, I want Undo based on structured history, so that reversal is reliable and not reconstructed from chat.
56. As a privacy-conscious traveler, I want Ambla to fail closed if ZDR, no-logging, no-provider-collection, or allowlist requirements cannot be enforced, so that availability never outranks privacy.
57. As a traveler, I want long Ambla work to run as a visible asynchronous job, so that the UI does not hang or hide processing.
58. As a product operator, I want AI evals for constraint preservation, supported facts, tool choice, and valid ChangeSets, so that model changes are measured.
59. As a traveler, I want to keep undated Ideas as TripItems in idea state, so that inspiration is captured without false scheduling.
60. As a traveler, I want to paste text or a URL into Trip Inbox, so that fragmented information has a safe entry point.
61. As a traveler, I want extracted content reviewed as a structured candidate before acceptance, so that external content cannot silently become truth.
62. As a traveler, I want a candidate accepted into an Idea, planned item, or Booking while preserving source reference, so that provenance survives processing.
63. As a traveler, I want extraction failure to preserve the original source and allow manual completion, so that provider limitations do not discard value.
64. As a traveler, I want Overview to summarize useful structured projections without becoming a KPI dashboard, so that I can orient quickly.
65. As a traveler on an active day, I want Today ordered as Now, Next, Important Change, and Rest of Day, so that immediate context is clear.
66. As a traveler, I want quick access from Today to relevant Booking and address details, so that operational information is close at hand.
67. As a traveler, I want Directions to open an external navigation app, so that AMBLA does not duplicate turn-by-turn navigation.
68. As a traveler, I want previously loaded Trip, Itinerary, Today, Bookings, addresses, and Journey essentials readable offline, so that poor connectivity does not erase the plan.
69. As a traveler, I want offline/live data labeled honestly, so that stale traffic, weather, or provider data is not presented as current.
70. As a traveler, I want location requested only when a clear foreground benefit exists, so that consent is contextual.
71. As a traveler who denies location, I want Today and Journey to continue with manual/itinerary context, so that location is optional.
72. As a traveler, I want raw current position ephemeral and not stored as history or silently shared, so that location privacy is preserved.
73. As a traveler, I want accuracy and freshness to constrain location-based claims, so that AMBLA does not overstate precision.
74. As a traveler, I want manual delay or deviation context to generate a reviewed proposal, so that active replanning reuses the safe Ambla model.
75. As a road traveler, I want to create a TravelLeg with departure, route, distance, driving time, and expected journey time, so that the journey is realistic.
76. As a road traveler, I want RoutePlan changes versioned, so that replanning does not overwrite historical route context.
77. As a road traveler, I want protected anchors such as fixed pickups or reservations, so that replanning respects commitments.
78. As a road traveler, I want a low-attention Journey shell with large controls and Next Stop context, so that interaction is safe while traveling.
79. As a road traveler, I want Smart Stops searched ahead along the route rather than merely nearby, so that results fit the journey.
80. As a road traveler, I want stop needs, time ahead, detour, group fit, hours, price, and rating considered in the documented order, so that recommendations optimize travel needs.
81. As a road traveler, I want closed, behind, excessive-detour, backtracking, or anchor-threatening candidates eliminated, so that unsafe options are not recommended.
82. As a road traveler, I want candidates progressively enriched only after cheap filters, so that provider cost stays controlled.
83. As a road traveler, I want a SmartStopCandidate clearly provisional, so that I never confuse a suggestion with my official RoutePlan.
84. As a road traveler, I want accepting a candidate to preview route impact before creating a RouteStop and new RoutePlan, so that I remain in control.
85. As a road traveler, I want rerouting failure to preserve the current readable plan, so that provider failure cannot destroy the Journey.
86. As a road traveler, I want fuel, toll, and cost context only when reliable and provenance-labeled, so that indicative values remain honest.
87. As a product operator, I want hard monthly provider budgets with 70/85/95/100 percent actions and kill switches, so that optional enrichment cannot create uncontrolled cost.
88. As a product operator, I want web, API, and worker health, structured logs, Sentry, request/job correlation, and user-impact alerts, so that Closed Alpha issues are diagnosable.
89. As a product operator, I want external providers excluded from readiness dependencies, so that a degradable provider does not take the core application offline.
90. As a product operator, I want tested migrations that rebuild an empty database and upgrade the previous schema, so that releases are durable.
91. As a product operator, I want PITR, volume backups, encrypted external dumps, and a successful restore drill, so that RPO and RTO are credible.
92. As a traveler, I want export and deletion paths, so that privacy rights can be exercised.
93. As a keyboard, touch, screen-reader, zoom, or reduced-motion user, I want every critical journey usable, so that the product meets WCAG 2.2 AA.
94. As a mobile traveler, I want layouts verified from 320 through 430 pixels, so that critical actions remain usable on small screens.
95. As a desktop traveler, I want layouts recomposed at 768, 1024, 1280, 1440, and 1600 pixels, so that simultaneity does not become compression.
96. As a traveler, I want the app responsive within the documented Core Web Vitals and API budgets, so that operational use feels dependable.
97. As a security-conscious traveler, I want CSRF, explicit CORS, security headers, rate limits, SSRF defenses, secret isolation, and negative authorization tests, so that common attacks are blocked.
98. As a Closed Alpha operator, I want core flows to survive fixtures for OpenRouter, Places, Routes, Maps, location, weather, fuel, FX, and connectivity failure, so that degradation is proven.
99. As a release owner, I want no unresolved P1, no blocking accessibility issue, no cross-Trip vulnerability, no severe privacy flaw, and no known data-loss path, so that invited users are not exposed to preventable harm.
100. As a release owner, I want exact human-only provisioning checkpoints documented, so that implementation completion and production provisioning are not confused.
101. As a new traveler, I want to describe a first Trip in natural language, review Ambla's structured understanding and a useful preview, and create an account only when saving, so that intent leads to value before account friction.
102. As a traveler, I want Ambla Build to return a feasible distribution, sequence, approximate timing, travel, Free Time, unused candidates, and reasons, so that a generated plan is inspectable rather than decorative text.
103. As a traveler, I want Ambla Review to check overlaps, infeasible travel, intervals, opening or availability facts, zig-zag, load, and protected commitments, so that issues are concrete and supported.
104. As a traveler, I want a multi-segment Booking represented by BookingComponents with their own places, schedules, and timezones, so that a reservation is not forced into one timeline unit.
105. As a traveler, I want Trip-level pace, walking, interests, budget sensitivity, and hard constraints recorded progressively, so that planning uses more than item votes.
106. As a participant, I want my own travel preferences distinct from Trip defaults and other participants, so that GroupTravelContext can expose real disagreement.
107. As a traveler, I want Paste a link as an explicit entry action that reuses the safe extraction pipeline, so that URL capture is not hidden inside Inbox.
108. As a road traveler, I want defaults and controls for stop style, detour tolerance, night driving, and interesting stops, so that RoadJourneyProfile changes recommendations predictably.
109. As a road traveler, I want compatible fuel, coffee, food, and restroom needs combined into one good stop when safe, so that the Journey avoids unnecessary stops.
110. As a traveler, I want optional contextual weather, fuel, toll, and FX facts omitted cleanly when unavailable and never shown without source, freshness, and confidence, so that enrichment remains honest and does not become core truth.
111. As a privacy rights holder, I want access, correction, export, and deletion paths with documented purpose, legal basis, retention rationale, and purge timing, so that LGPD obligations are operational.

## Mandatory End-to-End Acceptance Seams

The following eight product journeys are the release-level observable seams. The ten UX journey descriptions may decompose these flows but do not expand V1.

1. **Solo planning:** begin a Trip draft/preview before account creation, sign in only to persist, add destinations/items/Free Time, exercise the complete manual editor, use Timeline and Map, refresh, reopen, and continue without Ambla.
2. **Start from Bookings:** create a Trip from existing reservations including multi-component bookings, preserve confirmation and every flexibility dimension, add ideas, and have Ambla propose the remaining plan around anchors.
3. **Collaborative Trip:** owner shares, guest joins without account, expresses priorities and suggestion, permission boundaries hold, and both participants influence contextual planning.
4. **Review and improve:** Ambla detects a problem, explains it, produces a structured alternative, shows comparison, waits for Apply, records the change, and supports Undo.
5. **Active Trip:** Today shows Now/Next, provides Booking/address access and Directions, remains usable offline, and supports contextual Ambla without requiring location.
6. **Road Trip creation:** traveler creates a driving leg, receives route/distance/timing, sees anchors and provisional Smart Stops ahead, and can accept a stop through route-impact preview.
7. **Road Trip adjustment:** changed departure or context produces a new comparable RoutePlan while protected anchors remain coherent.
8. **Guest conversion:** a participating GuestIdentity registers and claims a User without changing TripParticipant identity or losing contributions.

## Implementation Decisions

### Repository and runtime

- Use Node.js 24, pnpm workspaces, strict TypeScript, Next.js 16 with React 19.2, Fastify 5, PostgreSQL 18, Prisma 7, Better Auth, pg-boss, React Aria Components, CSS Modules/Custom Properties, Lucide React, TanStack Query, Pino, Sentry, and Playwright.
- Keep a modular monolith with `apps/web`, `apps/api`, `apps/worker` and packages for domain, application, contracts, database, integrations, UI, config, and test support.
- Do not add Redis, BullMQ, microservices, GraphQL, Redux, CRDT, event sourcing, vector database, PostGIS, Elasticsearch, Kubernetes, multi-region, or a second UI primitive system without measured need and approved scope.
- Next.js owns rendering, routing, PWA, and UI composition; standalone Fastify REST is the domain mutation boundary.

### Domain and data

- `Trip` is the main conceptual boundary, not a single physical aggregate transaction.
- Preserve all critical distinctions documented in `DOMAIN.md`.
- Use explicit mappings between API DTOs, Domain values, and Prisma models.
- Use opaque UUIDv7-style IDs where practical.
- Store money as decimal/NUMERIC with ISO currency; never floating point.
- Separate instants from local civil date/time and IANA timezone.
- Keep projections such as Timeline, Today, Overview, Group Priority, Trip Health, and Cost Summary derived unless a measured read-model need justifies persistence.
- Resolve physical FK cycles incrementally: create Trip and owner participant atomically through application orchestration without weakening the exactly-one-active-owner invariant; model active RoutePlan selection without requiring a destructive cyclic bootstrap.
- Use current relational state plus immutable ChangeRecord and integer TripRevision; this is audit history, not event sourcing.
- Default stale-write behavior is `409 Conflict`; no automatic merge unless an explicit domain rule proves it safe.
- Treat the stray `TripPreference` wording as the canonical `TripProfile`/participant profile concepts; do not create a parallel entity.
- CurrentPositionContext is a V1 input/projection despite omission from one minimum-list section, and is never persisted as LocationHistory.

### API, authorization, realtime, and jobs

- Expose versioned REST JSON under `/v1`, validate with Zod, document OpenAPI 3.1, and return RFC 9457 Problem Details.
- Centralize `canView`, `canParticipate`, `canEdit`, `canManageSharing`, and `canManageParticipant` as Domain policies. Application invokes one canonical policy matrix and never redefines its rules; tickets exercise commands against that shared matrix.
- The canonical matrix defines: `VIEW` reads, `PARTICIPATE` contributes priorities/suggestions/Inbox without editing official plan, `EDIT` mutates allowed Trip planning data, and owner additionally manages sharing and participants while preserving exactly one active owner.
- Protect commands with If-Match/base revision and Idempotency-Key where retry-sensitive.
- Commit truth to PostgreSQL before NOTIFY. WebSocket sends small Trip/revision invalidations; clients refetch current REST state.
- Use pg-boss for expensive/retryable work with small ID payloads and idempotent handlers.
- Never hold a database transaction open while waiting for Google or OpenRouter.

### Authentication and security

- Better Auth provides Google OAuth and Email Magic Link only; no password auth.
- Sessions are database-backed opaque Secure HttpOnly SameSite=Lax cookies with a 30-day idle and 90-day absolute lifetime by default.
- Magic Links are high entropy, single use, approximately 15 minutes, hashed if persisted, and return generic request responses.
- GuestSession and TripShareLink tokens are high entropy and hashed at rest. GuestSessions are revocable, finite-lived, and use Secure HttpOnly cookies when applicable; share links default to `PARTICIPATE`.
- Configure CSRF, explicit CORS origins, HSTS, CSP, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, SSRF defenses, dependency scanning, and secret scanning.
- Configure rate-limit defaults with `429` and retry guidance: public API 60/min/IP; authenticated core 300/min/user; Magic Link 5/15min/email and 30/hour/IP; join/share 30/10min/IP; quick Ambla 20/min/user; complex Ambla 3 concurrent/user; foreground location 60/min/user; WebSocket 5 simultaneous/user.
- Never permanently log raw tokens, booking confirmation codes, payment data, precise location, or private AI prompts/responses.
- Retain operational logs for 30 days by default; define purpose, legal basis, and retention rationale per processing category; support access/correction/export/deletion and purge definitive primary personal data within 30 days except lawful retention.

### Providers, Ambla, Maps, and location

- Use AMBLA-owned provider ports and normalized types. Domain packages import no provider SDKs.
- Use Google-first adapters for Places, Routes, Maps, and optional contextual Weather; keep browser Maps credentials separate from server credentials and strongly restrict both. Provide an optional ECB FX adapter for indicative reference conversion while original currency remains truth.
- Use Field Masks and progressive enrichment.
- Provider attempts time out within 5 seconds and interactive work stays within 8 seconds overall. Permit at most one bounded retry for a safe idempotent query when appropriate, honor `Retry-After`, support cancellation and error classification, and never blindly retry mutations.
- Use OpenRouter with DeepSeek V4 Flash by default and only approved ZDR endpoints/providers. Escalation to Pro requires eval evidence.
- If privacy policy cannot be enforced, Ambla fails closed while manual planning continues.
- “Execute” in historical UX text means execute reasoning and produce a proposal. Any important official-state change still requires preview and Apply.
- Location uses Web Geolocation only in foreground modes. Derived context is preferred over raw coordinates, and denial never blocks core use.
- V1 delay support is manual/contextual and proposal-based. Proactive urban “I’m running late”, background tracking, and LocationHistory remain out of scope.
- Weather, FX, fuel, and toll capabilities are optional, degradable contextual enrichment with no proactive weather product flow. Absence omits the insight and cannot block core Trip, Today, or Journey.

### UI and design

- Apply the visual thesis “warm editorial travel × precise operational UI”.
- Use Instrument Sans, Warm Ivory `#FAF7F2`, Charcoal `#262522`, Terracotta `#B84E35`, and Sage `#526C43` through semantic tokens.
- Mobile means focus; desktop means simultaneity. Responsive layouts recompose instead of compressing.
- Timeline is a structured signature primitive, not a generic card feed.
- Map is on demand on mobile and simultaneous with an approximately 400–520px Timeline on desktop.
- Ambla is contextual and transversal, never a navigation tab, persona, avatar, orb, glow, or neon visual universe.
- Today and Journey use low-attention operational hierarchy with 52px primary controls where appropriate.
- Color, hover, drag, swipe, or animation never carries critical meaning alone. Honor reduced motion and visible focus.
- Build only necessary foundations first; product patterns emerge with their vertical slice.

### Offline, resilience, cost, and operations

- Provide critical offline read access, not offline collaborative editing or a mutation queue.
- Provider failure degrades enrichment and preserves saved Trip truth.
- External providers do not gate readiness.
- Enforce configurable monthly provider thresholds: alert 70%, review 85%, degrade expensive optional work 95%, block new expensive non-critical calls 100%.
- Provide kill switches for complex Ambla, Smart Stop deep enrichment, optional Weather, and optional fuel-price enrichment. Every switch preserves the manual core, saved Trip, basic collaboration refresh, and Timeline fallback.
- Provide `/health/live` and `/health/ready`, structured correlation, Sentry foundations, OTel-compatible instrumentation, and user-impact-first alerts.
- Prepare Railway-first deployment in US East/Virginia and measure Brazil latency before architectural change.
- Supply backup/restore code and runbooks for RPO ≤15 minutes and RTO ≤4 hours: Railway backup/PITR plus a portable encrypted copy outside Railway; daily retention 14 days, weekly 8 weeks, monthly 6 months; restore first into a sibling/recovery DB; verify auth, core entities, revisions, workers, and a critical flow; require a first pre-launch drill and quarterly drills thereafter.
- Define availability and mutation SLOs on a rolling 30-day window and error-budget actions at 50%, 80%, and 100% consumption.

## Testing Decisions

### What makes a good test

Tests assert stable observable behavior through public seams and survive internal refactors. They do not mock internal modules, call private functions, or verify persistence through side channels when the public interface can observe the result. Mocks and fixtures are restricted to true system boundaries such as Google, OpenRouter, time, browser geolocation, email delivery, Sentry, and external navigation.

Work in vertical red → green slices: one public behavior, one failing test, minimal implementation, then review/refactor while green.

### Pre-agreed seams

- Domain public types/policies/state transitions/invariants.
- Application use-case ports and outcomes.
- Repository ports implemented against real PostgreSQL.
- Fastify `/v1` REST contracts with auth, policy, revision, idempotency, and Problem Details.
- Provider capability adapters returning AMBLA-normalized data.
- Web UI critical journeys through accessible rendered behavior.
- Worker job submission/status/idempotent completion.
- Ambla structured outputs and dedicated eval cases.
- PWA/offline cache behavior and provider degradation fixtures.
- Migration reconstruction and upgrade paths.

### Required coverage and suites

- Domain unit suite with directional 90%+ branch coverage focused on invariants.
- Application use-case suite with directional 80%+ coverage.
- PostgreSQL 18 integration tests for migrations, constraints, transactions, repository mappings, TripRevision, guest claim, proposal Apply/Undo, NOTIFY, and pg-boss.
- Domain/application tests for BookingComponents; all flexibility dimensions; TripProfile, ParticipantTripProfile, TravelConstraint and GroupTravelContext; owner transfer/lifecycle invariants; manual mutation revision, actor, and executionSource history; Delete versus Skipped; archive versus cancel; participant leave versus removal; and Booking, RouteStop, and Proposal lifecycle transitions.
- Fastify integration tests for all critical happy, forbidden, cross-Trip, stale, idempotent, and rate-limited paths.
- Playwright tests for the eight release seams and critical accessible flows across Chromium, Firefox, and WebKit as gates mature.
- Automated accessibility scans with zero known Critical/Serious issues on critical flows, plus keyboard/reflow/reduced-motion checks.
- AMBLA evals for booking/fixed preservation, constraint compliance, group priorities, relaxed planning, tool selection, valid ChangeSet, unsupported facts, and Road Journey replanning.
- Provider contract and degradation tests run against fixtures in ordinary CI; live provider smoke is separate, controlled, and budgeted.
- Security tests for CSRF, CORS, headers, SSRF, token hashing/redaction, object authorization, session/share abuse, and secret leakage.
- Architecture tests forbid Domain imports of Prisma, Fastify, Next.js, Better Auth, Google/OpenRouter SDKs, pg-boss, Railway, and Sentry.
- Recovery tests reconstruct empty DBs and upgrade the previous schema; deployment readiness additionally requires a human-run full restore drill.

### Quality targets

- LCP ≤2.5s p75, INP ≤200ms p75, CLS ≤0.10 p75.
- Core provider-independent API p50 ≤150ms, p95 ≤400ms, p99 ≤800ms.
- Provider attempts ≤5s and interactive budget ≤8s; quick Ambla useful content or explicit processing state ≤2s p95 with an approximately 20s deadline; background queue wait p95 <10s.
- Brazil-to-Virginia core API p95 ≤1,000ms after dogfood measurement.
- Public/entry JS ≤180KB gzip; authenticated shell ≤250KB gzip.
- Normal indexed DB query p95 ≤100ms; core transaction p95 ≤250ms.
- WCAG 2.2 AA and documented supported browsers/devices.
- Core availability and critical mutation success ≥99.5%; worker success or known recoverable state ≥99%.

## Milestones and Exit Criteria

1. **M0 Walking Skeleton:** reproducible pnpm monorepo, typed config, real PostgreSQL/Prisma migrations owned only by `apps/api` through `prisma migrate deploy` pre-deploy, builds for web/API/worker, health, logging/Sentry foundation, CI and architecture checks.
2. **M1 Private Trip Core:** registered traveler signs in, creates private Trip, adds TripItems and Free Time, refreshes/reopens, and continues without AI/providers.
3. **M2 Collaborative Planning:** owner and guest safely collaborate with priorities, flexibility, Booking, revision conflict protection, and realtime refresh.
4. **M3 Map-Aware Planning:** traveler plans a realistic city itinerary with Places, responsive Map + Timeline, Travel Legs, and honest provenance while manual degradation works.
5. **M4 Ambla Intelligence:** Ambla answers, explains, proposes, previews, applies only after approval, records history, undoes, runs complex jobs, and passes evals.
6. **M5 Planning Completion:** Ideas, Inbox, safe candidate acceptance, Overview, and all five main Trip destinations are meaningful.
7. **M6 Active Trip / Today:** active-day hierarchy, offline critical read, Directions, optional foreground context, and proposal-based replanning work in degraded connectivity.
8. **M7 Road Journey & Smart Stops:** versioned RoutePlan, low-attention Journey, anchors, ahead-not-nearby candidates, Add Stop preview, costs, and contextual location work.
9. **M8 Production Hardening:** security, privacy, accessibility, browsers, performance, degradation, budgets, backup/restore, observability, SLO, post-deploy smoke, and Closed Alpha gates pass within environment limits.

Every PR gate runs `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration`, `pnpm build`, dependency vulnerability scan, secret scan, forbidden-import architecture checks, and migration reconstruction whenever schema changes. Main/Staging adds Chromium, Firefox, WebKit, provider-degradation fixtures, relevant Ambla evals, and deploy validation. Production promotion requires post-deploy smoke of auth/session, Trip read/write, health, worker path, and provider degradation.

## Out of Scope

- Password authentication.
- Ambla as primary tab, persona, avatar, orb, or autonomous authority.
- Direct LLM/provider mutation of persistence.
- Background location, LocationHistory, silent location sharing, or automatic activity completion by proximity.
- Turn-by-turn navigation, CarPlay, or Android Auto.
- Overnight Journey planning or hotels along the route.
- Full comments, voting, activity feed, or realtime presence/cursors.
- Full offline collaborative editing or offline mutation queue.
- Complete budget, settlement/Splitwise, AI credits UI, or gamification/productivity scores.
- Global learned traveler profile, historical group profile, global Saved Places, or automatic learning.
- Public/creator/social itineraries.
- Automatic Gmail import, advanced PDF/screenshot parsing, packing, travel document management, price tracking, or advanced EV planning.
- Advanced proactive urban “I’m running late”, Catch me up, intelligent notifications, or rich realtime weather adaptation.
- Redis, microservices, multi-region, Kubernetes, GraphQL, event sourcing, CRDT, vector DB, PostGIS, Elasticsearch, or other unmeasured infrastructure.

## Security, Privacy, and Release Blockers

Stop the affected ticket for a canonical contradiction, impossible invariant, cross-Trip weakness, severe privacy/security flaw, destructive migration without recovery, provider privacy incompatibility, material boundary violation, or untrustworthy CI.

Never release with a known cross-Trip authorization vulnerability, severe privacy violation, data corruption/loss path, broken migration, inability to restore required backups, broken critical core flow, exploitable Critical/High dependency without mitigation, unenforceable AI privacy policy, exposed secret, unresolved P1, or accessibility failure blocking a core journey.

## Human-Only Checkpoints

Implementation proceeds with fixtures until the following are supplied or authorized:

1. Google Cloud project, enabled Maps/Places/Routes APIs plus optional contextual Weather capability, billing, restricted browser key, and restricted server key.
2. Google OAuth credentials, authorized origins/redirects, and consent configuration.
3. Transactional email provider/domain for Magic Link delivery.
4. OpenRouter production key and verified approved ZDR/no-logging/no-data-collection endpoint allowlist.
5. Railway project/services, PostgreSQL 18, domains/DNS, secrets, budgets, and deploy authorization.
6. Sentry projects and alert destinations for web/API/worker.
7. Railway backup/PITR activation and encrypted external backup destination.
8. Production provider quotas/billing alerts and operator alert destinations.
9. Real mobile/browser/VoiceOver dogfood and the milestone dogfood scenarios.
10. A full restore drill in an authorized production-like environment.
11. Manual release smoke for keyboard-only use, VoiceOver with Safari, mobile Safari, Android Chrome, 200% zoom, 320px reflow, reduced motion, and confirmation of zero known Critical/Serious automated violations in critical flows.

These checkpoints distinguish **implementation complete** from **external production provisioning complete**.

## Canonical Sources

- `AGENTS.md`, `CONTEXT.md`, `PRODUCT.md`, `DOMAIN.md`, `ARCHITECTURE.md`, `DESIGN.md`, `INTEGRATIONS.md`, `NFR.md`, `IMPLEMENTATION.md`.
- `docs/product/Official_Product_Definition.md`.
- `docs/product/Brand_Definition.md` (visual/product history only; current category wording supersedes “Copilot”).
- `docs/product/V1_Product_Definition.md`.
- `docs/product/Product_Evolution_Roadmap.md`.
- `docs/ux/User_Journey_UX.md`.
- `docs/domain/Domain_Model.md`.
- `docs/architecture/Tech_Stack_Architecture.md`.
- `docs/design/Design_System_UI_Specification.md`.
- `docs/integrations/AI_Maps_Location_Integrations.md`.
- `docs/nfr/Non_Functional_Requirements.md`.
- `docs/implementation/Implementation_Strategy.md`.

## Further Notes

- The eight product journeys are the release-level acceptance seams; UX subdivisions support them without becoming extra V1 scope.
- `Planning` remains a valid derived Trip phase despite one shortened UX lifecycle list.
- “Event log” in one Undo example means immutable audit history, not Event Sourcing.
- Provider/model availability is operationally verified at provisioning time; adapters and fixtures must not assume credentials.
- Closed Alpha readiness requires local/CI correctness plus external provisioning, dogfood, accessibility smoke, provider-policy verification, and a real restore drill.
