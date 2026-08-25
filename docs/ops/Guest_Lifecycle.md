# Guest lifecycle and recovery

GuestIdentity is not a User. Session expiry is not deletion.

## Recovery credentials

- Issued as an HttpOnly `ambla.guest_recovery` cookie when a first Guest Trip is created, and rotated on successful recover.
- Stored only as a hash. The raw token is never logged and never rendered.
- Consume is single-use and fail-closed. Nickname, Trip id, or asserted personal data cannot recover access.
- Outstanding unused credentials remain valid until used, expired, or revoked.

## Report-only cleanup

The worker queue `ambla.guest-lifecycle-report` runs daily (`0 6 * * *`) with concurrency 1.

It classifies guests (accessible / recoverable / soft-expired / irrecoverable / claimed) and writes `guest_lifecycle_reports`. It does **not** purge, anonymize, or release quota. Archive, cancel, or PAST alone never frees the one Guest-created Trip slot.

## Progressive Identity flag

`ENABLE_PROGRESSIVE_IDENTITY=true` (see `.env.example`) is the Closed Alpha default together with `NEXT_PUBLIC_PROGRESSIVE_IDENTITY=true`.

Rollback: set both to `false`. That stops new Guest issuance, Guest sign-out/recover routes, and persist copy. It does **not** delete Guest rows, sessions, or outstanding recovery cookies.

Material purge is a future approved ticket, not this job.
