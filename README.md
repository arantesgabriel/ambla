# AMBLA

AMBLA is a Collaborative Travel Companion: **Travel better, not faster.**

## Requirements

- Node.js 24
- Corepack with pnpm 11.19.0
- Docker for local PostgreSQL 18 and database integration tests

## Workspace

```text
apps/
├── web
├── api
└── worker

packages/
├── application
├── config
├── contracts
├── database
├── domain
├── integrations
├── test-support
└── ui
```

Copy the environment template before installing because Prisma generation validates `DATABASE_URL`:

```text
cp .env.example .env
corepack enable
pnpm install
```

The pinned lockfile is authoritative in CI.

## Configuration

Copy `.env.example` to `.env` and keep real credentials only in the untracked `.env` file or the
deployment secret store. Runtime contracts live in `@ambla/config` and fail startup with variable
names and a `.env.example` pointer; validation errors never echo secret values.

- API and worker require `DATABASE_URL`.
- Production API startup also requires a non-empty, HTTP(S)-only `CORS_ORIGINS` allowlist.
- `DB_READINESS_TIMEOUT_MS` bounds PostgreSQL connection, query, and HTTP readiness waits (default
  1000 ms, maximum 10000 ms).
- Web requires `NEXT_PUBLIC_API_URL`; only `NEXT_PUBLIC_*` values may cross the browser boundary.
- Google, OpenRouter, and Sentry credentials are optional at this milestone. Missing optional
  credentials disable their capability and never make database readiness fail.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` must be configured together.
- Feature gates, provider budget, worker concurrency, ports, and log levels are parsed into typed
  values rather than read ad hoc from `process.env`.
- `MONTHLY_PROVIDER_BUDGET_USD` is per deployment environment (`AMBLA_DEPLOYMENT_ENVIRONMENT` or
  `NODE_ENV`). Thresholds 70/85/95/100 emit internal alerts, then degrade and block expensive
  non-critical calls. Kill switches `ENABLE_AMBLA_COMPLEX`, `ENABLE_SMART_STOP_ENRICHMENT`,
  `ENABLE_WEATHER_ENRICHMENT`, and `ENABLE_FUEL_PRICE_ENRICHMENT` default off. Core saved Trip,
  Timeline, and collaboration stay available.

## PostgreSQL and migrations

Start the local PostgreSQL 18 service, apply migrations, then start the runtimes:

```text
docker compose up -d postgres
pnpm db:migrate:deploy
pnpm dev
```

`apps/api` is the only migration owner. The root migration command delegates to its
`db:migrate:deploy` script, which runs Prisma Migrate against `packages/database`. Do not use
`prisma db push` for shared or production databases. Prisma Client generation runs after install.

The initial migration creates only a technical schema marker; it has no N−1 predecessor. The
migration test harness records that case explicitly. Once a second migration exists, it stages all
but the newest migration into a temporary directory, deploys that real predecessor schema to a
fresh PostgreSQL 18 database, then deploys the full migration set. Product tables arrive
incrementally with their vertical feature slices.

## Runtimes

- Web: `pnpm --filter @ambla/web dev` (default `http://localhost:3000`)
- API: `pnpm --filter @ambla/api dev` (default `http://localhost:3001`)
- Worker: `pnpm --filter @ambla/worker dev`

The worker exposes the same liveness/readiness split on its own port (default `3002`) so Railway can health-check it without treating providers as dependencies.

The API exposes:

- `GET /health/live`: process liveness only; it does not touch PostgreSQL or providers.
- `GET /health/ready`: bounded PostgreSQL readiness; returns `503` when the database cannot answer
  within the configured budget.

Google/OpenRouter are intentionally excluded from readiness. API requests receive safe
`x-request-id` and `x-operation-id` correlation values, propagated into no-op-safe OTel-compatible
request/database spans; worker logging supports `jobId`/`operationId`. Structured logs recursively
redact auth/share/guest/magic-link tokens, token-bearing URLs, booking confirmation codes, payment
data, precise location, and private AI prompt/output fields. Sentry initialization is no-op-safe
without a DSN and semantically scrubs exception messages, URLs, breadcrumbs, and request data when
enabled.

## Commands

```text
pnpm dev                 run the three development runtimes
pnpm lint                lint every workspace
pnpm typecheck           strict TypeScript checks
pnpm test                unit and tooling smoke tests
pnpm test:integration    integration tests
pnpm db:migrate:deploy   deploy Prisma migrations (API-owned)
pnpm build               build web, API, worker, and packages
pnpm check:architecture  enforce the framework-independent Domain boundary
pnpm check:bundles       enforce first-load JS budgets after build
pnpm check:deploy        validate Railway/Docker ownership (API-only migrations)
pnpm check:backup        validate backup/restore runbook and secret-free dump scripts
pnpm check:closed-alpha  prove eight release seams and pending human checkpoints
pnpm scan:secrets        scan the checkout for credential signatures
pnpm scan:dependencies   fail on high/critical dependency advisories
pnpm verify              run local PR correctness gates (Docker required)
```

`pnpm scan:dependencies` queries the package advisory registry and is therefore kept separate from the network-independent `pnpm verify` aggregate command. GitHub Actions runs both.

Database integration tests use an isolated `postgres:18-alpine` Testcontainers instance by default,
apply all migrations to an empty database, explicitly recognize that the initial migration has no
predecessor, activate a real staged N−1 upgrade once a successor migration exists, and exercise
Prisma readiness. Docker must be available. CI or local operators may instead set
`TEST_DATABASE_URL` to a disposable PostgreSQL 18 database whose database name includes `test`;
the guard rejects other names.

Encrypted portable dumps, sibling restore, and retention rotation are documented in
`docs/ops/Backup_Restore.md`. Local rehearsal uses Testcontainers. A human restore drill is still
required before production.

## Documentation

Start with `CONTEXT.md`. Root contracts route product, domain, architecture, design, integrations,
NFR, and implementation questions to their detailed canonical documents under `docs/`. Local issue
state and implementation specs live under `.scratch/` and do not supersede canonical documentation.
