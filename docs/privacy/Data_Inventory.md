# AMBLA operational data inventory

Canonical privacy NFRs remain in `docs/nfr/Non_Functional_Requirements.md`. This file is the
Closed Alpha processing inventory used by `/v1/privacy/inventory` and the Privacy rights UI.

Legal bases cite LGPD Art. 7. None of these categories rely on generic consent for everything.

| Category | Purpose | Legal basis | Retention |
|---|---|---|---|
| Account identity | Authenticate the traveler and keep a private AMBLA User distinct from AuthIdentity. | LGPD Art. 7, V — performance of the travel-companion contract | Until account deletion, then primary data is purged within 30 days |
| Trip content | Store Trips, items, days, destinations, and itinerary truth the traveler created. | LGPD Art. 7, V — performance of the travel-companion contract | Until the traveler deletes the Trip or account, subject to 30-day purge |
| Collaboration | Record TripParticipants, GuestIdentities, and hashed share capabilities. | LGPD Art. 7, V — performance of the travel-companion contract | While the Trip remains, then purge with the account except hashed capability logs |
| Bookings | Keep Booking records independent of TripItems, including confirmation codes at rest. | LGPD Art. 7, V — performance of the travel-companion contract | Until Trip or account deletion, then purge within 30 days |
| Ambla operational telemetry | Record provider, model, latency, token counts, and validation — never raw prompts. | LGPD Art. 7, IX — legitimate interest in operating a private AI capability | 30 days of operational telemetry by default |
| Provider cost telemetry | Attribute monthly provider spend by environment, capability, and estimated cost — never prompts or precise location. | LGPD Art. 7, IX — legitimate interest in controlling provider cost | 30 days of operational telemetry by default |
| Operational logs | Correlate requests and failures without tokens, precise location, or private AI text. | LGPD Art. 7, IX — legitimate interest in security and reliability | 30 days by default |
| Foreground location | Optionally enrich Today and Road Journey while the app is in the foreground. | LGPD Art. 7, I — specific consent for optional foreground CurrentPositionContext | Ephemeral session context only — CurrentPositionContext is never LocationHistory |
| Privacy requests | Record access, correction, export, and deletion requests and purge timing. | LGPD Art. 7, II — legal obligation to evidence data-subject rights | Lawful evidence of the request after primary personal data is purged |

Rights paths:

- Access: signed-in `GET /v1/me` and the Privacy page inventory.
- Correction: `PATCH /v1/me`.
- Export: `GET /v1/me/export`.
- Deletion: `POST /v1/me/deletion-requests`, with primary-data purge due in 30 days.

Never permanently log raw share tokens, GuestSession tokens, Magic Link tokens, booking
confirmation codes, payment data, raw precise location, or full private AI prompts/outputs.
