# 12 — Complete Guest → Registered journey

**Blocked by:** 09 — Resume additional-Trip intent after registration; 11 — Reconcile participant collisions with provenance  
**Status:** ready-for-agent

**Goal:** Wire Google and Magic Link completion to IdentityUpgrade and resume the exact Guest context
as a Registered User.

**Why this ticket exists:** The safe transaction and preserved intent become product value only when
both passwordless callbacks consistently invoke them and upgrade the current experience.

**User-visible behavior:** A Guest registers by either method and returns to the same URL, Trip, draft,
and pending action with all participation, history and onboarding preserved—without a reset.

**Scope:** Dual-credential callback orchestration; invoke completed IdentityUpgrade; carry highest
onboarding progress; revoke all Guest sessions and expire cookie; refresh ExperienceContext; consume
EntryIntent exactly once; multiple-tab/retry UI; compatibility path migration.

**Out of scope:** New provider, additional collision rules, recovery credential, public enablement.

**Dependencies:** Hard: 09 and 11. Blocks 16. Not parallel-safe with auth callback/claim changes.

**Architecture / seams:** Better Auth authenticates; ActorContext supplies proofs; IdentityUpgrade owns
domain conversion; EntryIntent owns continuation; no provider hook becomes domain truth.

**Existing code likely affected:** API auth/current user/claim routes; application identity upgrade;
contracts; web login/auth/guest-claim/trip-draft helpers and shells; auth/integration/E2E tests.

**Domain invariants:** Registration removes limit, never replaces Trip; all eligible Trips or none;
same participant except defined collision; Guest origin only in provenance; completion does not grant
unauthorized Trip access.

**Data/schema impact:** Consume upgrade/idempotency/intent/onboarding facts from prior tickets; no
new parallel claim store. Backfill old pending-claim browser state through compatibility adapter.

**API / contract impact:** Stable callback/upgrade outcome; cookie expiration; consumed/expired intent
semantics; legacy claim adapter retained until final contract validation.

**Frontend impact:** Exact resume, one pending state across tabs, retry without duplicate effects,
accessible success/error recovery, mobile and reduced-motion-safe transitions.

**Security considerations:** Simultaneous proofs, CSRF/Origin, safe redirects, token redaction, no claim
from stale/other Guest, no leaking claimed User identity.

**Concurrency / idempotency:** Google/Magic Link duplicate callbacks and tabs converge; EntryIntent is
consumed safely; successful replay restores same destination/result.

**Observability:** Conversion funnel and upgrade result by provider/safe category; replay and resume
failure alerts; no email, tokens, draft, private URLs, prompts or responses.

**Tests:** Integration both providers with multi-Trip/collision outcomes; API cookie/CSRF/replay;
E2E exact URL/Trip/draft/action, callbacks/tabs/failure retry, onboarding preservation.

**Acceptance criteria:**

- [ ] Google and Magic Link both produce the same identity-wide upgrade semantics.
- [ ] URL, Trip, draft, action and applicable onboarding survive.
- [ ] Guest cookie is expired and all sessions revoked after commit.
- [ ] Concurrent callbacks/tabs create no duplicate Trip/User/participant/upgrade.
- [ ] Failed upgrade leaves the Guest experience intact and retryable.

**Rollback / rollout:** Keep journey behind feature flag and legacy adapters. Disable callbacks to new
upgrade on rollback; never attempt destructive reversal of successfully upgraded identities.

**Definition of Done:** Complete gated journey and all provider/concurrency tests green; contracts,
observability/docs, lint/typecheck/build, accessibility and security review complete.

**Status:** ready-for-agent
