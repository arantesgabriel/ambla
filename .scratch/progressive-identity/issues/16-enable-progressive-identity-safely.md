# 16 — Enable Progressive Identity safely

**Blocked by:** 02 — Harden passwordless ingress and client IP; 04 — Recover identity uniformly and sign out Users; 06 — Complete contextual onboarding; 07 — Drive shared surfaces with capabilities; 08 — Accept invitations across Guest Trips; 12 — Complete Guest → Registered journey; 13 — Sign out the current Guest device; 14 — Recover GuestIdentity securely; 15 — Report Guest lifecycle cleanup candidates  
**Status:** ready-for-agent

**Goal:** Migrate compatible callers/data, prove every critical journey and security gate, and enable
`Landing → Guest → Trip → registration → Registered User` for real users under controlled rollout.

**Why this ticket exists:** Code existence is not production readiness. This is the sole enablement
point after blockers, prerequisites, compatibility, lifecycle and end-to-end evidence converge.

**User-visible behavior:** Progressive Identity becomes available as one coherent, accessible journey
with safe degradation, exact context preservation, collaboration and recovery.

**Scope:** Expand/migrate/contract validation; legacy Guest/claim/`/v1/me` adapters and caller migration;
ambiguous legacy-data report; full E2E/security/accessibility/performance suite; real Google/Magic Link
smoke checkpoint; feature flag rollout; dashboards/alerts/runbooks/rollback rehearsal.

**Out of scope:** Destructive Guest purge, identity-bound invites, cross-device Guest sync, Better Auth
Anonymous, password/MFA, optional V1+ enhancements, premature compatibility-route removal.

**Dependencies:** Hard: 02, 04, 06, 07, 08, 12, 13, 14, 15. This ticket is not parallelizable with
unresolved identity/auth/schema changes.

**Architecture / seams:** Validate ActorContext, ExperienceContext, ExperiencePolicy, TripPolicy,
OnboardingPolicy, InvitationAcceptance and IdentityUpgrade as the only approved sources/boundaries.

**Existing code likely affected:** Feature configuration; migration/backfill utilities; compatibility
adapters/callers across API/contracts/web; full-stack Playwright/release tests; observability,
deployment and runbooks. No new product seam should be invented.

**Domain invariants:** All spec/PI-001–PI-014 invariants; same Trip/context/history; no partial upgrade;
capabilities never authorize; Guest remains distinct; cleanup remains report-only.

**Data/schema impact:** Run restartable backfills and invariant audits; deterministic migration only;
ambiguous legacy Guest identities remain separate and reported; contract removal only with zero usage
and rollback evidence.

**API / contract impact:** New contracts are primary; adapters remain where required. Verify canonical
Problem Details, cookie behavior, route binding, no alternate auth bypass and backward compatibility.

**Frontend impact:** Enable shared shells, onboarding, capability UI, join, conversion, logout and
recovery; validate loading/error/offline states, keyboard/screen reader, canonical breakpoints,
animations and reduced-motion.

**Security considerations:** Complete cross-Trip, replay, CSRF, enumeration, token redaction, proxy/IP,
rate-limit, stale capability and migration isolation audit; validate `AUTH_SECRET` fail-fast and real
provider config without fabricated credentials.

**Concurrency / idempotency:** Run concurrent first-Trip, invitation, onboarding, upgrade, recovery,
logout and cleanup scenarios on real PostgreSQL; no duplicates, partial state, over-quota or double events.

**Observability:** Production-ready dashboards/alerts for identity resolution, quotas, invitation,
upgrade/collision, recovery, lifecycle and auth perimeter; verify telemetry contains no prohibited data.

**Tests:** Full unit/integration/API/E2E matrix from spec section 36; both providers; reload/offline;
multiple tabs/callbacks; all collision variants; retention boundaries; accessibility/performance/build;
staging release smoke and rollback rehearsal.

**Acceptance criteria:**

- [ ] Both named blockers and every prerequisite have objective green evidence.
- [ ] Visitor → Guest → onboarding → first Trip → reload succeeds.
- [ ] Guest capabilities, second-Trip gate, AI/manual behavior and one-person invitation quota hold
  under manual and concurrent requests.
- [ ] Guest joins multiple Trips without losing access.
- [ ] Google and Magic Link preserve URL, Trip, draft, action, onboarding and contributions.
- [ ] Collision/provenance/retry/rollback scenarios pass with no partial upgrade.
- [ ] Guest logout/recovery/lifecycle/report-only cleanup satisfy all boundaries.
- [ ] Migration is restartable with zero unresolved unsafe invariant violations.
- [ ] Security/privacy/accessibility/lint/typecheck/build/release suites pass.
- [ ] Controlled flag rollout and rollback are rehearsed and observable.

**Rollback / rollout:** Start disabled; internal/staging cohort; limited Closed Alpha cohort; monitor
defined thresholds; widen only while healthy. Rollback disables new entry/conversion without deleting
valid Guest or upgraded data. Cleanup stays report-only.

**Definition of Done:** All acceptance evidence attached; full test/check/build matrix green; migrations
and rollback verified; dashboards/runbooks/docs current; real-provider checkpoints recorded; feature
enabled only through approved controlled flag; no known regression or unresolved stop-the-line issue.

**Status:** ready-for-agent
