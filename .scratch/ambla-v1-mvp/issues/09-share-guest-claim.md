# 09 — Share a Trip with a guest and preserve identity through account claim

**Status:** done

## Milestone

M2

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

08 — Participant policy/profiles; 04 — Passwordless auth

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M2
- `docs/implementation/Implementation_Strategy.md`

## User outcome

An owner shares a Trip by link/code; a guest joins without registration and later claims an account without losing contributions.

## What to build

Implement hashed TripShareLink token/code lifecycle, default PARTICIPATE permission, GuestIdentity, finite/revocable GuestSession cookie, join flow, revoke/expire behavior, and atomic guest-to-User claim.

## Domain constraints

ShareLink grants join permission, not identity; claim preserves TripParticipant ID and history.

## UX constraints

Guest resolves access then nickname; revoked/expired states are clear; auth later does not feel like rejoining.

## NFR constraints

High entropy, hashes at rest, Secure HttpOnly cookies, join rate limit, no raw-token logs, cross-Trip isolation.

## Acceptance criteria

- [x] Guest joins by active link or code without account and returns as same participant.
- [x] Revoked/expired link and revoked session deny access safely.
- [x] Account claim keeps participant identity and contributions.
- [x] Viewer/participant cannot manage sharing; outsider tokens cannot cross Trips.

## Tests

Token/claim domain tests; real DB transactions; API security negatives; Playwright join/claim.

## Out of scope

Comments/activity feed, public links.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — Share secrets returned once; hashes at rest. Guest cookie `ambla.guest_session`. Join + claim keep the same `TripParticipant` id. Playwright `e2e/collaboration.spec.ts` covers join without password.

2026-08-21 — Reopened by implementation audit. The production join path serialized the
GuestSession cookie without `Secure`; the frontend claim journey also remains future Phase 2 work.
Phase 1 evidence is tracked as SI-02 in `docs/qa/Remediation_Tracker.md`.

2026-08-21 — SI-02 complete: production GuestSession cookies are Secure, HttpOnly and SameSite=Lax.
Ticket remains in progress because the frontend account-claim journey is Phase 2 scope.

2026-08-21 — Phase 2 complete. The browser records the pending Trip after guest join and, after
Google or Magic Link authentication, atomically claims the existing participant and returns to the
Trip. Playwright proves a single claim under React Strict Mode without creating a second traveler.
