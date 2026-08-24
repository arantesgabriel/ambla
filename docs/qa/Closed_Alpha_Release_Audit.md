# Closed Alpha release audit

Historical implementation self-assessment for tickets 01–35. It is superseded by
`docs/qa/Implementation_Audit_2026-08-21.md` and `docs/qa/Remediation_Tracker.md`; the checked items
below are not current release evidence. External provisioning remains **not production ready**.

## Domain

- [x] Booking ≠ TripItem
- [x] Confirmed ≠ Fixed; Flexible ≠ Unspecified
- [x] User ≠ GuestIdentity ≠ TripParticipant
- [x] SmartStopCandidate ≠ RouteStop
- [x] CurrentPositionContext ≠ LocationHistory
- [x] TripProposal ≠ official Trip; provider fact ≠ domain truth
- [x] Ambla never writes persistence directly; Apply is explicit

## Architecture

- [x] `packages/domain` has no Prisma/Fastify/Next.js/Better Auth/Google/OpenRouter/pg-boss/Sentry/Railway imports (`pnpm check:architecture`)
- [x] REST commands, realtime invalidation only, jobs for expensive work
- [x] `apps/api` is the sole Prisma migrate owner

## Security and privacy

- [x] Server-side Trip policy; cross-Trip isolation tests
- [x] No password authentication
- [x] CSRF, CORS allowlist, security headers, SSRF fail-closed
- [x] Tokens hashed; redaction of share/guest/magic-link tokens, booking codes, payment, precise location, AI prompts
- [x] LGPD access/correction/export/deletion paths
- [x] OpenRouter ZDR/allowlist fail-closed when misconfigured

## Database and recovery

- [x] PostgreSQL 18 migrations reconstruct empty databases; N−1 upgrade harness
- [x] Backup scripts restore into a sibling database first (`docs/ops/Backup_Restore.md`)
- [ ] Human restore drill (blocks production durability)

## Realtime, offline, Journey

- [x] WebSocket payload is `{ tripId, revision }` only
- [x] Offline cache is per-user read; no mutation queue
- [x] TravelLeg ≠ RoutePlan; versioned plans; protected anchors

## UI / design thesis

- [x] Ambla is not a primary navigation tab
- [x] Timeline is the itinerary signature; Today and Journey stay low-attention
- [x] No AI neon/credits/gamification; WCAG 2.2 AA automated Critical/Serious = 0 on critical flows
- [ ] VoiceOver + Safari iOS / Chrome Android remain human (`docs/qa/Closed_Alpha_Manual_Smoke.md`)

## Authorization

- [x] VIEW / PARTICIPATE / EDIT matrix
- [x] Outsider and cross-Trip requests fail closed

In-repo P1 remediation is complete. See `docs/qa/Remediation_Tracker.md`. External provisioning,
device dogfood, provider-policy verification and the real restore drill remain pending.
