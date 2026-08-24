# Closed Alpha evidence index

This file distinguishes **implementation remediation** from **external provisioning**. The
2026-08-21 audit findings have been remediated and the in-repository implementation is **implementation complete**;
the executed evidence is tracked in `docs/qa/Remediation_Tracker.md`. The product is **not production ready**
until every human checkpoint below is completed.

Do not treat green local CI as launch authorization.

## Eight release seams

| id | Journey | Automated seam |
|---|---|---|
| create-account | Create and persist a private Trip | `apps/web/e2e-fullstack/release-journeys.spec.ts` |
| structure-itinerary | Structure itinerary and Free Time | `apps/web/e2e-fullstack/release-journeys.spec.ts` |
| collaborate | Collaborate with a guest | `apps/web/e2e-fullstack/release-journeys.spec.ts` |
| plan-places-map | Plan with Places, Map, and Routes | `apps/web/e2e-fullstack/release-journeys.spec.ts` |
| review-revise | Review and revise with Ambla | `apps/web/e2e-fullstack/release-journeys.spec.ts` |
| ideas-inbox-overview | Complete planning destinations | `apps/web/e2e-fullstack/release-journeys.spec.ts` |
| active-today | Use Today on an active day | `apps/web/e2e-fullstack/release-journeys.spec.ts` |
| road-journey | Operate a Road Journey | `apps/web/e2e-fullstack/release-journeys.spec.ts` |

Supporting automated suites (not extra product tabs):

- Offline critical read: `apps/web/e2e/offline.spec.ts`
- Provider degradation: `apps/web/e2e/degradation.spec.ts`
- Privacy/LGPD paths: `apps/web/e2e/privacy.spec.ts`
- Cross-browser critical matrix: `apps/web/e2e/critical-matrix.spec.ts`
- Ambla evals (9 fixtures): `packages/application/src/ambla-evals.ts`
- Dump/restore rehearsal: `packages/database/src/backup.integration.test.ts`

## Local/CI gates

```text
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm test:fullstack
pnpm build
pnpm check:architecture
pnpm check:bundles
pnpm check:deploy
pnpm check:backup
pnpm check:closed-alpha
pnpm scan:secrets
pnpm scan:dependencies   # registry; CI only in GitHub Actions
```

`pnpm verify` runs the network-independent subset. GitHub Actions additionally installs Chromium, Firefox, and WebKit and runs `scan:dependencies`.

The Closed Alpha checker consumes `apps/web/test-results/fullstack-results.json`; file presence or mocked internal API responses are not accepted as executed evidence.

## Audit snapshot (implementation)

The earlier self-assessment in `docs/qa/Closed_Alpha_Release_Audit.md` was superseded by
`docs/qa/Implementation_Audit_2026-08-21.md`. The findings from that audit are now closed in
`docs/qa/Remediation_Tracker.md`; the eight real full-stack journeys passed on 2026-08-23.

## HUMAN CHECKPOINT — still pending

These require human accounts, devices, billing, DNS, or an authorized restore environment. They are **not** satisfied by this commit.

- [ ] Google Cloud project, Maps/Places/Routes billing, restricted keys
- [ ] Google OAuth credentials and consent
- [ ] Transactional email for Magic Link
- [ ] OpenRouter production key and **provider policy** / ZDR allowlist verification
- [ ] Railway project, PostgreSQL 18, DNS, secrets, spend limits
- [ ] Sentry projects live (`ambla-web`, `ambla-api`, `ambla-worker`)
- [ ] Railway volume backups, PITR, and encrypted external dump destination
- [ ] **Restore drill** in an authorized production-like environment
- [ ] **Device dogfood** (Safari iOS, Chrome Android, VoiceOver) per `docs/qa/Closed_Alpha_Manual_Smoke.md` and `docs/qa/Dogfood.md`
- [ ] Production provider quotas and operator alert destinations

## Operator launch instruction

1. Complete every implementation item in `docs/qa/Remediation_Tracker.md`.
2. Run the truthful full-stack gates and GitHub Actions on `main`.
3. Only then provision the human checkpoints above; do not fabricate credentials in git.
4. Deploy staging via `docs/ops/Railway_Deploy.md`, then run an authenticated post-deploy smoke.
5. Complete `docs/ops/Backup_Restore.md` and the first restore drill.
6. Record device dogfood in `docs/qa/Dogfood.md`.
7. Re-evaluate the NFR Closed Alpha production gate.
