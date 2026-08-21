# AMBLA — Non-functional Requirements v0.1

**Status:** Approved  
**Phase:** 10 — Non-functional Requirements  
**Product:** AMBLA — Collaborative Travel Companion  
**Version:** v0.1  
**Date:** 2026-08-20

---

# 1. Purpose

This document defines measurable non-functional requirements for AMBLA V1.

It complements, and does not reopen, the approved Product, Brand, V1 Scope, Roadmap, UX, Domain, Integration, Architecture and Design System specifications.

The central NFR principle is:

> **Protect the core Trip first. Enrichment may degrade; confirmed user value must remain usable.**

Architecture changes must be driven by measured evidence, not imagined scale.

---

# 2. Phase 10 contexts

```text
A — Performance & Responsiveness                 ✅
B — Accessibility & Browser/Device Support       ✅
C — Security, Authentication & Abuse Protection  ✅
D — Privacy, LGPD & Data Retention               ✅
E — Reliability & Provider Resilience            ✅
F — Offline, Realtime & Consistency              ✅
G — Scalability, Capacity & Cost Controls        ✅
H — Data Durability, Backup & Recovery           ✅
I — Observability, SLOs & Incident Response      ✅
J — Consolidation & Release Quality Gates        ✅
```

---

# 3. Context A — Performance & Responsiveness

## 3.1 Core Web Vitals

Field target at p75, evaluated separately for mobile and desktop:

```text
LCP ≤ 2.5 s
INP ≤ 200 ms
CLS ≤ 0.10
```

Real-user monitoring is the authoritative source once enough traffic exists.

Synthetic/Lighthouse testing is a development proxy before that.

## 3.2 Core API performance

For AMBLA-owned operations that do not depend on external providers:

```text
p50 ≤ 150 ms
p95 ≤ 400 ms
p99 ≤ 800 ms
```

Measured server-side from API request receipt to response production.

## 3.3 Brazil end-to-end target

Initial production region remains:

> US East / Virginia.

After dogfooding from Brazil:

```text
Core API end-to-end p95 ≤ 1,000 ms
```

If exceeded, diagnose network, frontend, Railway and backend contributions before changing region.

## 3.4 UI feedback

```text
0–300 ms
→ no intrusive loader required

>300 ms
→ local loading feedback

>1 s
→ clearly perceptible operation state

long operation
→ explicit progress/state
```

Network work must not block safe immediate local feedback.

## 3.5 Provider request budgets

Typical interactive provider call:

```text
per-attempt timeout ≤ 5 s
overall interactive budget ≤ 8 s
```

Idempotent queries may receive at most one interactive retry when time budget permits.

No blind retry of mutations.

Respect `Retry-After` for 429 responses when applicable.

## 3.6 Ambla quick operations

Quick Ask Ambla interactions should acknowledge immediately.

When providers are healthy:

```text
first useful content or explicit processing state
≤ 2 s p95 target
```

Overall quick interaction deadline:

```text
~20 s
```

Longer tasks should transition to asynchronous job semantics where appropriate.

## 3.7 Complex Ambla jobs

Complex operations use the worker / pg-boss path.

States:

```text
QUEUED
RUNNING
SUCCEEDED
FAILED
CANCELLED
```

The user may leave the screen without destroying the job.

## 3.8 Initial JavaScript budgets

Directional route budgets:

```text
Public / Entry routes
≤ 180 KB gzip

Authenticated standard shell
≤ 250 KB gzip
```

These budgets exclude lazy feature chunks not required for initial route use.

Budget regression requires explicit review rather than automatic rejection for trivial variance.

## 3.9 Heavy capability isolation

Heavy features must not tax routes that do not use them.

Google Maps must be lazy-loaded only when map presentation is required.

Heavy map, Timeline editing and complex Ambla capabilities should be split by route/feature where practical.

## 3.10 Images and fonts

Requirements:

- responsive image sizing;
- dimensions reserved before load;
- lazy-load below fold;
- modern image formats when supported;
- no unnecessary full-resolution images in list/card UI;
- Instrument Sans should not block useful content;
- avoid loading unnecessary font files/weights.

## 3.11 Map startup

Timeline/data should become usable independently from map initialization.

Map failure must not block itinerary reading.

## 3.12 Today startup

For a previously cached Trip:

```text
critical last-known Today visible
≤ 1 s target
```

Live enrichment may arrive afterward.

## 3.13 Road Journey startup

Existing RoutePlan, planned stops, next known stop and core Trip context should become available before optional:

- traffic refresh;
- Places discovery;
- weather enrichment;
- Ambla reasoning.

## 3.14 Database performance

Directional internal targets:

```text
normal indexed query
p95 ≤ 100 ms

core transaction
p95 ≤ 250 ms
```

Queries regularly exceeding:

```text
500 ms
```

require investigation.

Before increasing DB resources:

1. inspect query;
2. EXPLAIN;
3. indexes;
4. N+1;
5. read model;
6. pooling;
7. only then compute.

## 3.15 Optimistic UI

Use only when:

- conflict risk is low;
- rollback is safe;
- domain truth remains protected.

High-impact structural changes remain validation-first.

---

# 4. Context B — Accessibility & Browser/Device Support

## 4.1 Accessibility baseline

AMBLA V1 targets:

> **WCAG 2.2 AA**

This is a release quality requirement, not merely a design preference.

## 4.2 Supported browsers

Support policy:

> **Latest two stable major versions of major evergreen browsers.**

Official baseline:

```text
Chrome Desktop      latest 2 majors
Edge                latest 2 majors
Firefox             latest 2 majors + ESR
Safari macOS        latest 2 majors
Safari iPhone/iPad  current major + previous
Chrome Android      current major + previous
```

Internet Explorer and unmaintained embedded/legacy browsers are not officially supported.

## 4.3 Progressive Web App

AMBLA must work as a web application first.

PWA installation is progressive enhancement.

Lack of install support must not block core Trip use.

## 4.4 Automated accessibility gate

Relevant PRs:

```text
Chromium
+
automated accessibility scan
+
critical keyboard checks
```

Main/release:

```text
Chromium
Firefox
WebKit
```

Critical journeys target:

> **0 known automatically detectable Critical or Serious accessibility violations.**

Automated testing does not by itself prove WCAG conformance.

## 4.5 Manual accessibility smoke

Before meaningful production releases:

- keyboard only;
- VoiceOver + Safari;
- mobile Safari;
- Android Chrome;
- 200% zoom;
- 320px reflow;
- reduced motion.

## 4.6 Critical accessible flows

Must remain accessible:

- Create Trip;
- Join as guest;
- Trip navigation;
- Timeline;
- Timeline reorder;
- Booking;
- Ambla proposal;
- Apply / Undo;
- Today;
- Directions;
- Road Journey;
- Smart Stop;
- Share / permissions.

## 4.7 Accessibility release blockers

Block release for known:

- keyboard trap;
- critical action unavailable by keyboard;
- broken focus management;
- color-only critical meaning;
- applicable contrast failure;
- unlabeled critical form control;
- drag-only critical operation;
- hover-only critical behavior;
- severe supported Safari/iOS regression;
- Today/Journey unusable with enlarged text.

---

# 5. Context C — Security, Authentication & Abuse Protection

## 5.1 Security baseline

Use applicable controls from:

> **OWASP ASVS 5.0 Level 2**

as an engineering baseline.

Do not claim formal certification unless separately verified.

## 5.2 Authentication

V1 registered authentication:

```text
Google OAuth
Email Magic Link
```

Guest access:

```text
AMBLA GuestSession
```

Not V1:

- password authentication;
- SMS OTP;
- mandatory MFA;
- security questions;
- enterprise SSO.

## 5.3 Magic Link

Requirements:

- cryptographically unpredictable;
- single-use;
- safely stored/hashed if persisted;
- expires after 15 minutes;
- invalidated after use;
- generic request response to reduce account enumeration.

## 5.4 Session

Registered sessions:

```text
server-side / DB-backed
opaque identifier
Secure cookie
HttpOnly
SameSite=Lax
```

Directional lifetime:

```text
idle expiration     30 days
absolute expiration 90 days
```

Sensitive account/security operations may require reauthentication.

## 5.5 GuestSession

Guest tokens must be:

- high entropy;
- stored hashed;
- delivered as Secure/HttpOnly cookies where applicable;
- revocable;
- finite-lived.

Guest power derives only from associated TripParticipant permission.

## 5.6 Authorization

Never trust hidden/disabled UI as authorization.

Every mutation requires server-side authorization through Trip policies.

Possessing an opaque resource ID never grants access by itself.

## 5.7 Share links

Trip Share Links are capabilities to join, not identity.

Requirements:

- high entropy;
- hash at rest;
- revocable;
- optional expiration;
- explicit attached permission.

Default share permission remains:

> `PARTICIPATE`

## 5.8 CSRF and CORS

Cookie-authenticated unsafe requests require CSRF protection.

Production CORS uses explicit origins.

Do not use wildcard credentialed CORS.

## 5.9 Security headers

Production should use appropriate:

- HSTS;
- Content-Security-Policy;
- X-Content-Type-Options;
- Referrer-Policy;
- Permissions-Policy.

Location capability should be restricted to intended origins.

Unused capabilities such as camera/microphone remain disabled until needed.

## 5.10 Input validation

HTTP boundary:

```text
HTTP input
↓
Zod contract
↓
Application
```

Never send unvalidated request bodies directly to persistence.

## 5.11 SSRF protection

Any future server-side fetch of user-supplied URLs must:

- allow only http/https;
- resolve and validate destination;
- reject localhost/private/link-local/internal ranges;
- bound redirects;
- use timeout;
- bound response size.

## 5.12 AI prompt injection boundary

All external/user/provider content is:

> **data, not authority.**

AI cannot override:

- authorization;
- domain invariants;
- security rules;
- system policy.

Ambla continues to propose structured changes; Domain validates; Traveler decides.

## 5.13 Secrets

Never expose server secrets to the browser.

Browser Google credentials must be restricted by API and origin/referrer.

Production secrets remain environment-managed.

## 5.14 Sensitive logging

Never permanently log:

- raw share tokens;
- GuestSession tokens;
- Magic Link tokens;
- booking confirmation codes;
- payment data;
- raw precise location;
- full AI prompts;
- full private AI outputs.

## 5.15 V1 rate-limit baselines

Configurable starting values:

```text
Public API
60 req/min/IP

Authenticated core API
300 req/min/user

Magic Link
5 / 15 min / email
30 / hour / IP

Join/share attempts
30 / 10 min / IP

Ask Ambla quick
20 / min / user

Complex Ambla jobs
3 concurrent / user

Foreground location
60 / min / user

WebSocket
5 simultaneous / user
```

Return `429` with appropriate retry guidance.

## 5.16 CAPTCHA and lockout

No CAPTCHA by default.

Use challenges only for clearly suspicious behavior if needed.

Avoid permanent/simple account lockouts that can be abused for denial of service.

Prefer progressive throttling and temporary cooldowns.

## 5.17 Dependency security

CI/release includes:

- committed lockfile;
- dependency vulnerability scan;
- secret scan.

Known exploitable Critical/High production dependency vulnerabilities are release blockers unless a documented mitigation exists.

---

# 6. Context D — Privacy, LGPD & Data Retention

## 6.1 Principles

Formal NFRs:

- privacy by design;
- purpose limitation;
- data minimization;
- least necessary retention.

Trips remain private-first.

## 6.2 Location

V1 `CurrentPositionContext` remains ephemeral.

No LocationHistory entity in V1.

Current position is not automatically shared with other Trip participants.

No silent location history creation.

## 6.3 Context minimization

Prefer derived context where raw personal data is unnecessary.

Example:

```text
~18 minutes from next stop
```

instead of raw coordinates for model reasoning when coordinates are unnecessary.

## 6.4 AI privacy

Production OpenRouter policy requires:

```text
Prompt logging OFF
OpenRouter input/output data usage OFF
Provider data collection DENY
Zero Data Retention REQUIRED
Provider allowlist REQUIRED
```

If no approved endpoint satisfies policy:

> **fail closed**

Do not silently route to a less private provider.

## 6.5 Logging and AI telemetry

Permanent AI telemetry should prioritize operational metadata:

- provider;
- model;
- capability;
- latency;
- token counts;
- estimated cost;
- validation result;
- error category.

Avoid permanent raw prompts/responses by default.

## 6.6 Retention

Operational logs default to:

```text
30 days
```

subject to future legal/operational review.

Normal Trip deletion may use the approved domain soft-delete semantics when appropriate.

For definitive personal-data/account deletion, primary-data purge should complete:

```text
within 30 days
```

except where lawful retention is required.

## 6.7 Data subject rights

Before production, provide a practical path for:

- access;
- correction;
- export;
- deletion.

Each processing category must have documented:

- purpose;
- legal basis;
- retention rationale.

The operational inventory lives in `docs/privacy/Data_Inventory.md`.

Do not rely on generic consent for everything.

---

# 7. Context E — Reliability & Provider Resilience

## 7.1 Core principle

> **No external provider may make the core Trip unusable.**

Expected degradation:

```text
OpenRouter unavailable
→ manual planning continues

Google Places unavailable
→ manual Trip Items continue

Google Routes unavailable
→ existing plan remains usable

Maps unavailable
→ Timeline remains usable

Location unavailable
→ manual context remains usable

Weather unavailable
→ insight disappears

Fuel unavailable
→ Price unavailable

FX unavailable
→ original currency remains truth
```

## 7.2 Integration resilience

Adapters support as appropriate:

- timeout;
- cancellation;
- bounded retry;
- backoff/jitter;
- error classification;
- provider fallback only between approved endpoints;
- circuit-breaking patterns only when measured failure patterns justify them.

Avoid retry storms.

## 7.3 Partial value

Prefer:

> **partial value over total failure**

Trip, Booking, Itinerary and user-confirmed data must not depend on provider success to exist.

## 7.4 Privacy outranks availability

If no provider endpoint meets privacy policy:

> capability becomes unavailable.

Never degrade privacy to preserve AI availability.

---

# 8. Context F — Offline, Realtime & Consistency

## 8.1 Offline scope

V1 supports:

> **offline read access to previously loaded critical trip data**

V1 does not promise full offline collaborative editing.

Critical cached data should include where practical:

- Trip;
- Itinerary;
- Today;
- Bookings;
- addresses;
- Road Journey essentials.

## 8.2 Offline truthfulness

When offline, clearly indicate that:

- saved data is shown;
- live information may be stale/unavailable.

Do not present traffic/weather/provider observations as current if they cannot refresh.

## 8.3 Realtime architecture

Official pattern:

```text
REST
→ executes commands

PostgreSQL
→ persists truth

NOTIFY
→ signals change

WebSocket
→ notifies clients

REST
→ retrieves current truth
```

PostgreSQL LISTEN/NOTIFY is not an event log.

WebSocket is not a command bus.

## 8.4 Consistency

`TripRevision` protects concurrent writes.

A stale write must not silently overwrite a newer revision.

When conflict occurs:

- preserve local user input where practical;
- explain conflict;
- refresh/review safely.

## 8.5 Explicitly not V1

No:

- CRDT;
- Yjs;
- Operational Transformation;
- multiplayer cursor;
- typing indicator;
- full offline mutation queue;
- complex background synchronization engine.

---

# 9. Context G — Scalability, Capacity & Cost Controls

## 9.1 Launch posture

Approved:

> **Closed Alpha / Dogfooding**

Operational validation baseline:

```text
up to ~100 invited users
~25 active users/day
~10–20 simultaneous users
```

These are planning targets, not hard technical limits.

## 9.2 Scaling rule

Scale from evidence.

Typical investigation triggers:

```text
DB CPU sustained around/above 70%
DB connections around 70% capacity
persistent query p95 degradation
material lock waits
worker activity degrades API
queue delay grows
pg-boss materially contends with app DB
Brazil network latency harms UX
```

Required sequence:

```text
measure
identify bottleneck
optimize existing architecture
scale current resource
only then add infrastructure
```

## 9.3 Hard provider budget

Use configurable monthly provider budget.

Threshold behavior:

```text
<70%
normal

70%
internal alert

85%
critical review

95%
degrade non-critical expensive capabilities

100%
stop new expensive non-critical calls
```

Core saved Trip functionality must remain available.

## 9.4 Degradation order for cost control

Preferred order:

1. reduce background enrichment;
2. reduce speculative AI processing;
3. reduce optional Places enrichment;
4. reduce optional weather/fuel refresh;
5. limit new expensive Ambla operations;
6. preserve manual/core planning.

## 9.5 Invisible fair use

V1 does not expose visible AI credits.

Internal directional guardrails:

```text
Quick Ambla
20 requests/min
100/day/user soft threshold

Complex Ambla
3 concurrent/user
~20/day/user operational baseline
```

Normal users should rarely encounter them.

## 9.6 Configurability

Limits must be configuration-driven, not buried as business constants in code.

Examples:

```text
AI_QUICK_RATE_LIMIT
AI_DAILY_SOFT_LIMIT
AI_COMPLEX_CONCURRENCY
MONTHLY_PROVIDER_BUDGET
PROVIDER_DEGRADE_THRESHOLD
```

## 9.7 Worker concurrency

Start conservatively:

```text
Ambla complex jobs   ~2–4 concurrent
Inbox processing     ~2–4 concurrent
provider enrichment  bounded
```

Increase from queue/CPU/DB/provider evidence.

## 9.8 Queue targets

Closed Alpha directional target:

```text
normal background queue
p95 wait < 10 s
```

If interactive complex jobs frequently wait >30 s due to internal capacity, investigate worker capacity.

## 9.9 Cost attribution

Track variable cost where possible by:

- provider;
- model;
- capability;
- Trip;
- user/actor;
- tokens;
- provider cost;
- latency;
- cache outcome;
- success/failure.

Without storing unnecessary private content.

## 9.10 Economic metrics

Closed Alpha should calculate:

- AI cost / active user;
- AI cost / Trip;
- Google cost / Trip;
- Google cost / active Journey;
- provider cost / active user;
- total variable cost / active user.

## 9.11 Google cost control

Use:

> **progressive enrichment + Field Masks**

Cheap candidate generation/filtering comes before expensive enrichment.

## 9.12 Cache and Redis

Do not introduce Redis merely to have caching.

Start with:

- browser/PWA caching;
- HTTP caching where appropriate;
- PostgreSQL;
- safe local process memory.

Review Redis only when shared cache, distributed rate limiting, queue semantics or measured DB contention justify it.

## 9.13 Environment budgets

Development, Staging and Production receive independent budgets/quotas.

Production budget must not be silently consumed by uncontrolled development/testing.

## 9.14 Kill switches

Expensive capabilities should have lightweight operational gates/configuration, such as:

```text
ENABLE_AMBLA_COMPLEX
ENABLE_SMART_STOP_ENRICHMENT
ENABLE_WEATHER_ENRICHMENT
ENABLE_FUEL_PRICE_ENRICHMENT
```

No managed feature-flag SaaS required in V1.

## 9.15 Closed Alpha → Controlled Beta

Do not promote based on user count alone.

Promotion requires:

- sufficient product stability;
- understood cost/user;
- acceptable critical reliability;
- predictable provider spend;
- security/privacy gates satisfied.

---

# 10. Context H — Data Durability, Backup & Recovery

## 10.1 Approved recovery objectives

```text
RPO ≤ 15 minutes
RTO ≤ 4 hours
```

## 10.2 Backup layers

Production PostgreSQL uses:

```text
Railway volume backups
+
Railway PITR
+
daily portable encrypted pg_dump outside Railway
```

At least one portable copy must survive loss/deletion of the Railway project/volume.

## 10.3 Logical backup retention

Approved directional retention:

```text
daily    14 days
weekly    8 weeks
monthly   6 months
```

## 10.4 Restore safety

Never perform blind destructive restore over the only production database.

PITR should first restore into a sibling/recovery database for validation before cutover.

## 10.5 Restore drills

```text
quarterly
+
mandatory full restore drill before first real production launch
+
additional validation around material persistence strategy changes
```

A backup is not considered verified until a restore succeeds.

## 10.6 Recovery validation

Recovery smoke should verify at least:

- schema/migrations;
- users;
- Trips;
- TripItems;
- Bookings;
- participants;
- TripRevision consistency;
- recent ChangeRecords;
- auth/session expectations;
- worker state where relevant;
- critical application flow.

## 10.7 Disaster coverage

Strategy must cover:

- bad migration;
- accidental deletion/corruption;
- volume failure;
- Railway project loss;
- future provider migration.

No automatic cross-region failover in V1.

## 10.8 Destructive migrations

High-risk irreversible migrations require a valid recovery point before deploy.

Examples:

- DROP TABLE;
- DROP COLUMN;
- large irreversible data transforms.

---

# 11. Context I — Observability, SLOs & Incident Response

## 11.1 Observability stack

Official V1 stack:

```text
Railway Metrics
Sentry
Pino structured logs
OpenTelemetry-compatible backend instrumentation
AMBLA product/AI metrics
Architecture Health
```

No separate enterprise observability platform required during Closed Alpha.

Recommended Sentry projects:

```text
ambla-web
ambla-api
ambla-worker
```

## 11.2 Correlation metadata

Relevant operations should be correlatable with safe metadata such as:

- requestId;
- operationId;
- jobId;
- tripId where appropriate;
- provider;
- capability.

Do not log prohibited sensitive content.

## 11.3 Core availability SLO

Approved internal SLO:

```text
≥ 99.5%
rolling 30 days
```

This is an internal reliability target, not an external SLA.

Availability is based on core user operations, not merely `/health`.

Expected provider degradation does not count as total AMBLA unavailability when core Trip remains usable.

## 11.4 Core API latency SLO

Reuse performance target:

```text
p95 ≤ 400 ms
p99 ≤ 800 ms
```

server-side for core AMBLA-owned P1 operations.

## 11.5 Critical mutation success SLO

For valid core mutations, excluding expected validation/auth/conflict rejection:

```text
≥ 99.5%
rolling 30 days
```

## 11.6 Worker reliability SLO

For jobs under AMBLA control:

```text
≥ 99%
finish successfully
or reach a known recoverable state
```

Expected correctly handled provider outages are classified separately.

## 11.7 Alert posture

Approved:

> **User-impact first**

Immediate alerts focus on meaningful risk such as:

- core 5xx spike;
- DB unavailable;
- API unavailable;
- broad critical auth failure;
- worker queue stuck;
- critical job failure burst;
- provider spend near hard limit;
- backup/restore failure.

Resource anomalies alone may remain dashboard signals until they indicate impact.

## 11.8 Incident response

Closed Alpha:

> **No formal 24/7 on-call. Best-effort incident response.**

Critical incidents still generate immediate notification.

This policy should be reviewed before Controlled Beta/Public Launch.

## 11.9 Severity

```text
P1
core unavailable, data loss/corruption, severe security/privacy incident

P2
critical capability significantly degraded while core remains available

P3
limited issue with workaround

P4
minor bug/observation without relevant operational impact
```

## 11.10 Error budget

For the 99.5% availability SLO:

```text
<50% consumed
normal development

50–80%
investigate trend

>80%
reliability work takes priority over risky feature work

100%
pause risky releases until reliability returns under control
```

---

# 12. Context J — Consolidation & Release Quality Gates

## 12.1 Gate philosophy

AMBLA uses three progressively stronger gates:

```text
PR
→ proves technical correctness

STAGING / MAIN
→ proves system integration

PRODUCTION
→ proves operational safety
```

Do not require every expensive test on every trivial change.

Use risk-relevant gates while preserving mandatory core checks.

## 12.2 Pull Request hard gate

Every code PR must pass:

```text
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
```

Additionally:

```text
dependency vulnerability scan
secret scan
forbidden architecture import checks
```

When DB schema changes:

```text
migration validation required
empty DB reconstruction from migrations required
```

When relevant to changed behavior:

```text
Playwright Chromium smoke
automated accessibility scan
critical keyboard checks
```

Domain/application directional branch-coverage guardrails remain:

```text
packages/domain       ~90%+
packages/application  ~80%+
```

Coverage is a guardrail, not a substitute for meaningful tests.

## 12.3 Architecture boundary gate

Release-blocking forbidden imports must be automated.

`packages/domain` must not import:

- Prisma;
- Fastify;
- Next.js;
- Google SDK;
- OpenRouter SDK;
- Better Auth;
- pg-boss;
- Railway;
- Sentry.

Agent-generated code follows exactly the same boundary rules as human code.

## 12.4 Main / Staging integration gate

Before release candidate promotion:

```text
all PR gates
+
critical Playwright flows
+
Chromium
+
WebKit
+
Firefox where browser-sensitive
+
staging migration validation
+
provider adapter fixtures/mocks
+
AI eval regression suite where AI behavior changed
```

Critical flows include:

- sign in;
- Create Trip;
- Join as guest;
- collaboration;
- Booking;
- Timeline;
- Ambla proposal;
- Apply / Undo;
- Today;
- Road Journey;
- offline critical read;
- share/permissions.

Live Google/OpenRouter smoke tests remain separate, budget-controlled and should not make ordinary PR CI dependent on provider uptime.

## 12.5 AI quality gate

AI changes must not ship solely because schema validation passes.

Relevant changes require eval evidence for:

- structured-output validity;
- hard-constraint compliance;
- correct tool selection;
- unsupported-fact rate;
- proposal usefulness;
- regression vs existing baseline.

Flash → Pro changes remain eval-driven.

## 12.6 Production / Closed Alpha gate

Before first real production launch, all must be true:

### Application

```text
[ ] core PR/Main gates passing
[ ] no known P1 defect
[ ] no unresolved high-risk P2 defect in a core flow
[ ] supported-browser critical smoke passed
[ ] mobile Safari smoke passed
[ ] Android Chrome smoke passed
```

### Accessibility

```text
[ ] critical keyboard workflows verified
[ ] VoiceOver/Safari smoke passed
[ ] no known Critical/Serious automated a11y violation in critical flows
[ ] 320px/reflow smoke passed
[ ] reduced-motion behavior verified
```

### Security

```text
[ ] production CORS allowlist configured
[ ] CSRF protection active
[ ] security headers configured
[ ] secrets isolated/restricted
[ ] share/guest authorization negative tests passing
[ ] rate limits configured
[ ] no known exploitable Critical/High production dependency vulnerability
```

### Privacy

```text
[ ] privacy policy for AI routing enforced
[ ] OpenRouter ZDR/data policy requirements active
[ ] approved provider allowlist active
[ ] raw sensitive data excluded from logs
[ ] deletion/export operational paths defined
```

### Reliability

```text
[ ] /health/live works
[ ] /health/ready works
[ ] degradable external providers are not readiness dependencies
[ ] provider timeout/retry behavior validated
[ ] core Trip works under expected provider failure fixtures
```

### Cost

```text
[ ] production hard provider budget configured
[ ] 70/85/95/100% thresholds operationally defined
[ ] environment-specific provider quotas configured where available
[ ] expensive capability kill switches available
```

### Durability

```text
[ ] PITR enabled
[ ] volume backups configured
[ ] external encrypted daily pg_dump configured
[ ] first full restore drill successfully completed
[ ] RPO/RTO recovery runbook available
```

### Observability

```text
[ ] Railway metrics visible
[ ] Sentry web/api/worker configured
[ ] structured Pino logs available
[ ] critical request/job correlation metadata works
[ ] core availability/error alerts configured
[ ] provider-budget alert configured
[ ] backup failure alert configured
```

## 12.7 Release blockers

Hard production blockers:

- known cross-Trip authorization vulnerability;
- known severe privacy violation;
- known data corruption/loss path;
- broken production migration;
- inability to restore required backup before first launch;
- critical core flow unavailable;
- known exploitable Critical/High production dependency vulnerability without mitigation;
- provider privacy policy not enforceable;
- production secrets exposed;
- P1 unresolved;
- critical accessibility failure that blocks a core journey.

## 12.8 Exception / waiver policy

Not every non-critical regression must block Closed Alpha.

A temporary waiver is allowed only when:

```text
severity is not P1
security/privacy/data-integrity is not compromised
workaround exists or impact is limited
owner is identified
reason is documented
expiry/follow-up is defined
```

Security, privacy, authorization and data-durability critical failures are not normal waiver candidates.

## 12.9 Post-deploy verification

After production deploy, run a concise smoke:

```text
health live/ready
auth
open an existing Trip
core read
one safe core mutation
critical log/Sentry visibility
worker health where changed
provider health only for capabilities touched
```

Do not automatically perform a provider-heavy full Trip build after every deploy.

## 12.10 Rollback philosophy

Application rollback should be simple when code is the problem.

Database rollback must not assume destructive down-migrations.

Preferred schema strategy:

> **backward-compatible / expand-contract where practical.**

If data was corrupted:

- stop harmful writes;
- preserve evidence;
- use validated recovery procedure/PITR where needed.

Do not blindly restore the database for ordinary application bugs.

## 12.11 Release risk classes

For Phase 11 implementation strategy, changes should be classified approximately as:

```text
LOW
docs, isolated styling, non-behavioral refactor

MEDIUM
normal feature/application changes

HIGH
auth, permissions, migrations, AI Apply, realtime consistency,
privacy, backup/recovery, Road Journey critical state
```

Higher-risk changes require the corresponding stronger test/gate set.

## 12.12 Definition of Done for agent-generated work

“Done” means:

```text
implementation complete
tests complete
lint passes
typecheck passes
relevant integration tests pass
E2E when applicable
migration validated when applicable
architecture boundaries respected
security/privacy requirements respected
no silent scope expansion
documentation updated when contract/NFR changes
```

A coding agent may not declare work done merely because the feature renders.

---

# 13. First Closed Alpha release gate

The first real Closed Alpha may begin only after:

```text
[ ] Phase 10 requirements represented in CI/runbooks/config where applicable
[ ] first production restore drill completed
[ ] hard provider budget configured
[ ] AI privacy fail-closed policy verified
[ ] auth/share authorization tests pass
[ ] core provider-degradation behavior verified
[ ] supported mobile browser smoke passes
[ ] critical accessibility smoke passes
[ ] Sentry + Railway observability is live
[ ] production health checks work
[ ] no P1 release blocker exists
```

---

# 14. Phase 10 Definition of Done

Phase 10 is complete because measurable requirements now exist for:

```text
performance                         ✅
accessibility                       ✅
browser/device support              ✅
security/authentication             ✅
rate limiting / abuse protection    ✅
privacy/LGPD                        ✅
data retention                      ✅
provider resilience                 ✅
offline expectations                ✅
realtime / consistency              ✅
scalability assumptions             ✅
capacity                            ✅
cost controls                       ✅
backup/recovery                     ✅
RPO/RTO                             ✅
observability                       ✅
SLOs                                ✅
incident response                   ✅
release quality gates               ✅
```

---

# 15. Final Phase 10 decisions

## Performance

```text
CWV p75
LCP ≤ 2.5 s
INP ≤ 200 ms
CLS ≤ 0.10

Core API
p95 ≤ 400 ms
p99 ≤ 800 ms
```

## Accessibility

> WCAG 2.2 AA

## Browser support

> latest two evergreen major versions, with current/previous mobile platform support.

## Security

> passwordless auth + server-side sessions + explicit Trip authorization + applicable OWASP ASVS 5.0 L2 baseline.

## Privacy

> minimize context; no V1 location history; AI ZDR/provider allowlist/fail-closed privacy.

## Reliability

> core Trip remains useful under degradable provider failure.

## Offline

> critical read access, not full offline collaborative editing.

## Scale posture

> Closed Alpha first.

## Cost posture

> hard monthly provider budget + invisible fair use.

## Recovery

```text
RPO ≤ 15 min
RTO ≤ 4 h
daily external logical backup
quarterly restore drill
```

## Availability SLO

> 99.5% rolling 30 days.

## Alert posture

> user-impact first.

## Incident coverage

> no formal 24/7 on-call during Closed Alpha.

## Release philosophy

> PR proves correctness; staging proves integration; production proves operational safety.

---

# 16. Status

## PHASE 10 — NON-FUNCTIONAL REQUIREMENTS

> **STATUS: COMPLETE**

The next planning phase is:

> **Phase 11 — Implementation Strategy**

Phase 11 must convert the approved product, architecture, design system and NFRs into an executable implementation sequence with:

- repository/bootstrap sequencing;
- vertical slices;
- milestone dependencies;
- design-system implementation order;
- DB migration order;
- provider setup order;
- CI/CD setup order;
- first dogfooding milestone;
- testing per milestone;
- branch/PR strategy where relevant;
- coding-agent checkpoints;
- release criteria;
- explicit prevention of one-shot uncontrolled implementation.

No implementation should begin before the remaining planning phases are completed unless the product strategy is explicitly changed.
