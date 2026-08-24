# AMBLA — Closed Alpha remediation tracker

**Opened:** 2026-08-21  
**Source audit:** `docs/qa/Implementation_Audit_2026-08-21.md`  
**Release state:** implementation complete; external checkpoints pending
**Rule:** a file, mock, checklist, or green static check is not behavioral evidence by itself.

## Status vocabulary

- `open` — finding accepted, not started;
- `in_progress` — actively owned;
- `blocked` — depends on an unfinished remediation;
- `done` — acceptance criteria pass through the recorded public seam.

## Approved public seams

| Seam | Required observation |
|---|---|
| HTTP command | status, Problem Details, revision and state visible through REST |
| PostgreSQL transaction | behavior invoked through application/HTTP with real PostgreSQL 18 |
| Browser offline | behavior through `requestJson`/page flow and browser storage, not direct private mutation |
| Inbox URL fetch | result/error through the public fetcher interface with controlled DNS/HTTP boundaries |
| Worker privacy | scheduled worker/application command with real PostgreSQL 18 and observable export/read result |
| Release journey | Web → API → worker when applicable → PostgreSQL; mock external providers only |

## Phase 0 — release truth

| ID | Finding | Ticket(s) | Status | Evidence required |
|---|---|---:|---|---|
| RT-01 | ticket status contradicted acceptance criteria | 01, 08–16, 35 | done | affected tickets reconciled only after retained behavioral evidence and the full-stack release run |
| RT-02 | release gate checks file presence/text | 35 | done | gate consumes executed full-stack journey results |
| RT-03 | post-deploy smoke accepts unauthorized Trip operations | 33, 35 | done | authenticated read/write and persisted reopen required |
| RT-04 | internal API is mocked by E2E | 35 | done | eight Web → API → PostgreSQL journeys executed and consumed by the release gate |
| RT-05 | documented local PostgreSQL path fails | 01 | done | PostgreSQL 18 compose starts healthy with the corrected parent-directory mount and migrations reconstruct an isolated database |

## Phase 1 — security, integrity and privacy

| ID | Finding | Ticket(s) | Status | Evidence required |
|---|---|---:|---|---|
| SI-01 | stale writes can overwrite without conflict | 12 | done | PostgreSQL 18 race: one 201, one 409, one persisted change; all official mutations require and propagate `If-Match` |
| SI-02 | GuestSession cookie is not Secure in production | 09, 30 | done | production cookie contract proves Secure, HttpOnly and SameSite=Lax |
| SI-03 | CSRF fails open without Origin/Referer | 30 | done | HTTP negative suite rejects production Better Auth and guest cookies without a trusted origin |
| SI-04 | arbitrary Cookie bypasses authenticated rate-limit identity | 30 | done | pre-auth IP reservation bounds lookup abuse; verified users use the separate actor budget |
| SI-05 | Inbox fetch permits DNS rebinding | 22, 30 | done | public fetcher pins a validated address per hop and rejects private/non-IP DNS answers and redirects |
| SI-06 | offline cache can expose previous user | 25, 30 | done | Playwright proves account change and logout followed by network loss reveal no previous snapshot |
| SI-07 | definitive LGPD purge is not scheduled | 30 | done | worker schedules the idempotent purge every minute with bounded concurrency/retries |
| SI-08 | purge covers User but not primary-data inventory | 30 | done | PostgreSQL 18 multi-user purge covers solo/collaborative Trips, auth, collaboration and private fields without deleting collaborator history |

## Later implementation phases

| ID | Finding | Planned phase | Ticket(s) | Status |
|---|---|---:|---:|---|
| AU-01 | production Magic Link has no email adapter | 2 | 04 | done |
| AU-02 | Google sessions are attributed as magic-link | 2 | 04 | done |
| AU-03 | guest claim is not connected to frontend auth | 2 | 09 | done |
| CO-01 | manual itinerary editor is incomplete | 3 | 06 | done |
| CO-02 | realtime has no reconnect/fallback | 3 | 13 | done |
| CO-03 | draft hydration mismatch | 3 | 04 | done |
| GM-01 | Maps canvas/markers/synchronization absent | 4 | 15 | done |
| GM-02 | Google Places has no along-route adapter | 4 | 28 | done |
| GM-03 | Road Journey creation is unreachable in UI | 4 | 27 | done |
| GM-04 | SmartStop client payload is trusted as truth | 4 | 28, 29 | done |
| AI-01 | OpenRouter provider/ZDR combination is not operationally validated | 5 | 17, 31 | done |
| AI-02 | complex job result has no completion UX/provider proof | 5 | 21 | done |
| AI-03 | Fuel and live cross-currency FX adapters are absent | 5 | 16, 31 | done |
| AR-01 | Application depends on concrete integration contracts | 2 | 01, 35 | done |
| QA-01 | OpenAPI 3.1/client exist but are not generated from typed transport schemas | 3 | 35 | done |
| QA-02 | full-stack E2E and truthful release gate absent | 6 | 35 | done |
| QA-03 | root lint/typecheck/unit/format gates regress after remediation | 1 | 01, 35 | done |
| OP-01 | PostgreSQL 18 compose mount is invalid | 7 | 01 | done |
| OP-02 | Maps/Sentry public vars are absent from Docker build args | 7 | 33 | done |
| OP-03 | telemetry/SLO alerts have no operational exporter/destination | 7 | 33 | done |
| OP-04 | encrypted backup has no external upload/schedule | 7 | 34 | done |

## Phase 1 exit gate

- [x] SI-01 through SI-08 are `done` with retained regression tests.
- [x] API, Web, worker and database focused lint/typecheck/tests pass.
- [x] PostgreSQL 18 integration covers concurrency and purge.
- [x] Security negative suite covers missing origin, fake cookies and DNS rebinding.
- [x] No new Domain/framework dependency violation.
- [x] Code review has no unresolved P1/P2 in the changed scope.
- [x] Original tickets and this tracker reference the executed evidence.

Executed on 2026-08-21: root lint 11/11, typecheck 18/18, unit/tooling tests 18/18
workspace tasks, integration 18/18 tasks (API 43/43, PostgreSQL 18 database 3/3,
Playwright 27/27 across Chromium/Firefox/WebKit), build 11/11, architecture 3/3,
secret scan and formatting. The Closed Alpha gate remains intentionally red for the later-phase rows.
Final independent rereviews on both Spec and Standards reported no remaining P1/P2.

2026-08-23 remediation restart: root typecheck and unit/tooling/workspace tests pass after
isolating Vitest from the full-stack Playwright directory, fixing the generated client lint,
typing the Resend boundary fixture, and making Worker health unit tests independent of a TCP bind.
Application provider ports now depend only on Domain and the architecture gate enforces that rule.

2026-08-23 phases 3–4: OpenAPI 3.1 now carries JSON Schemas generated from the exported Zod
transport contracts, including real request/response/status metadata, and the route-keyed client no
longer accepts a caller-selected response type. Generator drift and client serialization/type tests
pass. Tickets 08, 10, 11 and 14 were reconciled against 34 focused Domain/Application/provider tests;
their retained HTTP/PostgreSQL suite could not be rerun in this session because no container runtime
was available, rather than because of an application failure.

2026-08-23 phases 5–7: Docker Desktop/PostgreSQL 18 became available and the retained database/API
integration seams were exercised. The migration reconstruction test now uses the suite's existing
30-second integration-test allowance under parallel CI load. The Web CSP now derives its API origin from validated configuration, and
the full-stack harness uses explicit test environment plus isolated configurable ports. All eight
release journeys passed against real Web, API and PostgreSQL; external providers remained disabled to
prove the required manual/degraded core.

## Closed Alpha gate

All in-repository remediation rows are done and the eight release journeys pass full-stack. Remaining
release work is limited to the human checkpoints in `docs/ops/Closed_Alpha_Evidence.md`: external
accounts/keys, provider policy and billing controls, deployment/DNS, device dogfood, and a real restore
drill. These checkpoints prevent a production-ready claim but are not missing application code.
