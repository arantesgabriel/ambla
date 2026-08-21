# Known issues

No P1 or high-risk launch blocker is open in this repository. Items below are residual and explicitly non-blocking for implementation completeness. They do **not** authorize production.

## Non-blocking

- Hydration warning on `/trips/new` when `sessionStorage` already holds a pre-auth draft.
- Inbox Accept UI creates an Idea; booking/itinerary accept remain available on the API.
- Google Maps canvas requires a browser key; textual Timeline remains the accessible equivalent.
- Live ECB FX, Weather, and fuel adapters stay fail-closed without provisioned sources.
- Sentry client is lazy; errors before the chunk loads may be missed. Core Trip must not depend on Sentry.
- Service worker caches the shell; authenticated snapshots live in per-user `localStorage`.
- First production restore drill, device dogfood, provider-policy verification, DNS, and Railway authorization remain human checkpoints (`docs/ops/Closed_Alpha_Evidence.md`).
