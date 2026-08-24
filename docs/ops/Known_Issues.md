# Known issues

The 2026-08-21 implementation audit findings are closed in `docs/qa/Remediation_Tracker.md`.
There is **no P1** remaining in the in-repository implementation. Items below are operational or
human checkpoints and do **not** authorize production.

## Non-blocking

- Inbox Accept UI creates an Idea; booking/itinerary accept remain available on the API.
- Google Maps canvas requires a browser key; textual Timeline remains the accessible equivalent.
- Weather, Google fuel prices, and ECB FX stay fail-closed when their external sources are not provisioned or unavailable.
- Sentry client is lazy; errors before the chunk loads may be missed. Core Trip must not depend on Sentry.
- Service worker caches the shell; authenticated snapshots live in per-user `localStorage`.
- First production restore drill, device dogfood, provider-policy verification, DNS, and Railway authorization remain human checkpoints (`docs/ops/Closed_Alpha_Evidence.md`).
