# 06 — Complete contextual onboarding

**Blocked by:** 05 — Persist the first Trip as Guest  
**Status:** done

**Goal:** Deliver persistent, contextual, versioned onboarding with EntryIntent-specific deltas.

**Why this ticket exists:** Current guidance is scattered copy with no durable meaning; registration
must preserve applicable progress instead of restarting onboarding.

**User-visible behavior:** Guests receive only the guidance needed for their current journey, can
complete or explicitly continue, and do not repeat common steps on another intent or reload.

**Scope:** OnboardingPolicy registry; progress facts for GuestIdentity/User; ExperienceContext state;
idempotent completion command; contextual web steps for plan-trip and accept-invite; delta semantics.

**Out of scope:** Full product tour, location request, authorization gates, IdentityUpgrade transfer
(wired in 12), future onboarding versions beyond proving delta behavior.

**Dependencies:** Hard: 05. Parallel-safe with 07 and 13.

**Architecture / seams:** Pure OnboardingPolicy plus persistence port; ExperienceContext projection;
visual step state local only.

**Existing code likely affected:** Guest/User domain models; application identity/experience modules;
Prisma schema/repositories; API/contracts; public join/new Trip and product shell UI/tests.

**Domain invariants:** Completion is identity progress, not authority; monotonic version; intent uses
one engine; no location during onboarding; value precedes account.

**Data/schema impact:** Nullable onboardingVersion/onboardingCompletedAt on GuestIdentity and User;
safe absence means incomplete without prematurely blocking legacy flows.

**API / contract impact:** ExperienceContext onboarding projection and idempotent completion command;
invalid future/regressive versions return stable Problem Details.

**Frontend impact:** Contextual accessible guidance, skip/continue semantics, focus management,
mobile layouts, reduced-motion-safe transitions, exact destination resume.

**Security considerations:** Client cannot self-grant capabilities by posting completion; destination
is validated; progress payload contains no authority or secrets.

**Concurrency / idempotency:** Concurrent completion is monotonic and returns highest completed valid
version; retries do not duplicate events.

**Observability:** Required/completed/skipped/delta by version and intent; no private field content.

**Tests:** Unit policy table/version delta; PostgreSQL monotonic concurrency; API validation/replay;
E2E first experience, reload, different intent, accessibility.

**Acceptance criteria:**

- [x] First plan-trip and accept-invite journeys receive their required contextual steps.
- [x] Completion persists across reload and another intent runs only its delta.
- [x] Concurrent/repeated completion is monotonic and stable.
- [x] Onboarding completion grants no Trip permission.

**Rollback / rollout:** Nullable expand and policy flag; disabling presentation keeps stored progress
without blocking product access.

**Definition of Done:** Behavior/tests/migration/contracts/observability/docs complete; lint,
typecheck, build, accessibility, and regressions green.

**Implementation evidence (2026-08-23):** Added a pure versioned `OnboardingPolicy`, canonical
EntryIntent values, monotonic Guest/User progress with completed-intent deltas, ExperienceContext
projection, and an idempotent completion command. The feature-gated shared UI presents only relevant
guidance, moves focus into the dialog, preserves the destination, and never requests location or
changes Trip permission. PostgreSQL Guest concurrency/reload and Registered User persistence pass;
54 Application tests, 78 Domain tests, 48 web tests, Chromium E2E (4/4), OpenAPI/architecture, lint,
typecheck, and production build are green.

**Status:** done
