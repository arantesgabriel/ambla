# SLO, alerts, and incident runbook

Closed Alpha has **no formal 24/7 on-call**. Critical incidents still notify immediately. Availability is measured on core traveler operations, not merely `/health`. Expected provider degradation does not count as AMBLA unavailability while the saved Trip remains usable.

Internal rolling 30-day targets:

```text
core availability     ≥ 99.5%
critical mutations    ≥ 99.5%
worker jobs           ≥ 99% success or known recoverable state
```

Error budget (against 99.5% availability):

```text
<50% consumed    continue normal development
50–80%           investigate trend
>80%             reliability work before risky features
100%             pause risky releases until availability recovers
```

Alerts are **user-impact first**. Resource charts without traveler impact stay on dashboards.

Telemetry may carry `requestId`, `operationId`, `jobId`, `tripId`, `provider`, and `capability`. Never log tokens, booking codes, payment data, precise coordinates, or private AI prompts/outputs.

## Alert catalog

### core-5xx

P1. Core API 5xx spike on Trip read/write, Timeline, or collaboration.

1. Confirm `/health/live` vs `/health/ready`.
2. Correlate `x-request-id` / `x-operation-id` in Pino and Sentry (`ambla-api`).
3. If the database is up, roll back the last application deploy (`docs/ops/Rollback.md`).
4. Do not run a provider-heavy Trip rebuild.

### db-unavailable

P1. `/health/ready` is 503 or Prisma cannot connect.

1. Check Railway PostgreSQL. Core Trip cannot serve writes without it.
2. Do not fail readiness on Google/OpenRouter.
3. Restore only through the backup runbook (ticket 34), never with destructive down-migrations.

### api-unavailable

P1. API process or Railway service down.

1. Confirm the API replica and `/health/live`.
2. Redeploy or roll back the API image. Worker and web stay up if possible.

### critical-auth-failure

P1. Broad magic-link/session failures.

1. Check Better Auth and `AUTH_SECRET` (do not print it).
2. Confirm CORS allowlist and CSRF origin checks.
3. Magic-link acceptance remains the traveler-visible recovery path.

### rate-limit-saturation

P2. Sustained `rate_limit` denials by safe scope (`public`, `authenticated`, or
`credential-validation`).

1. Confirm `API_REPLICA_COUNT=1` while the limiter is process-local.
2. Verify `TRUSTED_PROXY_CIDRS` matches only the immediate Railway proxy range.
3. Look for abuse or a client retry loop using aggregated metrics; do not inspect or log tokens,
   raw IPs, email addresses, or private request bodies.
4. Do not raise limits or add Redis without measured evidence and an approved architecture change.

### worker-queue-stuck

P2. `ambla.complex` jobs remain `QUEUED`/`RUNNING` past the expire window.

1. Check worker `/health/ready` and Railway restart policy.
2. Correlate `jobId` + `operationId` on `ambla-worker`.
3. Complex Ambla staying off is an expected recoverable state; the official Trip stays editable.

### critical-job-failure-burst

P2. Burst of `FAILED` jobs that are not provider-classified.

1. Inspect `errorCategory` without reading prompts.
2. Confirm kill switches and provider budget actions.

### provider-spend-near-limit

P2. Spend at 70/85/95/100% of the environment budget.

1. Confirm degrade/block still leaves core Trip/Timeline/collaboration available.
2. Do not raise the budget in code as a silent product change.

### backup-restore-failure

P1. Volume backup, PITR, or portable dump/restore failed.

1. Treat as a durability incident.
2. Follow the backup runbook (`docs/ops/Backup_Restore.md`); do not mark Closed Alpha launch-ready until a restore drill succeeds.
