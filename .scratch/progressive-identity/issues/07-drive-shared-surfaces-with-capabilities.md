# 07 — Drive shared surfaces with capabilities

**Blocked by:** 05 — Persist the first Trip as Guest  
**Status:** ready-for-agent

**Goal:** Compose ExperiencePolicy with TripPolicy so Guest and User share product surfaces while
product-scope limits are declared and enforced coherently.

**Why this ticket exists:** Trip permissions are sound but product capabilities do not exist, and the
UI does not consistently consume even returned Trip permissions.

**User-visible behavior:** Actions are available, adapted, or explained according to the current
experience: first Trip allowed, second Trip registration-gated, manual planning available, Guest AI
limited invisibly, recovery/sync registered-only.

**Scope:** ExperiencePolicy/CapabilitySnapshot; backend enforcement at applicable commands; typed
contracts; shared shell and key Trip surfaces consume product capabilities plus Trip permissions;
configurable Guest AI allowance with manual degradation.

**Out of scope:** Invitation quota mechanics, gate authentication/resume, visible credits, replacing
TripPolicy, broad UI redesign.

**Dependencies:** Hard: 05. Parallel-safe with 06 and 13; blocks 08 and 09.

**Architecture / seams:** ExperiencePolicy owns product scope; TripPolicy remains sole Trip-scope
authority; backend recomputes on every command; snapshot is advisory.

**Existing code likely affected:** domain policy types; application Trip/AI commands; contracts
TripDetail/client; API routes; product/Trip pages and navigation; config/provider budget tests.

**Domain invariants:** Invited Trips do not consume creation slot; archive/cancel/PAST do not release
it; manual planning works without AI; feature flags/capability UI never authorize.

**Data/schema impact:** Reuse origin/recoverability from 05; add only necessary quota accounting for
AI with privacy-safe aggregation. No provider type in Domain.

**API / contract impact:** ExperienceContext includes reasoned capabilities; commands return stable
403/409/gate Problem Details when stale or denied.

**Frontend impact:** Capability-driven actions/explanations on mobile and desktop; accessible disabled/
gate states; preserve design hierarchy, animations, and reduced motion; no Guest app or AI credits.

**Security considerations:** Manual requests cannot bypass limits; stale positive snapshot denied;
AI input remains data, not authority; no prompt/output logging.

**Concurrency / idempotency:** Quota decisions use authoritative current facts; concurrent expensive
AI or create attempts cannot exceed configured policy.

**Observability:** Capability allow/deny/gate and AI degrade metrics by safe category; no private Trip
content or prompts.

**Tests:** Unit capability matrix; integration policy composition and concurrent quota; API manual
bypass/stale snapshot; E2E shared surfaces, manual planning, invisible AI limit.

**Acceptance criteria:**

- [ ] Guest and User use the same surfaces with different declared product capabilities.
- [ ] Every denied command remains denied when called manually.
- [ ] Invited Trips do not occupy the Guest-created slot.
- [ ] Guest manual planning remains available after AI allowance is unavailable.
- [ ] No visible credit counter exists.

**Rollback / rollout:** Snapshot is additive and UI consumption can be gated. Backend invariants must
remain active once Guest creation is enabled.

**Definition of Done:** Matrix enforced/tested; contracts/UI/telemetry/docs complete; lint, typecheck,
build, accessibility and regression checks green.

**Status:** ready-for-agent
