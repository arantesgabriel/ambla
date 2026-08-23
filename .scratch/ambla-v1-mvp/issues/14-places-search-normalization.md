# 14 — Add a real place through provider-normalized search

**Status:** done

## Milestone

M3

## Parent spec

`.scratch/ambla-v1-mvp/spec.md`

## Blocked by

07 — Timeline; 12 — Revision/history

## Source of truth

- `CONTEXT.md` and `AGENTS.md`
- Relevant root contracts and detailed canonical documents for M3
- `docs/implementation/Implementation_Strategy.md`

## User outcome

A traveler searches a Google place, reviews normalized facts, and adds it while manual entry remains available on failure.

## What to build

Define PlaceSearch/Details ports, internal Place and ExternalPlaceReference mapping, Google Places adapter with Field Masks/progressive enrichment, safe caching/telemetry, search UI, and degradation fixture.

## Domain constraints

Place ≠ TripItem; provider identity/facts never become Domain types or overwrite user-confirmed truth.

## UX constraints

Manual entry always visible; confidence/source/freshness language; accessible autocomplete.

## NFR constraints

Server key isolated, timeout/cancellation/retry policy, cost attribution without private payloads.

## Acceptance criteria

- [x] Minimal search results normalize into AMBLA types and selected Place can back a TripItem.
- [x] Provider-specific types do not cross port boundary.
- [x] Places timeout/error returns manual path and preserves entered data.
- [x] Deep enrichment is not requested before candidate selection.

## Tests

Adapter contract fixtures; normalization unit; API integration; accessible search UI.

## Out of scope

Map rendering, routes, multi-provider geo.

## Risk

MEDIUM

## Done when

Acceptance criteria pass; applicable unit, real-PostgreSQL integration, API, E2E, negative/security, accessibility, lint, typecheck, build, migration, architecture, privacy, and review gates are green; findings are resolved or explicitly non-blocking.

## Comments

2026-08-20 — Place ≠ TripItem. Google Places adapter uses a minimal Field Mask; search degrades to the always-visible manual title. Selected candidates become AMBLA Places with hashed Google ids kept as ExternalPlaceReference only.

2026-08-23 — Revalidated adapter normalization/minimal Field Mask/degradation fixtures, Application provider-port boundary, and API persistence of a selected normalized Place onto a TripItem.
