# AMBLA — Product Readiness (Market Quality)

**Status:** in-progress  
**Initiative:** Product Readiness  
**Parent audit:** conversation audit 2026-08-25 (canonical docs vs implemented UI)  
**Tracker slug:** `.scratch/product-readiness/`

This file is the **executable handoff**. Another agent should implement from here without inventing a new product. Individual issue files were not published yet; tickets live in this spec until split.

**Do not start implementation unless the human explicitly authorized it in the message that attached this file.**

---

## How to use this file

1. Read, in order: `AGENTS.md`, `CONTEXT.md`, `PRODUCT.md`, `DOMAIN.md`, `ARCHITECTURE.md`, `DESIGN.md`, `INTEGRATIONS.md`, `NFR.md`, `IMPLEMENTATION.md`.
2. Then this spec. Canonical docs win over this spec if they conflict — **stop the affected ticket** and document the conflict.
3. Work **Wave 1 → Wave 6**. Within a wave, work the **frontier**: tickets whose blockers are `done`.
4. One ticket per focused context. TDD. Do not skip tests. Do not expand V1+ / Later scope.
5. Prefer the smallest change that delivers the user outcome. Backend already exists for most pillars; this initiative is **product integrity and perceived quality**, not a rewrite.

### Existing work — do not duplicate

| Work | Location | Rule |
|---|---|---|
| V1 MVP M0–M8 | `.scratch/ambla-v1-mvp/` (all `done`) | Reuse APIs, domain, shells. Do not rebuild Trip, Ambla, Today, Journey. |
| Progressive Identity 01–13, 16 deps | `.scratch/progressive-identity/` | 01–13 `done`. Complete **14**, **15**, then **16** as Wave 1. Do not clone those tickets. |

---

## Problem

Engineering completeness (M0–M8) is not market completeness. A visitor who clicks **Plan a trip** lands in authenticated `GlobalShell` without a clear Actor. Signup is invisible. Guest persist is behind a flag defaulting off while marketing copy promises it. Internal screens are form stacks. Differentials (guest collab, Fixed×Flexible, Today, Ahead-not-nearby, Current × Suggested) exist under the API and are not felt in the first minutes.

## Goal

Make AMBLA trustworthy, understandable, and useful in that order — then intelligent, then operational during travel, then competitively polished.

## Sequence logic (mandatory)

```text
trust → understand → planning value → intelligence/collab → active travel → competitive polish
```

```text
Wave 1 — Product Integrity
Wave 2 — Activation & Onboarding
Wave 3 — Core Trip Experience
Wave 4 — Ambla & Collaboration
Wave 5 — Active Travel
Wave 6 — Competitive Polish
```

Do not start a later wave while Wave 1 integrity is still false (visitor in product chrome, session invisible, Guest copy lying). Parallelism **inside** a wave is allowed when blockers are clear and file overlap is low.

## Non-goals

- Password auth, AI avatar, visible AI credits, background LocationHistory, turn-by-turn GPS.
- OTA checkout, public itinerary social network, comments/votes feed, email import, productivity scores.
- Microservices, Redis, GraphQL, CRDT.
- Rewriting the public landing from scratch (refine trust copy in Wave 6 only).
- Silent V1+ / Later features from `PRODUCT.md`.

## Domain distinctions (never collapse)

```text
User ≠ GuestIdentity ≠ TripParticipant ≠ Visitor
Booking ≠ TripItem
Confirmed ≠ Fixed
Flexible ≠ Unspecified
SmartStopCandidate ≠ RouteStop
TripProposal ≠ official Trip
Provider fact ≠ domain truth
```

Ambla never writes official Trip truth directly. Authorization is server-side.

---

## Frontier (start here when authorized)

Ready immediately (no new-ticket blockers):

- **PI-14**, **PI-15** (`.scratch/progressive-identity/issues/`)

Then **PI-16**, then **PR-06** (needs PR-01, PR-02, PI-16).

---

# Wave 1 — Product Integrity

Visitor / Guest / User · auth boundaries · Progressive Identity · session/account · Settings · Sign out · wordmark/chrome.

## PR-01 — Keep visitors off authenticated product chrome

**Wave:** 1  
**Blocked by:** None  
**Status:** done

**What to build:** `Plan a trip` and first-create draft run in a Focus/public shell. `GlobalShell` destinations Home / Trips / New Trip appear only after a Guest or User Actor exists.

**Acceptance criteria:**

- [x] Visitor clicking Plan a trip never sees authenticated global nav as if they were signed in.
- [x] After Guest persist or registered session, traveler lands in product chrome on the intended Trip surface.
- [x] Direct `/home` and `/trips` for a Visitor do not impersonate a signed-in product; they route or present a public/focus continuation.
- [x] Playwright covers visitor → create surface → still Visitor in chrome.

**Out of scope:** Three create intents (PR-07). Guest flag enablement (PR-06).

---

## PR-02 — Show Visitor, Guest, or User in chrome and sign out from the nav

**Wave:** 1  
**Blocked by:** None  
**Status:** done

**What to build:** Every product shell states who the traveler is. Sign out (User) and sign out of this device (Guest, when Guest sessions exist) live in the chrome, not a floating control.

**Acceptance criteria:**

- [x] Registered User sees a stable identity control and can sign out from it; session ends; `/v1/me` is unauthenticated.
- [x] Guest (when a GuestSession exists) is labeled as guest-in-this-browser, not as a full account, and can sign out this device when that capability is enabled.
- [x] Visitor is not shown a Sign out control.
- [x] Sign-out is keyboard and screen-reader named. No raw tokens in UI or logs.

**Out of scope:** Full Settings page (PR-03). Enabling Progressive Identity flag (PR-06).

---

## PR-03 — Open a basic Account Settings surface

**Wave:** 1  
**Blocked by:** PR-02  
**Status:** done

**What to build:** One Settings destination for account: display name, session clarity, links/actions for privacy inventory / export / delete already on `/privacy`, and sign out. Passwordless only.

**Acceptance criteria:**

- [x] Signed-in User reaches Settings from product chrome and can correct display name, export, and request deletion using existing privacy APIs.
- [x] Guest sees only what ExperiencePolicy allows (no fake User settings).
- [x] Visitor is not given User Settings.
- [x] Destructive delete remains confirmable and matches NFR/LGPD paths.

**Out of scope:** Billing, MFA, password, Guest recovery UI (PI-14).

---

## PR-04 — Make wordmark and shell chrome consistent

**Wave:** 1  
**Blocked by:** None (coordinate with PR-01/PR-02 if touching the same shells)  
**Status:** done

**What to build:** Wordmark `ambla` is readable at compact and desktop sidebar breakpoints. Visitor vs Actor chrome does not look like a placeholder admin.

**Acceptance criteria:**

- [x] Desktop navigation shows `ambla`, not a lone `a`, at the documented compact-desktop width as well as large.
- [x] Public, Focus, Global, Trip, Today, Journey shells share wordmark and density rules from the design spec.
- [x] Responsive checks at 390 and 1280 do not clip identity or sign-out.

**Out of scope:** Wave 6 motion/skeletons (PR-23).

---

## PI-14 — Recover GuestIdentity securely

**Wave:** 1 (existing)  
**Do not rewrite.** Execute `.scratch/progressive-identity/issues/14-recover-guest-identity-securely.md`.

---

## PI-15 — Report Guest lifecycle cleanup

**Wave:** 1 (existing)  
**Do not rewrite.** Execute `.scratch/progressive-identity/issues/15-report-guest-lifecycle-cleanup.md`.  
Blocks PI-16.

---

## PI-16 — Enable Progressive Identity safely

**Wave:** 1 (existing)  
**Do not rewrite.** Execute `.scratch/progressive-identity/issues/16-enable-progressive-identity-safely.md` after its listed blockers including PI-14 and PI-15.

---

## PR-06 — Tell the truth about Guest vs account after Progressive Identity is enabled

**Wave:** 1  
**Blocked by:** PR-01, PR-02, PI-16  
**Status:** ready-for-agent (not ready until blockers are `done`)

**What to build:** Passwordless Google and Magic Link copy that this **creates or continues an account**. Guest persist copy matches the live flag. Visitor→Guest→User preserves TripParticipant and EntryIntent. No marketing lie when Guest create is off.

**Acceptance criteria:**

- [ ] Login/create never looks like a second password product; it states account creation explicitly.
- [ ] If Guest first-Trip persist is on, Continue as guest creates one recoverable Guest Trip and chrome says Guest.
- [ ] If Guest persist is off, CTAs say sign in / create account to save — not “save as guest”.
- [ ] Upgrade Guest→User keeps the same Trip and participant history (IdentityUpgrade).
- [ ] Magic Link anti-enumeration and generic responses remain.

**Out of scope:** Cross-device Guest sync. Nickname-based recovery.

---

# Wave 2 — Activation & Onboarding

3 entry intents · first useful result · progressive onboarding · empty states · contextual Home · basic Share.

## PR-07 — Offer the three create intents before fields

**Wave:** 2  
**Blocked by:** PR-01  
**Status:** ready-for-agent after PR-01

**What to build:** Create flow starts with three **intentions**, not three products: Plan with Ambla; Build it myself; Start from what I already have.

**Acceptance criteria:**

- [ ] Visitor/Actor chooses an intent before a wall of unrelated fields.
- [ ] Dates remain optional. A name (or equivalent) is enough to proceed on Build it myself.
- [ ] Intents are not separate apps or URLs-as-products unless UX requires one create surface with intent state.

**Out of scope:** Generating a full official itinerary (PR-08). Booking import from email.

---

## PR-08 — Turn the chosen intent into a first useful result

**Wave:** 2  
**Blocked by:** PR-07  
**Status:** ready-for-agent after PR-07

**What to build:** After intent, the traveler sees structured value (days/destinations, booking anchors, or a confirmable Ambla understanding) before an empty CRUD workspace. Official Trip still only persists through existing commands; Ambla does not write truth directly.

**Acceptance criteria:**

- [ ] Plan with Ambla: understanding can be confirmed and becomes Trip structure, not only a prose echo of the form.
- [ ] Build it myself: lands on Timeline-ready workspace with a clear first add action (may still be empty, but not a form dump).
- [ ] Start from what I already have: capturing a booking/commitment is the first move and remains a Booking, not a fake TripItem.
- [ ] Useful without AI: Build it myself works if Ambla is unavailable.

**Out of scope:** Inspector layout (PR-12). Autocomplete (PR-14).

---

## PR-09 — Teach with empty states and contextual onboarding

**Wave:** 2  
**Blocked by:** PR-02  
**Status:** ready-for-agent after PR-02

**What to build:** Empty Home, Trips, Itinerary, Ideas, Inbox, Bookings each explain why the surface exists and offer one primary action. Onboarding is in-trip, not a quota/legal modal as the first teacher.

**Acceptance criteria:**

- [ ] No main Trip destination is a blank page with only domain jargon.
- [ ] Guest quota / identity-continuity facts may exist but do not replace “add your first place”.
- [ ] First-run does not request location (Integrations contract).

**Out of scope:** Sample fake persisted trips as if they were the user’s.

---

## PR-10 — Make Home answer what to do now

**Wave:** 2  
**Blocked by:** PR-02  
**Status:** ready-for-agent after PR-02

**What to build:** Home remains contextual, not a dashboard. Priority: active Road Journey → active Today → upcoming → planning → past.

**Acceptance criteria:**

- [ ] Empty, planning, upcoming, active, and past each have a distinct next action.
- [ ] Active Trip CTA opens Today, not itinerary edit, when phase is ACTIVE.
- [ ] No KPI cards, completion percentages, or Privacy as a primary empty-Home CTA.

**Out of scope:** Building Today/Journey features (Wave 5); only routing/context.

---

## PR-11 — Put a copyable Share invite on the Trip chrome

**Wave:** 2  
**Blocked by:** PR-02  
**Status:** ready-for-agent after PR-02

**What to build:** Share is reachable from Trip chrome. Owner gets a copyable invite (link and/or code) with explicit permission default `PARTICIPATE`. Companion joins without an account via existing join.

**Acceptance criteria:**

- [ ] Owner copies an invite without visiting an unlabeled Travelers-only dead end.
- [ ] Guest join with nickname still works. Share link is not identity.
- [ ] Non-owners cannot create share links (server policy).
- [ ] Tokens are not logged. UI does not persist raw tokens in client logs.

**Out of scope:** Full permission matrix UX (PR-19). Activity feed.

---

# Wave 3 — Core Trip Experience

Timeline-first · Map + Timeline · inspector/sheets · places autocomplete · bookings as anchors · Ideas/Inbox simplification.

## PR-12 — Make Timeline the itinerary; edit in inspector or sheets

**Wave:** 3  
**Blocked by:** PR-09  
**Status:** ready-for-agent after PR-09

**What to build:** Itinerary stage is Timeline (rows, not card walls). Add/edit/move live in inspector or sheet. Advanced Ambla controls are not the empty-state chrome.

**Acceptance criteria:**

- [ ] Empty and filled itinerary: Timeline is the primary structure; forms are not a long page above it.
- [ ] Keyboard users move items without drag (existing commands).
- [ ] Free Time remains explicit and legitimate.
- [ ] Trip name stays in TripShell (not replaced by the word “Ideas” on sibling pages — fix those shells in PR-16 if still wrong).

**Out of scope:** Map composition (PR-13). Ambla proposal card (PR-17).

---

## PR-13 — Compose Map + Timeline (desktop simultaneous, mobile map-on-demand)

**Wave:** 3  
**Blocked by:** PR-12  
**Status:** ready-for-agent after PR-12

**What to build:** Desktop: Timeline ~400–520px + map remaining workspace, selection synced. Mobile: Timeline first; Map Mode on demand. Timeline usable if Maps fail.

**Acceptance criteria:**

- [ ] Selecting a Timeline item selects the map marker and the reverse, when coordinates exist.
- [ ] Maps lazy-loaded. No map, itinerary still operable.
- [ ] Provenance of travel estimates remains visible when present.

**Out of scope:** Turn-by-turn. PostGIS.

---

## PR-14 — Autocomplete places while adding a stop

**Wave:** 3  
**Blocked by:** PR-12  
**Status:** ready-for-agent after PR-12

**What to build:** Place search suggests while typing using existing Places port. Manual title still saves if provider degrades.

**Acceptance criteria:**

- [ ] Traveler can pick a suggestion without a separate “Search places” as the only path.
- [ ] Degraded Places: copy explains manual add; TripItem still persists.
- [ ] AMBLA Place identity remains internal; Google IDs stay external references.

**Out of scope:** Nearby search as a product, Search Along Route (Wave 5).

---

## PR-15 — Treat Bookings as visible anchors

**Wave:** 3  
**Blocked by:** PR-12  
**Status:** ready-for-agent after PR-12

**What to build:** Creating/showing a Booking does not collapse it into a TripItem. Overview and Timeline show commitments as anchors. Create-from-booking intent (PR-08) lands here for types beyond a hardcoded flight form.

**Acceptance criteria:**

- [ ] Traveler can add at least flight and lodging (or equivalent) commitments without implying timeline placement changed the reservation.
- [ ] Confirmed Booking is not displayed as automatically Fixed.
- [ ] Overview next-action can point at a missing or unanchored booking when that is the truth.

**Out of scope:** Gmail import, PDF parsing (Later).

---

## PR-16 — Simplify Ideas and Inbox into capture-first surfaces

**Wave:** 3  
**Blocked by:** PR-09  
**Status:** ready-for-agent after PR-09

**What to build:** Ideas = unplaced TripItems. Inbox = paste text/URL, candidate review, accept/dismiss. One capture gesture. TripShell keeps the Trip name.

**Acceptance criteria:**

- [ ] Idea is not a second source of truth.
- [ ] Failed URL extraction keeps the source and allows manual completion.
- [ ] Empty states from PR-09 remain after the simplification.

**Out of scope:** Automatic email ingest.

---

# Wave 4 — Ambla & Collaboration

Contextual Ambla · Current × Suggested · Apply / Adjust / Undo · priorities · permissions · realtime feedback.

## PR-17 — Ask Ambla in context and show Current × Suggested

**Wave:** 4  
**Blocked by:** PR-12  
**Status:** ready-for-agent after PR-12

**What to build:** Ask Ambla is contextual to the current Trip/Day/item. Proposals use Current × Suggested: Why, Kept, Changed, Impact, uncertainty. No neon/avatar. Empty itinerary does not lead with four Ambla job buttons.

**Acceptance criteria:**

- [ ] Answer/Insight/Suggestion/Proposed Change remain distinct in the UI.
- [ ] Official Trip unchanged until Apply.
- [ ] Unavailable Ambla: manual planning continues with honest copy.
- [ ] Privacy: fail closed if ZDR/allowlist cannot be enforced; no raw prompt logging.

**Out of scope:** Wiring Adjust/Undo (PR-18).

---

## PR-18 — Apply, Adjust, and Undo from the proposal

**Wave:** 4  
**Blocked by:** PR-17  
**Status:** ready-for-agent after PR-17

**What to build:** Apply confirms; Adjust is reachable or omitted (do not show a dead control); Undo after Apply uses ChangeRecord / existing undo endpoint — not chat reconstruction. Stale proposals follow TripRevision.

**Acceptance criteria:**

- [ ] Apply updates official Trip and records ChangeRecord.
- [ ] Undo reverses the applied proposal from the UI.
- [ ] Stale proposal cannot overwrite a newer revision.
- [ ] Adjust either works or is absent.

**Out of scope:** Full comment threads on proposals.

---

## PR-19 — Show who wants what, with permission-aware actions

**Wave:** 4  
**Blocked by:** PR-11, PR-12  
**Status:** ready-for-agent after PR-11 and PR-12

**What to build:** Per-participant Must-see / Interested / If there's time on items. Group projection does not erase individuals. VIEW / PARTICIPATE / EDIT hide or disable mutations the policy forbids; server still enforces.

**Acceptance criteria:**

- [ ] Two people can set different priorities on the same item and both remain visible.
- [ ] VIEW cannot mutate official plan.
- [ ] PARTICIPATE can suggest/prioritize without Edit.
- [ ] Color is never the only encoding of priority or permission.

**Out of scope:** Voting system, activity feed (V1 non-goals).

---

## PR-20 — Show that someone else changed the Trip

**Wave:** 4  
**Blocked by:** PR-11  
**Status:** ready-for-agent after PR-11

**What to build:** Existing REST + NOTIFY + WebSocket path surfaces a human “trip updated” (or equivalent) and refresh of current state. WebSocket is not a command bus. No CRDT.

**Acceptance criteria:**

- [ ] Second participant’s committed edit becomes visible without pretending WS is source of truth.
- [ ] Stale write still rejected via TripRevision.
- [ ] No full presence avatars required.

**Out of scope:** Live cursors.

---

# Wave 5 — Active Travel

Today · location · Directions · Road Journey · Smart Stops · Ahead, not nearby.

Reuse M6/M7 APIs. This wave is **discoverability and product-grade UX**, not a second Journey stack.

## PR-21 — Open Today as the active-day product, with location and Directions

**Wave:** 5  
**Blocked by:** PR-10  
**Status:** ready-for-agent after PR-10

**What to build:** Home/Overview/Trip chrome open Today when the Trip is active. Hierarchy Now → Next → Important Change → Rest of Day. Foreground location only, consented, ephemeral. Directions hand off to external maps. Low-attention chrome.

**Acceptance criteria:**

- [ ] Today is reachable without knowing a raw URL.
- [ ] Location denied: Today still works from saved plan.
- [ ] Location is not stored as LocationHistory.
- [ ] Directions open Apple/Google Maps (or equivalent) with addresses from the plan.

**Out of scope:** Background tracking. Auto-complete activity by geofence.

---

## PR-22 — Run Road Journey as ahead-not-nearby, including Smart Stops

**Wave:** 5  
**Blocked by:** PR-13, PR-10  
**Status:** ready-for-agent after PR-13 and PR-10

**What to build:** Journey entry from contextual Home/Overview/itinerary when a road leg exists or is created. Distinct driving time vs journey time vs arrival. SmartStopCandidate ≠ RouteStop. Ranking: time ahead, detour, fit, open/status, price, rating last. Accept → preview → RouteStop.

**Acceptance criteria:**

- [ ] Traveler can create/open a Road Journey from the product, not only a pair of raw selects as the only metaphor.
- [ ] Candidates are labeled provisional until accepted.
- [ ] Routes/Places down: existing plan remains readable.
- [ ] Copy and ranking insist on ahead, not nearby.

**Out of scope:** CarPlay, EV advanced, overnight journey planning.

---

# Wave 6 — Competitive Polish

Motion · skeletons · microinteractions · visual refinement · trust/social-proof · responsive · remaining polish.

## PR-23 — Add skeletons, motion, and microinteractions on live surfaces

**Wave:** 6  
**Blocked by:** PR-12, PR-10  
**Status:** ready-for-agent after PR-12 and PR-10

**What to build:** Loading states for Home, Trip, Timeline, Today. Motion only functional (spec durations; `prefers-reduced-motion`). Sheets/dialogs/hover/focus already in the design system applied consistently.

**Acceptance criteria:**

- [ ] Primary surfaces do not flash empty copy then jump with no loading treatment.
- [ ] Reduced motion disables non-essential animation.
- [ ] No decorative AI glow/sparkle.

**Out of scope:** Rebrand, illustration system, marketing site rewrite.

---

## PR-24 — Closed Alpha trust surfaces and remaining visual/responsive polish

**Wave:** 6  
**Blocked by:** PR-03, PR-23  
**Status:** ready-for-agent after PR-03 and PR-23

**What to build:** Public surfaces state Closed Alpha, private-by-default, no visible AI credits, free during alpha if that is the commercial truth. Remaining hierarchy, spacing, and breakpoint polish on shells already made real in Waves 1–5.

**Acceptance criteria:**

- [ ] A new visitor can see this is invited/alpha and private without a fake testimonial farm if none exist.
- [ ] Documented breakpoints 390 and 1280 do not break Wave 1–5 journeys.
- [ ] No dashboarditis or travel-cliché branding.

**Out of scope:** Paid pricing page beyond honest alpha copy. App Store native apps.

---

## Dependency graph (new tickets)

```text
PR-01 ─────────────────────────────► PR-07 ► PR-08
PR-02 ► PR-03
PR-02 ► PR-09
PR-02 ► PR-10 ► PR-21
PR-02 ► PR-11 ► PR-19
         PR-11 ► PR-20
PR-04  (parallel Wave 1)
PI-14 ► PI-15 ▷ PI-16 ► PR-06
PR-01 + PR-02 + PI-16 ► PR-06

PR-09 ► PR-12 ► PR-13 ► PR-22
         PR-12 ► PR-14
         PR-12 ► PR-15
         PR-12 ► PR-17 ► PR-18
         PR-12 ► PR-19
PR-09 ► PR-16
PR-10 ► PR-22
PR-12 + PR-10 ► PR-23
PR-03 + PR-23 ► PR-24
```

`▷` = existing Progressive Identity tickets.

---

## Implementation rules for the executing agent

- Vertical slice per ticket: UI + any API/contract gaps + tests. Most tickets are UI on existing Fastify routes.
- Prefactor only when it unblocks the slice; no repo-wide CSS rewrite as Wave 1.
- `packages/domain` stays free of Next/Prisma/Better Auth/Google/OpenRouter.
- Do not log share tokens, GuestSession, Magic Link, booking codes, precise location, full AI prompts.
- After each ticket: lint, typecheck, relevant unit/integration/Playwright, then mark **Status:** `done` in this file (and in PI issue files when those complete).
- Commit only if the human asked for commits.

## Definition of done (every ticket)

Applicable: acceptance criteria, tests, a11y for the journey, no silent scope expansion, architecture boundaries, privacy, code review if the environment requires it.

A prettier screen without the user outcome is not done.

---

## Ticket index

| ID | Title | Wave | Blocked by |
|---|---|---|---|
| PR-01 | Keep visitors off authenticated product chrome | 1 | — |
| PR-02 | Session identity + sign out in nav | 1 | — |
| PR-03 | Basic Account Settings | 1 | PR-02 |
| PR-04 | Wordmark and shell chrome | 1 | — |
| PI-14 | Recover GuestIdentity securely | 1 | (see PI file) |
| PI-15 | Report Guest lifecycle cleanup | 1 | (see PI file) |
| PI-16 | Enable Progressive Identity safely | 1 | (see PI file) |
| PR-06 | Honest Guest vs account after PI enable | 1 | PR-01, PR-02, PI-16 |
| PR-07 | Three create intents | 2 | PR-01 |
| PR-08 | First useful result | 2 | PR-07 |
| PR-09 | Empty states + contextual onboarding | 2 | PR-02 |
| PR-10 | Contextual Home | 2 | PR-02 |
| PR-11 | Copyable Share on Trip chrome | 2 | PR-02 |
| PR-12 | Timeline-first + inspector | 3 | PR-09 |
| PR-13 | Map + Timeline composition | 3 | PR-12 |
| PR-14 | Places autocomplete | 3 | PR-12 |
| PR-15 | Bookings as anchors | 3 | PR-12 |
| PR-16 | Ideas / Inbox capture-first | 3 | PR-09 |
| PR-17 | Contextual Ambla + Current × Suggested | 4 | PR-12 |
| PR-18 | Apply / Adjust / Undo | 4 | PR-17 |
| PR-19 | Priorities + permission-aware UI | 4 | PR-11, PR-12 |
| PR-20 | Realtime collaboration feedback | 4 | PR-11 |
| PR-21 | Today + location + Directions | 5 | PR-10 |
| PR-22 | Road Journey + Smart Stops ahead | 5 | PR-13, PR-10 |
| PR-23 | Skeletons, motion, microinteractions | 6 | PR-12, PR-10 |
| PR-24 | Trust surfaces + remaining polish | 6 | PR-03, PR-23 |
