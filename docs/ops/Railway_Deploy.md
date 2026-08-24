# Railway deploy

AMBLA deploys three services to one Railway project in **US East / Virginia** (`us-east4`). Keep web, API, worker, and PostgreSQL 18 together. Local, Staging, and Production are the only V1 environments.

Catalog: `deploy/railway-services.json`. Config-as-code templates: `deploy/railway/*.toml`. Images: `deploy/Dockerfile.*`.

## Service ownership

| Service | Image | Health | Migrations |
|---|---|---|---|
| web | `deploy/Dockerfile.web` | `/` | never |
| api | `deploy/Dockerfile.api` | `/health/live` (ready: `/health/ready`) | **only owner** — `node apps/api/scripts/migrate.mjs` then start |
| worker | `deploy/Dockerfile.worker` | `/health/live` (ready: `/health/ready`) | never |

GitHub Actions remains the quality gate. Railway deploys after `main` is green. Do not invent production credentials, DNS, or spend limits in this repository. Backup/PITR activation is a human checkpoint in `docs/ops/Backup_Restore.md`.

## Human checkpoints (out of band)

- Railway project/service authorization
- Staging and production `DATABASE_URL`, `AUTH_SECRET`, `CORS_ORIGINS`, `NEXT_PUBLIC_API_URL`
- Staging and production `TRUSTED_PROXY_CIDRS`, verified against Railway's immediate proxy addresses
- Optional Sentry DSNs for `ambla-web`, `ambla-api`, `ambla-worker`
- Provider keys and monthly budget per environment

Missing optional Sentry DSNs keep telemetry disabled. Database readiness never depends on Google or OpenRouter.

## API proxy and rate-limit topology

V1 process-local rate limiting requires `API_REPLICA_COUNT=1`. Do not add an API replica until a
shared limiter is approved and implemented; startup configuration rejects a declared count above
one. Configure `TRUSTED_PROXY_CIDRS` with only the immediate Railway proxy address ranges. Never use
`trustProxy=true` or hop-count trust, because a directly reachable origin could then accept spoofed
forwarding headers.

## Local dry-run

```text
pnpm check:deploy
node tooling/release/post-deploy-smoke.mjs --dry-run
```

Optional image builds (not required for PR CI):

```text
docker build -f deploy/Dockerfile.api -t ambla-api .
```
