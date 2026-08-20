# AMBLA — Tech Stack & Architecture v0.1

**Status:** Approved  
**Phase:** 8 — Tech Stack & Architecture  
**Product:** AMBLA — Collaborative Travel Companion  
**Version:** v0.1  
**Date:** 2026-08-20

---

# 1. Purpose

This document consolidates the technical architecture and technology-stack decisions for AMBLA V1.

It must be read together with the AMBLA Product Definition, Product Evolution Roadmap, User Journey & UX, Domain Model, and AI/Maps/Location/Integrations specification.

The main architectural principle is:

> **Start simple, preserve boundaries, measure everything, scale only from evidence.**

AMBLA must remain modular without becoming microservice-based, inexpensive to develop and dogfood, ready for future mobile clients, useful without AI, resilient to provider failures, and observable enough to justify future architecture upgrades with data.

---

# 2. Phase 8 Contexts

- **A — Architecture Style & Repository**
- **B — Frontend & Application Runtime**
- **C — Backend, API & Contracts**
- **D — Database, ORM & Persistence**
- **E — Authentication, Authorization & Guest Identity**
- **F — Realtime Collaboration, Jobs & Queues**
- **G — Cache, Storage & Search**
- **H — Infrastructure, Hosting & Deployment**
- **I — Testing, Observability & Developer Experience**
- **J — Architecture Consolidation**

All contexts are considered closed in this version.

---

# 3. Context A — Architecture Style & Repository

## Decision

Use:

> **TypeScript monorepo + Next.js Web + Node.js backend as a Modular Monolith + worker runtime.**

Do not use a Next.js-only backend architecture or microservices in V1.

## High-level structure

```text
ambla/
├── apps/
│   ├── web
│   ├── api
│   └── worker
└── packages/
    ├── domain
    ├── application
    ├── contracts
    ├── database
    ├── integrations
    ├── ui
    ├── config
    └── testing
```

Next.js owns web rendering, routing, SEO, PWA and interactive UI. It does not own core domain rules, background jobs or persistent realtime.

The V1 backend is a Modular Monolith because Trip, Booking, Journey, Participants, Collaboration and Ambla are strongly related domains.

Production runtime:

> **Node.js 24 LTS + TypeScript**

---

# 4. Context B — Frontend & Application Runtime

## Official stack

```text
Next.js 16
React 19.2
App Router
TypeScript
Turbopack
TanStack Query
React state
URL state
Zustand only when justified
PWA
```

## Next.js responsibility

Next.js is the web runtime and presentation framework. Domain mutations go through the standalone AMBLA API. Server Actions are not the main domain API.

## Server Components

Use selectively for root layouts, public pages, SEO, invite entry, server-rendered shell and initial composition.

## Client Components

Expected for Map + Timeline, editing, drag/drop, Today, Road Journey, geolocation, Ambla interaction, optimistic updates, realtime collaboration, bottom sheets and interactive search.

## State ownership

- **Server state:** TanStack Query
- **Navigational state:** URL/search params
- **Local UI state:** React
- **Complex ephemeral cross-component state:** Zustand only when justified

No Redux initially.

## PWA

V1 is:

> **Installable PWA + offline access to previously loaded critical trip data.**

Includes manifest/icons, standalone mode, offline shell, last-known Trip data, Today, Bookings, Itinerary and network awareness.

Does not include full collaborative offline mutation synchronization.

Google Maps should be lazy-loaded only when needed.

React Compiler remains disabled initially and should be enabled only after measurement.

---

# 5. Context C — Backend, API & Contracts

## Official stack

```text
Node.js 24 LTS
TypeScript
Fastify 5
REST / JSON
Zod
OpenAPI 3.1
Generated API client
RFC 9457 Problem Details
```

Fastify is the HTTP runtime only:

```text
HTTP
↓
Validation/Auth
↓
Application
↓
Domain
```

## API style

Use pragmatic REST.

Examples:

```text
GET    /v1/trips/:tripId
POST   /v1/trips
PATCH  /v1/trips/:tripId

POST /v1/trips/:tripId/join
POST /v1/trips/:tripId/ambla/proposals
POST /v1/ambla-proposals/:proposalId/apply
POST /v1/travel-legs/:legId/smart-stops/search
POST /v1/travel-legs/:legId/replan
```

Do not use GraphQL or tRPC as the primary/public API in V1.

## Contracts

`packages/contracts` uses Zod for runtime validation and TypeScript inference. From the transport contracts/routes, generate OpenAPI 3.1 and a typed client.

Never assume:

```text
API DTO = Domain Entity = Prisma Model
```

Use explicit mappers.

## Errors

Use RFC 9457 Problem Details. Frontend behavior relies on stable codes/fields, never parsing human-readable error text.

## Versioning

Use `/v1` from the beginning.

## IDs

Use opaque IDs, with UUIDv7 preferred.

## Date/time

Preserve absolute instants separately from local civil date/time + IANA timezone.

## Money

Transport representation:

```json
{
  "amount": "39.90",
  "currency": "EUR"
}
```

## Concurrency and idempotency

Use:

- `TripRevision`
- ETag / If-Match
- 409 Conflict on stale writes
- `Idempotency-Key` for retry-sensitive commands

REST executes commands. WebSocket communicates changes. SSE/HTTP streaming may support direct Ambla responses.

---

# 6. Context D — Database, ORM & Persistence

## Official stack

```text
PostgreSQL 18
Prisma ORM 7 GA
Prisma Migrate
Repository adapters
```

Principle:

> **PostgreSQL protects persistent structural integrity; Domain protects business rules; Prisma is only the persistence implementation.**

Use repository ports:

```text
Application
↓
Domain
↓
Repository Port
↓
Prisma Repository
↓
PostgreSQL
```

Prisma types must not leak into Domain or HTTP.

## Persistence package

```text
packages/database/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── client/
├── repositories/
├── mappers/
└── transactions/
```

## IDs

Use UUIDv7 for core identities, preferably generated before persistence.

## Money

Persist using PostgreSQL `NUMERIC`, conceptually:

```text
amount NUMERIC(20,6)
currency VARCHAR(3)
```

Never use floating point for money.

Original amounts are never overwritten by FX conversion.

## Time

Use `timestamptz` for absolute instants and local date/time + IANA timezone for civil schedules.

## JSONB

Use selectively for provider metadata, extension data, evidence fragments or diagnostics. Do not store core domain aggregates as giant JSON blobs.

## PostGIS

Not required in V1. Add only when AMBLA itself needs meaningful spatial queries.

## Transactions

Complex mutations are atomic. Never hold a DB transaction open while waiting on Google/OpenRouter.

## Concurrency

Use `Trip.revision` with optimistic concurrency.

## History

Use:

> current relational state + immutable ChangeRecord + TripRevision

Do not implement Event Sourcing.

## Migrations

Use Prisma Migrate and `prisma migrate deploy` in production. Never rely on `db push` in production.

Use expand/contract migrations when required.

Read models/projections are allowed for optimized queries without introducing full CQRS infrastructure.

---

# 7. Context E — Authentication, Authorization & Guest Identity

## Official stack

```text
Better Auth
PostgreSQL
Prisma Adapter

Registered auth V1
├── Google OAuth
└── Email Magic Link

Guest auth
└── AMBLA GuestSession

Authorization
└── AMBLA Domain policies
```

Critical identity distinction:

```text
User
≠
GuestIdentity
≠
TripParticipant
```

Better Auth handles registered-account authentication only. Trip permissions remain Domain concerns.

Auth identity and AMBLA Domain User stay separate:

```text
AuthUser
↓
AMBLA User
↓
TripParticipant
```

## V1 login

- Google OAuth
- Email Magic Link
- no password auth initially

Future: Apple, Passkeys, MFA when justified.

## Sessions

Use DB-backed sessions with secure httpOnly cookies. Do not place changing Trip permissions in JWT/session claims.

## Guest flow

```text
TripShareLink
↓
name/nickname
↓
GuestIdentity
↓
TripParticipant
↓
GuestSession
```

GuestSession uses opaque secure token, hash in DB and secure cookie.

ShareLink is an access mechanism, not identity. Store share tokens only as hashes.

## Permissions

```text
VIEW
PARTICIPATE
EDIT
```

Owner remains a distinct semantic concept.

Default share access:

> **PARTICIPATE**

Centralize authorization through policies such as:

```text
TripPolicy.canView()
TripPolicy.canParticipate()
TripPolicy.canEdit()
TripPolicy.canManageSharing()
TripPolicy.canManageParticipant()
```

## Guest claim

When a guest creates/signs into an account, preserve the same `TripParticipant`. Existing priorities, suggestions and contributions remain linked without migration.

Do not model Trips as Better Auth Organizations.

Rate-limit auth, Magic Link and join flows.

---

# 8. Context F — Realtime Collaboration, Jobs & Queues

## Official stack

```text
Realtime
├── @fastify/websocket
└── PostgreSQL LISTEN / NOTIFY

Async jobs
├── pg-boss
└── apps/worker

Streaming
└── SSE / HTTP streaming where useful
```

No Redis in V1.

Principle:

> **Realtime communicates changes. REST executes changes. Jobs execute asynchronous work.**

## WebSocket

Use for events such as:

- trip.updated
- booking.updated
- participant.joined
- journey.updated
- ambla.proposal_ready

WebSocket is not the primary command API.

## LISTEN / NOTIFY

Use PostgreSQL for lightweight cross-instance signaling. Payloads contain small IDs/revisions, not full domain objects.

It is ephemeral signaling, not a durable event log. Reconnect recovers current state through REST/revision.

V1 does not require CRDT, OT, Yjs, cursor sharing, typing indicators or full presence.

## Jobs

Use pg-boss for retries, backoff, DLQ, scheduling, priorities, concurrency and rate control.

Good async candidates:

- Build full trip with Ambla
- large itinerary review
- complex replan
- bulk Inbox processing
- provider enrichment
- notifications
- future imports

Job payloads remain small and reference IDs rather than embedding full Trip context.

Handlers must be idempotent.

Long operations may expose:

```text
QUEUED
RUNNING
SUCCEEDED
FAILED
CANCELLED
```

Quick Ask Ambla interactions can stream directly over HTTP/SSE.

Redis/BullMQ remain future options only if PostgreSQL-first infrastructure becomes a measured bottleneck.

---

# 9. Context G — Cache, Storage & Search

## V1 decision

```text
CACHE
→ Browser/PWA
→ small in-memory cache when useful
→ PostgreSQL observations when appropriate

SEARCH
→ PostgreSQL FTS
→ GIN
→ pg_trgm
→ unaccent

OBJECT STORAGE
→ NOT IMPLEMENTED V1

VECTOR DB
→ NOT IMPLEMENTED V1

REDIS
→ NOT IMPLEMENTED V1

ELASTICSEARCH
→ NOT IMPLEMENTED V1
```

## Cache

Do not create an opaque generic cache that becomes an accidental source of truth.

External observations preserve source, observedAt, confidence and freshness.

Browser/PWA cache is used for UX and offline critical Trip snapshots.

Small in-memory cache is allowed where correctness does not depend on cross-instance consistency.

Private collaborative resources should prefer ETag/revision and conservative caching.

## Object storage

Not required in V1 because no current V1 capability requires binary files.

Introduce only when a binary feature enters scope, such as:

- booking PDF
- screenshot
- receipt
- image
- attachment
- imported document

Future extension:

```text
ObjectStorageProvider
↓
S3CompatibleObjectStorageAdapter
↓
Cloudflare R2 candidate
```

No bucket/adapter is required in V1 foundation.

## Internal search

Use PostgreSQL FTS for AMBLA-owned Trip search.

Use:

- `tsvector`
- `tsquery`
- GIN
- `pg_trgm`
- `unaccent`

Trip-level search comes first.

No Elasticsearch/OpenSearch/Meilisearch/Algolia in V1.

## Vector search

Not required.

Ambla uses:

```text
EffectiveTravelContext
+
Context Assembler
```

instead of embeddings over the Trip itself.

---

# 10. Context H — Infrastructure, Hosting & Deployment

## Official strategy

Use:

> **Railway-first infrastructure, starting with Free where practical.**

Logical codebase:

```text
apps/web
apps/api
apps/worker
postgres
```

Free-tier deployment may combine API and worker runtime:

```text
RAILWAY FREE

Service 1
└── web

Service 2
├── api
└── worker runtime

Service 3
└── PostgreSQL
```

The codebase remains logically split; only deployment is combined.

## Evolution ladder

### Level 0 — Local development

```text
Next.js
Fastify
Worker
PostgreSQL Docker
```

### Level 1 — Dogfooding

```text
Railway Free
web
api + worker
postgres
```

### Level 2 — Small production

```text
Railway Hobby
web
api
worker
postgres
```

### Level 3 — Growing product

Potential:

- API replicas
- worker replicas
- larger PostgreSQL

### Level 4 — Proven bottleneck

Only then evaluate:

- Redis
- BullMQ
- dedicated realtime/cache
- different hosting
- read replicas

## Region

Initial region:

> **US East / Virginia**

Keep web, API, worker and DB together.

No multi-region in V1.

## Build/deploy

Use explicit Dockerfiles with Node.js 24 LTS.

Next.js should use standalone output.

Infrastructure configuration should be versioned where practical through Railway Config-as-Code.

## CI/CD

```text
Pull Request
↓
GitHub Actions
↓
lint / typecheck / tests / build
↓
merge main
↓
Wait for CI
↓
Railway deploy
```

GitHub Actions is the quality gate. Railway is the deployment platform.

Use selective monorepo deploy/watch paths.

## Migrations

`apps/api` is the single migration owner and runs:

```text
prisma migrate deploy
```

as pre-deploy.

## Healthchecks

Provide:

```text
/health/live
/health/ready
```

Readiness checks core dependencies, especially DB, but not every degradable external provider.

## Secrets

Use protected/sealed production secrets where supported.

Local, Staging and Production are the only required environments.

Persistent staging is sufficient initially; PR environments are optional/selective.

## Backups

Production PostgreSQL should use layered backups/PITR/logical dumps where supported and include periodic restore drills.

## Railway plan progression

Do not upgrade merely because the application is “production.”

Use:

```text
Local
→ Railway Trial/Free
→ Hobby only when evidence requires
→ Pro only when requirements justify
```

---

# 11. Context I — Testing, Observability & Developer Experience

## Official DX stack

```text
pnpm Workspaces
Turborepo
TypeScript strict
ESLint
Prettier
Vitest
Playwright
GitHub Actions
```

Internal workspace packages remain private and are not independently published/versioned in V1.

## TypeScript

Use strict TypeScript. Avoid casual `any`, especially in domain/application/contracts.

## Tests

Use Vitest for:

- domain
- application
- frontend logic
- API
- repository integration
- adapter tests

Every significant Domain invariant should have explicit tests.

Directional coverage targets:

```text
packages/domain
branches ≈ 90%+

packages/application
branches ≈ 80%+
```

Coverage is a guardrail, not a goal.

## Integration tests

Use real PostgreSQL.

Test:

- migrations
- constraints
- transactions
- repositories
- optimistic concurrency
- guest claim
- proposal apply
- critical pg-boss behavior

CI must reconstruct an empty DB using migrations before integration tests.

## Provider tests

Use mocks/fixtures in regular PR CI.

Live Google/OpenRouter smoke tests are separate and budget-controlled.

## E2E

Use Playwright.

PR smoke:

- Chromium
- critical flows

Release/main critical flows:

- Chromium
- WebKit where relevant

Critical flows include create Trip, join as guest, collaboration, Ambla proposal, Today, Road Journey and offline critical data.

## AI evals

Maintain dedicated AMBLA evals.

Track:

- schema validity
- constraint compliance
- tool selection
- unsupported facts
- proposal usefulness
- proposal acceptance
- Flash vs Pro quality delta

---

# 12. Observability Architecture

## Official stack

```text
Infrastructure
→ Railway Metrics

Application
→ Sentry Developer Free
→ Pino structured logs
→ OpenTelemetry-compatible traces/metrics

Product / AI
→ AMBLA-specific metrics

Decision layer
→ Architecture Health System
```

## Railway

Use for:

- CPU
- RAM
- disk
- network
- Railway spend

## Sentry

Use Developer Free initially.

Recommended projects:

- ambla-web
- ambla-api
- ambla-worker

## OpenTelemetry

Backend instrumentation should use OTel-compatible semantics for traces and metrics. No dedicated Collector is required in V1.

Frontend uses Sentry integration rather than custom browser OTel.

## Logging

Use structured JSON logs via Pino/Fastify.

Useful metadata may include:

- requestId
- operationId
- jobId
- provider
- capability
- tripId where appropriate

Never log:

- raw share tokens
- GuestSession tokens
- Magic Link tokens
- booking confirmation codes
- payment data
- raw precise location
- full AI prompts
- full private AI output
- private documents

## Metrics

### API

- requests
- error rate
- p50/p95/p99
- WebSocket connections
- reconnect rate
- concurrency conflicts
- auth failures
- rate-limit hits

### Database

- connection utilization
- query latency
- slow queries
- transaction duration
- lock waits
- DB size

### Worker

- queue depth
- oldest job age
- duration
- success/failure
- retries
- DLQ

### AI

- model
- provider
- capability
- input/output tokens
- estimated cost
- latency
- tools
- tool errors
- schema validity
- Flash → Pro escalation

### Providers

- latency
- 429
- 5xx
- availability
- fallback

### Product health

- trip_build_started
- trip_build_completed
- trip_build_failed
- ambla_proposal_created
- ambla_proposal_applied
- ambla_proposal_dismissed
- smart_stop_search
- smart_stop_accepted

---

# 13. AMBLA Architecture Health System

Observability exists to decide when architecture must evolve.

```text
AMBLA ARCHITECTURE HEALTH

INFRASTRUCTURE
├── CPU
├── RAM
├── Disk
├── Network
└── Railway spend

API
├── p50
├── p95
├── p99
├── errors
└── concurrency conflicts

DATABASE
├── query latency
├── connections
├── locks
└── size

WORKER
├── queue depth
├── oldest job age
├── duration
├── retry
└── DLQ

AI
├── latency
├── cost
├── schema validity
├── tool failure
├── proposal acceptance
└── Flash/Pro ratio

PROVIDERS
├── latency
├── errors
├── 429
└── availability
```

Core rule:

> **No architecture upgrade without evidence.**

Every significant architecture change should answer:

1. What measured problem exists?
2. Which metric proves it?
3. Which SLO/threshold is affected?
4. What is the likely root cause?
5. Does the proposed architecture change solve that cause?
6. Is there a simpler fix?
7. How will success be measured afterwards?

---

# 14. Upgrade Review Triggers

These are review triggers, not automatic scaling rules.

## Railway Free → Hobby

Review when:

- free credit is regularly exceeded
- deployment restrictions hurt development/dogfooding
- API and worker need independent runtime
- resource/hard limits are repeatedly hit

Do not upgrade just because the app is “in production.”

## Split API and worker

Review when:

- API CPU is ~70%+ sustained during worker activity
- API p95 materially degrades while jobs execute
- oldest job age repeatedly exceeds expected start latency
- worker restarts affect HTTP availability

## API scale-out

For internal fast endpoints, use a directional target such as:

```text
p95 < ~500 ms
```

excluding provider-heavy operations.

Before adding replicas, check:

- DB queries
- provider latency
- N+1
- event-loop blocking
- serialization
- caching

## Redis

No user-count trigger.

Review Redis only when PostgreSQL-backed jobs/cache/realtime create measurable DB contention or hot-read load.

## BullMQ

Review only if queue SLO cannot be met, pg-boss materially contends with the app DB or required semantics are no longer cleanly supported.

## PostgreSQL scale

Review when:

- DB CPU ~70%+ sustained
- connections approach ~70% of capacity
- query p95 grows persistently
- lock waits become material

Before scaling:

1. inspect query
2. EXPLAIN
3. indexes
4. N+1
5. read models
6. pooling
7. only then compute

## Hosting/region

Measure trivial API latency from real Brazilian usage.

If network-dominated p95 remains around/above ~250–300 ms and harms UX, review region/hosting.

## V4 Flash → V4 Pro

Review based on:

- eval score
- schema compliance
- proposal acceptance
- constraint violations
- quality delta vs cost delta

Not prompt length alone.

## Object storage

Feature trigger:

> first binary upload/import requirement

## PostGIS

Feature trigger:

> AMBLA itself needs spatial queries

## Vector search

Feature/data trigger:

> structured retrieval is insufficient for a sufficiently large semantic corpus

---

# 15. Feature Flags

Do not add a managed feature-flag platform initially.

Use a lightweight `FeatureGate` abstraction backed by config/environment and, if needed, a simple DB allowlist.

Potential flags:

```text
AMBLA_AI_ENABLED
ROAD_JOURNEY_ENABLED
V4_PRO_ENABLED
```

---

# 16. CI and Definition of Done

Every PR must pass:

```text
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
```

When relevant:

```text
Playwright smoke
```

DB changes require migration validation.

For agent-produced code, “done” requires:

```text
✓ implementation
✓ tests
✓ typecheck
✓ lint
✓ relevant integration tests
✓ E2E when applicable
✓ migration validation where applicable
✓ architecture boundaries respected
✓ no silent scope expansion
```

Automate forbidden import boundaries. `packages/domain` must not import Prisma, Fastify, Next.js, OpenRouter SDK, Google SDK, Better Auth, pg-boss, Railway or Sentry.

---

# 17. Context J — Architecture Consolidation

## Official V1 stack

```text
LANGUAGE / RUNTIME
TypeScript
Node.js 24 LTS

MONOREPO
pnpm Workspaces
Turborepo

WEB
Next.js 16
React 19.2
App Router
Turbopack
TanStack Query
React
Zustand only when justified
PWA

API
Fastify 5
REST / JSON
Zod
OpenAPI 3.1
Generated API client

DATABASE
PostgreSQL 18
Prisma ORM 7
Prisma Migrate

AUTH
Better Auth
Google OAuth
Email Magic Link
AMBLA GuestSession

ASYNC
pg-boss

REALTIME
@fastify/websocket
PostgreSQL LISTEN / NOTIFY

AI
OpenRouter
DeepSeek V4 Flash
DeepSeek V4 Pro escalation

GEO
Google Maps
Google Places
Google Routes
Google Weather

FX
ECB

SEARCH
PostgreSQL FTS
GIN
pg_trgm
unaccent

HOSTING
Railway Free first
Hobby/Pro only when evidence justifies

TESTING
Vitest
Playwright
Real PostgreSQL integration tests

OBSERVABILITY
Railway Metrics
Sentry Developer Free
Pino
OpenTelemetry-compatible instrumentation
AMBLA Architecture Health
```

---

# 18. Final Monorepo Structure

```text
ambla/
│
├── apps/
│   ├── web/
│   ├── api/
│   └── worker/
│
├── packages/
│   ├── domain/
│   ├── application/
│   ├── contracts/
│   ├── database/
│   ├── integrations/
│   ├── ui/
│   ├── config/
│   └── testing/
│
├── tooling/
├── docs/
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

---

# 19. Dependency Direction

```text
PRESENTATION
apps/web / apps/api
        │
        ↓
APPLICATION
        │
        ↓
DOMAIN
```

Infrastructure implements ports from the outside:

```text
APPLICATION
     │
     ↓
   PORTS
     │
 ┌───┼──────────┐
 ↓   ↓          ↓
DB   AI         GEO
```

No framework/provider dependency flows inward into Domain.

---

# 20. Full Mutation Flow

```text
WEB
↓
TanStack Query mutation
↓
REST /v1
↓
Fastify
↓
Authentication
↓
Contract validation
↓
Application use case
↓
Authorization policy
↓
Domain
↓
Repository port
↓
Prisma
↓
PostgreSQL
↓
TripRevision + 1
↓
COMMIT
↓
PostgreSQL NOTIFY
↓
WebSocket
↓
Other clients
```

---

# 21. Full Ambla Flow

```text
User intent
↓
Context Assembler
↓
Ambla Orchestrator
↓
OpenRouter
↓
DeepSeek V4 Flash
↓
Tools
├── Google Places
├── Google Routes
├── Google Weather
└── Domain capabilities
↓
Structured AmblaProposal
↓
ChangeSet
↓
Domain Validation
↓
Preview
↓
User decision
↓
Apply
↓
Transaction
```

V4 Pro may replace Flash only for eval-approved capabilities.

---

# 22. Deployment Evolution

## Dogfooding

```text
RAILWAY FREE

web
api + worker
postgres
```

## Small production

```text
RAILWAY HOBBY

web
api
worker
postgres
```

## Later

Only with evidence:

- API replicas
- worker replicas
- larger PostgreSQL
- Redis/BullMQ
- alternative hosting
- dedicated search
- multi-region

---

# 23. Explicitly Not in V1

```text
NO microservices
NO Kubernetes
NO Redis
NO BullMQ
NO Kafka
NO RabbitMQ
NO NATS
NO Elasticsearch
NO OpenSearch
NO Meilisearch
NO Algolia
NO vector DB
NO pgvector
NO PostGIS initially
NO object storage initially
NO GraphQL
NO tRPC as public API
NO Redux
NO CRDT
NO event sourcing
NO multi-agent swarm
NO password auth initially
NO multi-region
NO Vercel initially
NO Cloudflare dependency
NO AWS infrastructure
NO dedicated feature flag provider
```

These are intentionally excluded because AMBLA does not currently have a measured problem requiring them.

---

# 24. Final Architecture Diagram

```text
                         USER
                           │
                           ↓
                    ┌─────────────┐
                    │  apps/web   │
                    │ Next.js 16  │
                    │ React 19.2  │
                    └──────┬──────┘
                           │
                  REST / SSE / WS
                           │
                           ↓
                    ┌─────────────┐
                    │  apps/api   │
                    │  Fastify 5  │
                    └──────┬──────┘
                           │
                    APPLICATION
                           │
                           ↓
                        DOMAIN
                           │
         ┌─────────────────┼──────────────────┐
         │                 │                  │
         ↓                 ↓                  ↓
    DATABASE PORT     INTEGRATIONS         JOB QUEUE
         │                 │                  │
         ↓          ┌──────┼────────┐         ↓
     Prisma 7       ↓      ↓        ↓      pg-boss
         │        Google OpenRouter ECB        │
         ↓                  │                  ↓
 PostgreSQL 18          DeepSeek          apps/worker
                        V4 Flash
                            │
                      eval-approved
                            ↓
                         V4 Pro
```

---

# 25. Architecture Principles

1. **Domain over framework.**
2. **AI proposes; traveler decides.**
3. **Providers observe; AMBLA decides.**
4. **REST executes commands; realtime communicates change.**
5. **Jobs handle expensive asynchronous work.**
6. **The product remains useful without AI and external providers.**
7. **Provider/framework types never become Domain types.**
8. **Avoid infrastructure before a real requirement exists.**
9. **Prefer one reliable system over several premature specialized systems.**
10. **Architecture evolves from measured bottlenecks, not imagined scale.**
11. **Observability is a decision-making system, not decorative dashboards.**
12. **Agent-generated code is held to the same architecture and quality gates as human code.**

---

# 26. Phase 8 Completion

With this document:

> **Phase 8 — Tech Stack & Architecture is complete at product/architecture-definition level.**

The next planning phase is:

> **Phase 9 — Design System & UI Specification**

Phase 9 should treat Product Identity, User Journey & UX, Domain Model, AI/Maps/Location/Integrations and this Tech Stack & Architecture document as authoritative inputs.
