# 09 — Resume additional-Trip intent after registration

**Blocked by:** 04 — Recover identity uniformly and sign out Users; 06 — Complete contextual onboarding; 07 — Drive shared surfaces with capabilities  
**Status:** done

**Goal:** Preserve the exact Trip draft, destination, and requested action through the contextual
registration gate triggered by a Guest's additional-Trip attempt.

**Why this ticket exists:** The approved gate must convert at a value boundary without discarding
work or returning to generic Home.

**User-visible behavior:** A Guest fills the next Trip intent, sees a contextual Google/Magic Link
gate, and resumes at the exact stopped point after authentication; cancel returns to existing work.

**Scope:** Durable/integrity-protected EntryIntent; draft/action reference; internal destination
validation; gate UI; both auth initiations; cancellation/reload/retry behavior; feature gating.

**Out of scope:** IdentityUpgrade execution, participant merge, new auth provider, permitting the
second Trip before successful upgrade.

**Dependencies:** Hard: 04, 06, 07. Parallel-safe with 08. Blocks 12.

**Architecture / seams:** ExperiencePolicy produces registration gate; EntryIntent is continuation
data, never authority; ActorContext resolves return; OnboardingPolicy contributes only required delta.

**Existing code likely affected:** web new-Trip page, trip-draft/auth/guest-claim helpers, login page,
layouts; API auth/intent endpoints; contracts; application experience/intent ports; persistence if
server-side intent reference is required.

**Domain invariants:** Existing Guest Trip remains intact; no second Trip before registered policy
allows it; intent cannot grant cross-Trip access; registration is upgrade, not reset.

**Data/schema impact:** Prefer finite-lived opaque server-side intent record when durable state exceeds
safe signed metadata; store no auth secrets; index expiry/idempotency; additive and purgeable.

**API / contract impact:** Create/read/consume safe intent and gate outcome; canonical expired/invalid/
unsafe destination errors; compatibility with Google and Magic Link callbacks.

**Frontend impact:** Accessible modal/page gate, draft preservation, pending/retry/cancel states, exact
navigation, focus restoration, mobile and reduced-motion-safe transitions.

**Security considerations:** Prevent open redirect, tampering, cross-browser replay, cross-Trip
escalation and sensitive draft leakage; never place tokens/private draft in logs or callback URL.

**Concurrency / idempotency:** Multiple tabs and callback retries share/consume a stable intent
without duplicating Trip creation; cancellation does not invalidate existing Guest access.

**Observability:** Gate shown/abandoned/auth-started/resumed/expired/invalid by safe intent kind; no
draft, token, email or URL query secrets.

**Tests:** Unit validation/expiry; integration idempotent intent storage; API tamper/open-redirect
negatives; E2E Google/Magic Link stubs, reload, cancel, multiple tabs, exact URL/draft/action.

**Acceptance criteria:**

- [ ] A Guest's second-Trip command is denied server-side and represented as a registration gate.
- [ ] Draft, intended action and safe destination survive both auth methods and reload.
- [ ] Unsafe/tampered/expired intents grant no access and degrade safely.
- [ ] Replayed callback cannot create duplicate Trips.

**Rollback / rollout:** Gate and intent APIs remain disabled until 12; expired records can be safely
cleaned; turning off the flag returns to denial without losing the first Trip.

**Definition of Done:** Behavior/tests/contracts/observability/docs complete; lint/typecheck/build,
accessibility and security checks green; no prior draft/auth regression.

**Implementation evidence (2026-08-24):** Added a finite, opaque, server-side EntryIntent bound to
the active Guest browser credential, with a Prisma upsert store and additive migration. The API
preserves, restores and cancels the additional-Trip draft through canonical Problem Details while
rejecting unsafe destinations and manual second-Trip bypasses. The shared New Trip surface persists
the intent before exposing Google or Magic Link, restores it after reload/authentication, and keeps
the feature dark outside its gate. Application/API/web/database suites, PostgreSQL migration and
store integration, Chromium auth journeys, OpenAPI, lint, typecheck and builds are green. Atomic
consumption and exactly-once Trip creation remain explicitly owned by T12 after IdentityUpgrade.

**Status:** done
