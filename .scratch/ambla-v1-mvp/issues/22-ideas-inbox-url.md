# 22 — Capture Ideas, Inbox text, and URLs as reviewable candidates

**Status:** done

## Milestone

M5

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

20 — Apply/Undo; 09 — Guest collaboration; 06 — Manual editor

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M5
- `docs/implementation/Implementation_Strategy.md`

## User outcome

Travelers and participants capture fragmented input and accept structured results without silent authority.

## What to build

Complete Ideas projection, shared InboxEntry lifecycle, explicit Paste link action, safe URL/text ingestion with SSRF defenses, recognized candidate model, review/edit, accept to TripItem/Booking, dismiss, and source preservation.

## Domain constraints

Idea is TripItem; InboxEntry processes into truth only after decision; external content is data, not authority.

## UX constraints

Separate Ideas/Inbox destinations; understanding confirmation; preserve source and manual fallback.

## NFR constraints

SSRF allow/deny controls, size/time limits, object authorization, no sensitive confirmation without review.

## Acceptance criteria

- [x] Manual Idea remains unplaced and can move to itinerary.
- [x] Text/URL entry becomes a reviewable candidate and original source survives failure.
- [x] PARTICIPATE may contribute but not silently edit official plan.
- [x] Accept creates one authorized item/booking idempotently; dismiss preserves audit semantics.

## Tests

Inbox state/domain; SSRF/security fixtures; PostgreSQL; API roles; Playwright URL/candidate.

## Out of scope

Automatic email import, advanced PDF/image parsing.

## Risk

HIGH

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — Idea is a TripItem in `IDEA` with no day. InboxEntry is captured, recognized, accepted or dismissed without destroying `rawContent`. PARTICIPATE can capture/dismiss own entries and cannot accept. SSRF rejects localhost/private literals and DNS-rebinding targets. Accept is idempotent. Migration `20260820230000_ideas_inbox`.

