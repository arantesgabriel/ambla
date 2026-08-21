# 13 — Refresh collaborators from committed realtime Trip invalidations

**Status:** reopened

## Milestone

M2

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

12 — Revision/history concurrency

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M2
- `docs/implementation/Implementation_Strategy.md`

## User outcome

Two participants see committed Trip changes promptly without making WebSocket a command or truth source.

## What to build

Implement post-commit PostgreSQL NOTIFY, API WebSocket authentication/connection limits, small tripId/revision invalidations, client refetch, reconnect revision recovery, and feature fallback.

## Domain constraints

REST executes commands; PostgreSQL is truth; NOTIFY/WS is ephemeral change signal.

## UX constraints

Updates preserve local context and expose conflict rather than surprising overwrite.

## NFR constraints

Five sockets/user default, correlation, no sensitive payloads, degraded polling/refetch path.

## Acceptance criteria

- [ ] Notification occurs only after commit and carries no domain snapshot.
- [ ] Authorized client refetches current state; unauthorized subscriber is denied.
- [ ] Reconnect detects missed revision and recovers via REST.
- [ ] Realtime disabled/unavailable leaves collaboration functional via refresh.

## Tests

PostgreSQL NOTIFY integration; WS auth/security; client invalidation behavior.

## Out of scope

Presence, cursor sync, CRDT, command bus.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — `pg_notify('ambla_trip_changes')` after commit; `/v1/realtime` sends `{type, tripId, revision}` only. Client `useTripLive` refetches. `ENABLE_REALTIME=false` leaves REST usable. Default 5 sockets per actor.
