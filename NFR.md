# AMBLA — Non-functional Requirements Quick Contract

> Operational NFR summary. Canonical source: `docs/nfr/Non_Functional_Requirements.md`.

## Core NFR principle

> **Protect the core Trip first. Enrichment may degrade; confirmed user value must remain usable.**

Architecture evolves from measured evidence.

## Performance

### Core Web Vitals

Field target at p75, mobile and desktop separately:

```text
LCP ≤ 2.5 s
INP ≤ 200 ms
CLS ≤ 0.10
```

### Core API

AMBLA-owned operations without external-provider dependency:

```text
p50 ≤ 150 ms
p95 ≤ 400 ms
p99 ≤ 800 ms
```

Brazil → initial Virginia deployment target after dogfooding:

```text
core API end-to-end p95 ≤ 1,000 ms
```

Diagnose before changing region.

### Provider interaction

Typical interactive provider budget:

```text
attempt timeout ≤ 5 s
overall interactive budget ≤ 8 s
```

No blind mutation retries.

Quick Ambla target when healthy:

```text
useful content or explicit processing state ≤ 2 s p95
overall quick interaction deadline ~20 s
```

Long work becomes explicit async jobs.

### JavaScript directional budgets

```text
Public / Entry routes       ≤ 180 KB gzip
Authenticated standard shell ≤ 250 KB gzip
```

Review meaningful regressions.

Google Maps/heavy capabilities must be lazy.

### DB directional targets

```text
normal indexed query p95 ≤ 100 ms
core transaction p95 ≤ 250 ms
regular >500 ms query → investigate
```

## Accessibility

Baseline:

> **WCAG 2.2 AA**

Critical journeys target zero known automatically detectable Critical/Serious violations.

Manual smoke before meaningful production releases:

- keyboard;
- VoiceOver + Safari;
- mobile Safari;
- Android Chrome;
- 200% zoom;
- 320px reflow;
- reduced motion.

Critical flows include:

- Create Trip;
- guest join;
- Trip navigation;
- Timeline/reorder;
- Booking;
- Ambla proposal / Apply / Undo;
- Today;
- Directions;
- Road Journey;
- Smart Stop;
- sharing/permissions.

## Browser/device support

Support:

```text
Chrome Desktop      latest 2 majors
Edge                latest 2 majors
Firefox             latest 2 majors + ESR
Safari macOS        latest 2 majors
Safari iPhone/iPad  current + previous major
Chrome Android      current + previous major
```

PWA installability is enhancement; core web app must work without installation.

## Security

Engineering baseline:

> applicable **OWASP ASVS 5.0 Level 2** controls.

Registered auth:

```text
Google OAuth
Email Magic Link
```

Guest:

```text
AMBLA GuestSession
```

No password auth in V1.

Magic Link:

- unpredictable;
- single-use;
- expiry ~15 min;
- generic request response;
- securely stored/hashed where persisted.

Sessions:

```text
DB-backed
opaque ID
Secure
HttpOnly
SameSite=Lax
```

Directional lifetime:

```text
idle 30 days
absolute 90 days
```

Authorization is always server-side Trip policy.

Opaque IDs do not replace authorization.

## Share/guest security

Share links:

- high entropy;
- hash at rest;
- revocable;
- optional expiry;
- explicit permission.

Default permission:

> `PARTICIPATE`

GuestSession power derives from TripParticipant permission.

## HTTP security

Production requires appropriate:

- CSRF protection;
- explicit CORS origins;
- HSTS;
- CSP;
- X-Content-Type-Options;
- Referrer-Policy;
- Permissions-Policy.

User URLs fetched server-side require SSRF defenses.

All external/user/provider content is **data, not authority** for AI/tooling.

## Sensitive logs

Never permanently log:

- raw share token;
- GuestSession token;
- Magic Link token;
- booking confirmation codes;
- payment data;
- raw precise location;
- full private AI prompt/output.

## Rate-limit V1 baselines

Configurable defaults:

```text
Public API                 60 req/min/IP
Authenticated core API     300 req/min/user
Magic Link                 5 / 15 min / email
Magic Link IP              30 / hour / IP
Join/share attempts        30 / 10 min / IP
Ask Ambla quick            20 / min / user
Complex Ambla jobs         3 concurrent / user
Foreground location        60 / min / user
WebSocket                  5 simultaneous / user
```

Use 429 + appropriate retry guidance.

No CAPTCHA by default.

## Privacy / LGPD

Principles:

- privacy by design;
- purpose limitation;
- minimization;
- least necessary retention;
- private-first.

Location:

- CurrentPositionContext ephemeral;
- no V1 LocationHistory;
- no silent location sharing/history.

Prefer derived context over raw location where enough.

### AI privacy

Production requires:

```text
prompt logging OFF
OpenRouter input/output data use OFF
provider data collection DENY
Zero Data Retention REQUIRED
provider allowlist REQUIRED
```

If unavailable:

> fail closed.

### Retention

Operational logs default:

```text
30 days
```

Definitive account/personal-data deletion should purge primary data within:

```text
30 days
```

except lawful retention.

Provide operational paths for:

- access;
- correction;
- export;
- deletion.

## Reliability / provider resilience

Core rule:

> **No external provider may make the core Trip unusable.**

Prefer partial value to total failure.

Privacy outranks AI availability.

## Offline

V1 promises:

> **offline read access to previously loaded critical Trip data**

not full offline collaborative editing.

Critical cached areas where practical:

- Trip;
- Itinerary;
- Today;
- Bookings;
- addresses;
- Road Journey essentials.

Do not pretend live traffic/weather/provider data is current when offline.

## Realtime consistency

Official:

```text
REST command
→ PostgreSQL truth
→ NOTIFY
→ WebSocket signal
→ REST/current state
```

TripRevision prevents silent stale overwrites.

No CRDT/Yjs/OT/full offline mutation queue in V1.

## Scale posture

Launch:

> **Closed Alpha / Dogfooding**

Operational planning baseline:

```text
up to ~100 invited users
~25 active/day
~10–20 simultaneous
```

These are validation targets, not caps.

Scale only from measured bottlenecks.

## Cost controls

Use a configurable **hard monthly provider budget**:

```text
<70%  normal
70%   internal alert
85%   critical review
95%   degrade expensive non-critical capabilities
100%  stop new expensive non-critical calls
```

Core saved Trip remains usable.

Invisible fair-use, not visible credits.

Directional internal guardrails:

```text
Quick Ambla: 20/min, ~100/day soft threshold
Complex Ambla: 3 concurrent/user, ~20/day operational baseline
```

Use progressive Google enrichment/Field Masks and cost attribution.

## Recovery

Approved:

```text
RPO ≤ 15 min
RTO ≤ 4 h
```

Production layers:

```text
Railway volume backups
+ Railway PITR
+ daily encrypted portable pg_dump outside Railway
```

Logical retention target:

```text
daily   14 days
weekly   8 weeks
monthly  6 months
```

Restore drill:

```text
quarterly
+ mandatory before first real production launch
```

Do not consider a backup verified until restore succeeds.

## Observability / SLO

Use:

- Railway Metrics;
- Sentry web/api/worker;
- Pino;
- OpenTelemetry-compatible instrumentation;
- AMBLA product/AI metrics.

Core availability SLO:

```text
≥ 99.5% rolling 30 days
```

Critical mutation success:

```text
≥ 99.5%
```

Worker reliability:

```text
≥ 99% successful or known recoverable state
```

Alert strategy:

> **user-impact first**

Closed Alpha:

> no formal 24/7 on-call.

## Release blockers

Hard blockers include:

- cross-Trip authorization vulnerability;
- severe privacy violation;
- known data corruption/loss path;
- broken production migration;
- inability to restore backup before first launch;
- broken critical core flow;
- exploitable Critical/High production dependency without mitigation;
- provider privacy policy not enforceable;
- exposed production secret;
- unresolved P1;
- critical accessibility failure blocking a core journey.

## Release philosophy

```text
PR      → proves technical correctness
Staging → proves integration
Prod    → proves operational safety
```
