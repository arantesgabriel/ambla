# 12 — Complete Guest → Registered journey

**Blocked by:** 09 — Resume additional-Trip intent after registration; 11 — Reconcile participant collisions with provenance  
**Status:** done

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

- [x] Google and Magic Link both produce the same identity-wide upgrade semantics.
- [x] URL, Trip, draft, action and applicable onboarding survive.
- [x] Guest cookie is expired and all sessions revoked after commit.
- [x] Concurrent callbacks/tabs create no duplicate Trip/User/participant/upgrade.
- [x] Failed upgrade leaves the Guest experience intact and retryable.

**Rollback / rollout:** Keep journey behind feature flag and legacy adapters. Disable callbacks to new
upgrade on rollback; never attempt destructive reversal of successfully upgraded identities.

**Definition of Done:** Complete gated journey and all provider/concurrency tests green; contracts,
observability/docs, lint/typecheck/build, accessibility and security review complete.

**Status:** done

**Implementation evidence (2026-08-24):** Added the feature-gated
`POST /v1/identity/upgrade` orchestration used after either Google or Magic Link authentication.
It requires simultaneous User and Guest possession proofs, delegates domain conversion to
`IdentityUpgrade`, expires the Guest cookie only after commit, emits safe provider/outcome telemetry,
and retains the legacy per-Trip claim adapter while the flag is disabled. IdentityUpgrade now consumes
the browser-bound additional-Trip EntryIntent and creates its Registered Trip inside the same
serializable transaction, storing the stable continuation in the immutable upgrade result. Replays can
use the revoked session only as an upgrade-result possession proof; it remains invalid for ordinary
Guest authorization. The login continuation consumes the stable destination, clears browser draft and
legacy claim state only after success, refreshes ExperienceContext, and displays a retryable accessible
error without navigating away on failure.

Evidence: application unit 77/77; API boundary 25/25 including Google, Magic Link, post-revocation
replay and cookie failure semantics; web auth 14/14 plus a Chromium exact-resume journey; PostgreSQL IdentityUpgrade 11/11 including
concurrent callbacks, exactly-one EntryIntent/Trip continuation and rollback after a resumed-Trip
failure; repository lint, typecheck, architecture, OpenAPI check and build green. The aggregate web
suite remains affected by the pre-existing Node localStorage runtime warning
(`--localstorage-file` without a valid path); the T12 web seam and build are green.
