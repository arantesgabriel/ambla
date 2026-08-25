# Rollback

Application rollback is the default when the last deploy is the problem. Database rollback must **not** assume destructive down-migrations.

## Application

1. Redeploy the previous Railway deployment for the affected service (web, API, or worker).
2. Keep PostgreSQL on the current schema. Newer migrations are forward-only.
3. Run `node tooling/release/post-deploy-smoke.mjs` against staging/production bases (session cookie via `AMBLA_SMOKE_SESSION_COOKIE` only in the operator environment, never committed).

## Database

If a migration is the problem:

1. Stop serving writes if integrity is at risk.
2. Restore into a **sibling** recovery database first (`docs/ops/Backup_Restore.md`).
3. Point the API at the recovered database only after auth, core entities, revisions, and a critical flow pass.

Do not `prisma migrate down` in production.

## Progressive Identity

Disable `ENABLE_PROGRESSIVE_IDENTITY` and `NEXT_PUBLIC_PROGRESSIVE_IDENTITY` to stop new Guest entry. Leave Guest data and recovery cookies in place (`docs/ops/Guest_Lifecycle.md`).
