# Backup, restore, and recovery

Operators can meet **RPO ≤ 15 min** and **RTO ≤ 4 h** once Railway and an external dump destination are provisioned. A dump is **not verified until restore** into a sibling database succeeds. This repository does not enable Railway backups or invent a production object-storage destination.

Closed Alpha launch remains **not production ready** until the human restore drill below is evidenced.

## Layers

Production PostgreSQL uses all three:

```text
Railway volume backups
+ Railway PITR
+ daily encrypted portable pg_dump outside Railway
```

At least one portable copy must survive deletion of the Railway project or volume.

Logical retention:

```text
daily 14 days
weekly 8 weeks
monthly 6 months
```

## Owners and timing

| Role | Responsibility |
|---|---|
| On-call operator (no 24/7 rota in Closed Alpha) | Run dump/restore, page durability incidents |
| API service owner | `apps/api` remains the only Prisma migrate owner |
| Human provisioner | Railway PITR, volume backups, external dump destination, encryption key |

Cadence:

- Volume backups and PITR: Railway-managed; confirm they cover a 15-minute recovery window.
- Portable dump: daily, then `node tooling/ops/backup.mjs rotate`.
- Portable dump schedule: `.github/workflows/backup.yml` runs daily at 03:17 UTC and uploads the encrypted artifact to the operator-provisioned external destination.
- Restore drill: **quarterly**, plus **mandatory before first real production launch**, plus after material persistence changes.

## Human Railway / PITR checklist

Do not check these boxes from CI. They require a human-authorized Railway project.

- [ ] PostgreSQL 18 volume backups enabled for production
- [ ] Railway PITR enabled and retention ≥ 15 minutes
- [ ] External encrypted dump destination authorized (not committed)
- [ ] `AMBLA_BACKUP_ENCRYPTION_KEY` stored only in the operator secret store
- [ ] Backup-failure alert destination configured (`docs/ops/SLO_Alerts_Runbook.md#backup-restore-failure`)

## Portable dump (outside Railway)

Environment (never commit values):

```text
DATABASE_URL=                 # source; runtime only
RECOVERY_DATABASE_URL=        # sibling/recovery database only
AMBLA_BACKUP_DIR=             # operator-authorized directory; no default
AMBLA_BACKUP_ENCRYPTION_KEY=  # 32 bytes as 64 hex characters
AMBLA_BACKUP_UPLOAD_URL=      # external durable object-ingest base URL
AMBLA_BACKUP_UPLOAD_TOKEN=    # write-only token for that destination
AMBLA_VERIFIED_BACKUP_ID=     # set only after a sibling restore succeeds
```

Commands:

```text
node tooling/ops/backup.mjs dump
node tooling/ops/backup.mjs dump-upload
node tooling/ops/backup.mjs restore path/to/ambla-….dump.enc
node tooling/ops/backup.mjs rotate
node tooling/ops/backup.mjs checkpoint path/to/migration.sql
pnpm check:backup
```

`dump` writes `ambla-<UTC>.dump.enc` plus a metadata JSON that records format and integrity tables, not credentials. Encryption is AES-256-GCM. `pg_dump` plain SQL is the portable artifact; restore uses `psql` into the sibling database.

Local rehearsal (ephemeral PostgreSQL, not a production drill) runs in `packages/database` integration tests when Docker is available.

## Restore to sibling, then cutover

Never restore over the only production database.

1. Create a **sibling** recovery database (`*_recovery`, `*_restore`, or `*_sibling`).
2. Set `RECOVERY_DATABASE_URL` to that database.
3. Restore the encrypted dump into the sibling.
4. Run integrity smoke: users, guest identities, participants, trips and `revision`, change records, bookings, proposals, jobs, route plans/stops, share links, guest sessions, auth sessions.
5. Run application smoke: `node tooling/release/post-deploy-smoke.mjs` against an API pointed at the sibling (session cookie stays in the operator environment).
6. Cutover only after integrity and core-flow smoke pass. Application rollback remains `docs/ops/Rollback.md`.

Estimated RTO budget: provision sibling ≤ 30 min, restore ≤ 2 h, integrity + smoke ≤ 1 h, cutover ≤ 30 min (total ≤ 4 h).

## Destructive-migration recovery checkpoint

High-risk irreversible SQL (`DROP TABLE/COLUMN`, `TRUNCATE`, …) must not deploy without a sibling-verified recovery point:

```text
AMBLA_VERIFIED_BACKUP_ID=<artifact> node tooling/ops/backup.mjs checkpoint packages/database/prisma/migrations/<id>/migration.sql
```

Prefer expand-contract. Do not `prisma migrate down` in production.

## Incident

P1 backup/restore failure: `docs/ops/SLO_Alerts_Runbook.md#backup-restore-failure`.

1. Stop harmful writes if integrity is at risk.
2. Preserve evidence (do not overwrite the only copy).
3. Restore into a sibling first.
4. Do not mark Closed Alpha launch-ready until a restore drill succeeds.

## HUMAN CHECKPOINT — external restore drill

- [ ] First full restore drill in an authorized production-like environment (pending)
- [ ] Quarterly restore drill calendar owned (pending)

These checkboxes block production durability readiness. Implementation of scripts and runbooks is complete; the drill itself is human-only and is not evidenced in this repository.
