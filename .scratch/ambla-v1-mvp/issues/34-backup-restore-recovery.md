# 34 — Prepare and verify the Closed Alpha recovery system

**Status:** done

## Milestone

M8

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

33 — Observable deployment

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M8
- `docs/implementation/Implementation_Strategy.md`

## User outcome

Operators have executable backup and restore procedures capable of meeting the documented RPO/RTO once provisioned.

## What to build

Provide Railway backup/PITR checklist, encrypted portable pg_dump automation outside Railway, retention rotation, restore-to-sibling workflow, integrity/application smoke, quarterly schedule, destructive-migration recovery checkpoint and incident runbook.

## Domain constraints

Restore preserves Users/Guests/Participants, Trips/revisions/history, Bookings, proposals/jobs, routes and authorization relationships.

## UX constraints

No end-user feature beyond safe maintenance states.

## NFR constraints

RPO ≤15m, RTO ≤4h; daily14/weekly8/monthly6 retention; backup not verified until real restore.

## Acceptance criteria

- [x] Backup scripts/config validate without embedded secrets and portable artifact is documented.
- [x] Restore procedure targets sibling/recovery DB before cutover and runs integrity/core-flow smoke.
- [x] Runbook defines owners, timing, rollback/cutover and quarterly cadence.
- [x] External real drill checkpoint is explicit and blocks production readiness until evidenced.

## Tests

Ephemeral/local PostgreSQL dump/restore rehearsal where environment permits; runbook lint/checklist.

## Out of scope

Enabling Railway/PITR or external storage without human authorization.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-21 — Encrypted portable `pg_dump` lives in `tooling/ops/backup.mjs` (AES-256-GCM, no embedded secrets, operator `AMBLA_BACKUP_DIR`). Restore refuses the source database name and requires a sibling/recovery target. Retention is daily 14 / weekly 8 / monthly 6. Destructive SQL needs `AMBLA_VERIFIED_BACKUP_ID` after a sibling restore. Railway volume backups and PITR remain a human checklist. Testcontainers rehearses dump/restore. The production restore drill is still pending and keeps durability unready.

2026-08-23 — The PostgreSQL 18 encrypted dump/restore rehearsal passes against a sibling database. The authorized production-like restore drill intentionally remains an unchecked human checkpoint and does not represent missing code.
