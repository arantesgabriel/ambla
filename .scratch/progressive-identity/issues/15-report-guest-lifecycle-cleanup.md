# 15 — Report Guest lifecycle cleanup candidates

**Blocked by:** 05 — Persist the first Trip as Guest; 14 — Recover GuestIdentity securely  
**Status:** ready-for-agent

**Goal:** Calculate GuestSession expiry, 90-day recovery, 30-day soft-expiry, and cleanup eligibility,
then run scheduled cleanup strictly in report-only mode.

**Why this ticket exists:** Credentials, identity, Trip recoverability, and historical-content
retention are separate; current workers do not manage Guest orphan lifecycle. Destructive cleanup is
explicitly unsafe as a first release.

**User-visible behavior:** Guests receive deterministic expiry/recovery semantics; no data is silently
purged during this ticket. Operators can review exactly what future cleanup would affect.

**Scope:** Lifecycle calculations/states; bounded GuestSession refresh without Trip history; expiry and
soft-expiry facts; report-only pg-boss job; candidate classification; historical-content preservation;
metrics/alerts/runbook and recovery rehearsal.

**Out of scope:** Material purge/anonymization, resetting quota before irrecoverability, deleting
another owner's historical contributions, Registered User privacy purge changes.

**Dependencies:** Hard: 05 and 14. Parallel-safe with 12 after persistence boundaries settle. Blocks 16.

**Architecture / seams:** Pure lifecycle policy; application cleanup query/port; PostgreSQL adapter;
worker performs expensive scheduled work; no Trip command/history for technical activity.

**Existing code likely affected:** Guest session/identity domain models; application workspace/lifecycle;
Prisma schema/repository; worker index and pg-boss infrastructure; config/observability/runbooks/tests.

**Domain invariants:** Idle 30d and absolute 90d credentials; after last valid session, 90d recovery +
30d soft-expiry; states/admin phases do not free slot; claimed data follows User retention; required
shared history is preserved/anonymizable, not broken.

**Data/schema impact:** Explicit lifecycle timestamps/status facts and indexes for bounded batches;
nullable/backfilled conservatively; no DELETE/irreversible mutation in worker.

**API / contract impact:** ExperienceContext may expose safe recovery/soft-expiry status and deadlines;
no public destructive endpoint.

**Frontend impact:** Safe expired/recovery/soft-expiry messaging where applicable; no false promise that
archive/cancel/PAST frees quota; accessible mobile states.

**Security considerations:** Candidate reports are restricted and contain no raw tokens/private Trip
content; bounded target selection; no broad/unresolved deletion query.

**Concurrency / idempotency:** Repeated jobs yield stable candidate classification; one concurrency;
refresh/expiry races use deterministic timestamps; report cannot mutate eligibility unexpectedly.

**Observability:** Candidate counts by safe class/age, job duration/retry/failure, would-preserve/
would-anonymize counts; alert anomalies; never log secrets, precise private content, prompts or location.

**Tests:** Unit boundary clocks; PostgreSQL expiry/recovery/soft-expiry and claimed/shared-history cases;
worker schedule/idempotency; API projection; E2E expiry/recovery messages.

**Acceptance criteria:**

- [ ] Idle, absolute, recovery and soft-expiry boundaries are independently deterministic.
- [ ] Report-only job performs no purge/anonymization/deletion.
- [ ] Claimed and shared historical data are classified according to spec.
- [ ] Archive/cancel/PAST alone never releases the slot.
- [ ] Repeated reports are stable and privacy-safe.

**Rollback / rollout:** Deploy scheduler disabled, run one-shot/report-only in staging, review outputs,
then schedule. Disabling job leaves data untouched. Material purge requires a future approved ticket.

**Definition of Done:** Policy/schema/report worker implemented; tests/lint/typecheck/build green;
candidate evidence reviewed; telemetry/runbook/docs complete; zero destructive operations.

**Status:** ready-for-agent
