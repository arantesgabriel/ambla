# AMBLA — Architecture Contract

> Operational technical summary. Canonical source: `docs/architecture/Tech_Stack_Architecture.md`.

## Architecture principle

> **Start simple, preserve boundaries, measure everything, scale only from evidence.**

AMBLA V1 is a **TypeScript modular monolith**, not microservices.

## Runtime architecture

```text
TypeScript monorepo

apps/
├── web      Next.js 16 / React 19.2
├── api      Node.js 24 / Fastify 5
└── worker   Node.js 24 / pg-boss

packages/
├── domain
├── application
├── contracts
├── database
├── integrations
├── ui
├── config
└── test-support
```

Exact directory names may vary only if these boundaries remain clear.

## Frontend

Official:

```text
Next.js 16
React 19.2
App Router
TypeScript
Turbopack
TanStack Query
React local state
URL/search-param navigation state
Zustand only when justified
PWA
```

Next.js owns web rendering/routing/SEO/PWA/UI composition.

It does **not** own core Domain rules, background jobs or persistent realtime.

Domain mutations go through the standalone AMBLA API. Server Actions are not the primary domain API.

Google Maps must be lazy-loaded only where needed.

## API

Official:

```text
Node.js 24
Fastify 5
REST / JSON
Zod
OpenAPI 3.1
Generated typed client
RFC 9457 Problem Details
/v1
```

Flow:

```text
HTTP
→ validation/auth
→ application
→ domain
→ ports/adapters
```

Never assume:

```text
API DTO = Domain Entity = Prisma Model
```

Use explicit mapping.

Prefer opaque IDs; UUIDv7 is preferred.

## Persistence

Official:

```text
PostgreSQL 18
Prisma ORM 7
Prisma Migrate
repository adapters
```

Principle:

> PostgreSQL protects structural integrity; Domain protects business rules; Prisma is only persistence implementation.

Money:

- PostgreSQL NUMERIC;
- never floating point;
- preserve original currency/amount.

Time:

- absolute instants separately;
- local civil date/time + IANA timezone for schedules;
- Trip does not have one universal timezone truth.

JSONB is selective, not a giant aggregate store.

No PostGIS initially unless AMBLA itself develops a measured spatial-query need.

## Dependency direction

```text
apps/web
  → contracts / ui

apps/api
  → application
  → domain

apps/worker
  → application
  → domain

application
  → domain

database
  → implements ports

integrations
  → implements ports

domain
  → framework/provider independent
```

### Forbidden in `packages/domain`

Do not import:

- Prisma;
- Fastify;
- Next.js;
- Better Auth;
- Google SDKs;
- OpenRouter SDK;
- pg-boss;
- Sentry;
- Railway-specific APIs.

Automate this boundary in CI.

## Authentication & authorization

Registered authentication:

```text
Better Auth
├── Google OAuth
└── Email Magic Link
```

Guest:

```text
AMBLA GuestSession
```

Authorization belongs to AMBLA Domain policies.

Important:

```text
AuthUser
→ AMBLA User
→ TripParticipant
```

Trip permissions must not be embedded as changing JWT/session claims.

Sessions are DB-backed with secure httpOnly cookies.

No password auth initially.

## Realtime

Principle:

> **REST executes commands; realtime communicates change.**

V1:

```text
REST mutation
→ PostgreSQL truth
→ LISTEN/NOTIFY signal
→ WebSocket notification
→ client refresh/current state
```

WebSocket is not a command bus.

LISTEN/NOTIFY is not an event log.

No CRDT/Yjs/OT/full presence in V1.

## Jobs

Official:

```text
pg-boss
apps/worker
```

Use for expensive/retryable asynchronous work such as:

- full Ambla trip build;
- large review/replan;
- bulk Inbox processing;
- provider enrichment.

Job payloads should be small ID references.

Handlers must be idempotent.

## Cache/search/storage

V1:

```text
Browser/PWA cache
small process-memory cache when safe
PostgreSQL FTS / GIN / pg_trgm / unaccent
```

Not V1 foundation:

- Redis;
- Elasticsearch/OpenSearch;
- vector DB;
- object storage;
- dedicated search service.

Do not let cache become a hidden source of truth.

## Infrastructure

Railway-first.

Initial region:

> **US East / Virginia**

Measure Brazil latency before changing provider/region.

Do not add multi-region preemptively.

## Observability

Use:

- Railway Metrics;
- Sentry;
- Pino structured logs;
- OpenTelemetry-compatible instrumentation;
- AMBLA architecture/product/AI metrics.

Observability exists to decide **when** architecture should change.

## Architecture upgrade rule

Before significant infrastructure change, answer:

1. What measured problem exists?
2. Which metric proves it?
3. Which SLO/threshold is affected?
4. What is the root cause?
5. Does the proposed change address that cause?
6. Is there a simpler fix?
7. How will success be measured?

## Explicitly not V1 by default

Do not introduce without measured requirement + approved scope:

- microservices;
- Kubernetes;
- Redis;
- BullMQ;
- Kafka/RabbitMQ/NATS;
- Elasticsearch/OpenSearch/Algolia;
- vector DB/pgvector;
- PostGIS initially;
- GraphQL as primary API;
- tRPC as public API;
- Redux;
- CRDT;
- event sourcing;
- multi-region;
- dedicated feature-flag SaaS;
- infrastructure added only because it is “best practice”.
