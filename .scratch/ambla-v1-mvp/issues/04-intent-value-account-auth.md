# 04 — Let a traveler reach Trip value before passwordless account persistence

**Status:** done

## Milestone

M1

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

02 — Typed config/PostgreSQL/health; 03 — Design foundations/shells

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M1
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler can begin a private Trip draft, see useful structured value, then use Google or Magic Link only when saving.

## What to build

Implement pre-auth draft state, Better Auth Google OAuth and Email Magic Link adapters, safe development email fixture, secure DB-backed sessions, account boundary, and persistence handoff without password auth.

## Domain constraints

AuthUser maps explicitly to AMBLA User; a User is not a TripParticipant; pre-auth draft is not official Trip truth.

## UX constraints

INTENT → VALUE → ACCOUNT; generic Magic Link response; preserve entered draft across auth.

## NFR constraints

Single-use ~15-minute hashed token, anti-enumeration, Secure HttpOnly SameSite=Lax session, 30d idle/90d absolute, auth rate limits.

## Acceptance criteria

- [x] A visitor structures a draft before authentication and is prompted only when saving.
- [x] Google and Magic Link paths establish the same AMBLA User seam.
- [x] Magic Link reuse/expiry and unknown-email enumeration attempts fail safely.
- [x] No password endpoint or UI exists.

## Tests

Auth application tests; API integration happy/negative/rate limit; Playwright draft-to-account.

## Out of scope

GuestSession, share links, production OAuth/email credentials.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

Implemented 2026-08-20. Pre-auth draft lives in sessionStorage. Better Auth exposes Google (when both credentials exist) and hashed Magic Link only. Sessions are HttpOnly/SameSite=Lax with 30-day idle and 90-day absolute checks. Production Google OAuth and transactional email remain a human checkpoint; development uses the mailbox fixture.

2026-08-21 — Phase 2 adds production Resend delivery behind typed fail-fast configuration, while
retaining the safe development mailbox. `/v1/me` now reports the actual Better Auth provider and
PostgreSQL integration proves Google and Magic Link reach the same AMBLA User boundary. Account
credentials and DNS verification remain human provisioning checkpoints; the implementation is ready.

2026-08-21 — Draft restoration now occurs after the hydration boundary. Playwright captures browser
page errors and proves reload restores the structured draft without an SSR/client mismatch.
