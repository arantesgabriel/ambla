# Closed Alpha dogfood

Human-only scenarios. Automated E2E covers Chromium plus a Firefox/WebKit critical matrix; this file records real-device results. Leave boxes unchecked until a named operator runs them.

## Fixtures

Use throwaway invited accounts. Do not commit session cookies, Magic Link URLs, or share tokens.

Suggested fixture Trip names:

- **Rome weekend** — city Timeline, Booking hotel, guest PARTICIPATE, Today on an ACTIVE day
- **Uberlândia → São Paulo** — Road Journey with a protected pickup anchor and one Smart Stop preview

## Journeys

- [ ] Registered traveler: Magic Link or Google → create private Trip → itinerary + Free Time → reopen
- [ ] Owner shares PARTICIPATE link → guest joins → claim account keeps the same TripParticipant
- [ ] Booking remains distinct from Timeline placement
- [ ] Places search or manual place → Map optional → Travel Leg estimate
- [ ] Ask Ambla (or unavailable state) → Fit preview → Dismiss; Apply only with confirmation; Undo
- [ ] Idea without day; Inbox paste; Overview next step
- [ ] Today Now/Next with Maps/location denied
- [ ] Airplane mode: previously loaded Trip/Today/Bookings still readable, labeled stale
- [ ] Journey driving vs journey vs arrival labels; replan keeps prior RoutePlan version

## Devices

- [ ] Safari iPhone
- [ ] Safari iPad
- [ ] Chrome Android
- [ ] VoiceOver + Safari on one critical flow (Timeline or Today)

Record date, operator, build SHA, and pass/fail in this file when executed. Device dogfood is a **HUMAN CHECKPOINT** and does not make the repository production ready by itself.
