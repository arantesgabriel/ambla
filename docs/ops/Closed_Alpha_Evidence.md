# Closed Alpha evidence index

This file distinguishes **implementation complete** from **external provisioning complete**. AMBLA V1 code, tests, runbooks, and CI gates in this repository are implementation complete. The product is **not production ready** until the human checkpoints below are evidenced outside the repository.

Do not treat green local CI as launch authorization.

## Eight release seams

| id | Journey | Automated seam |
|---|---|---|
| create-account | Create and persist a private Trip | `apps/web/e2e/auth.spec.ts` |
| structure-itinerary | Structure itinerary and Free Time | `apps/web/e2e/planning.spec.ts` |
| collaborate | Collaborate with a guest | `apps/web/e2e/collaboration.spec.ts` |
| plan-places-map | Plan with Places, Map, and Routes | `apps/web/e2e/geography.spec.ts` |
| review-revise | Review and revise with Ambla | `apps/web/e2e/ambla.spec.ts` |
| ideas-inbox-overview | Complete planning destinations | `apps/web/e2e/planning-completion.spec.ts` |
| active-today | Use Today on an active day | `apps/web/e2e/today.spec.ts` |
| road-journey | Operate a Road Journey | `apps/web/e2e/journey.spec.ts` |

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

## Audit snapshot (implementation)

Covered in `docs/qa/Closed_Alpha_Release_Audit.md`. Domain distinctions, architecture boundaries, authorization, privacy redaction, realtime invalidation-only payloads, offline read-without-mutation, and Journey/Smart Stop separation are enforced by existing automated tests. No blocking Domain, architecture, security, privacy, accessibility, or data-loss finding is open in-repo (`docs/ops/Known_Issues.md`).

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

1. Keep treating this branch as implementation-complete, **not production ready**.
2. Provision the checkpoints above. Do not fabricate credentials in git.
3. Run `pnpm verify` and GitHub Actions on `main`.
4. Deploy staging via `docs/ops/Railway_Deploy.md`, then `node tooling/release/post-deploy-smoke.mjs`.
5. Complete `docs/ops/Backup_Restore.md` human checklist and the first restore drill.
6. Record device dogfood in `docs/qa/Dogfood.md`.
7. Only then re-evaluate the NFR Closed Alpha production gate.
