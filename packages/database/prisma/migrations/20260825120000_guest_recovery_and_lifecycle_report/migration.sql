-- Guest recovery credentials (hash-at-rest) and report-only lifecycle snapshots.
-- Outstanding credentials remain valid until used, expired, or revoked; disabling
-- issuance/consumption leaves existing Guest data untouched.

CREATE TABLE "guest_recovery_credentials" (
    "id" TEXT NOT NULL,
    "secretHash" TEXT NOT NULL,
    "guestIdentityId" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "issuedAt" TIMESTAMPTZ(6) NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "usedAt" TIMESTAMPTZ(6),
    "revokedAt" TIMESTAMPTZ(6),

    CONSTRAINT "guest_recovery_credentials_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "guest_recovery_credentials_secretHash_key" ON "guest_recovery_credentials"("secretHash");
CREATE INDEX "guest_recovery_credentials_guestIdentityId_usedAt_revokedAt_expiresAt_idx" ON "guest_recovery_credentials"("guestIdentityId", "usedAt", "revokedAt", "expiresAt");

ALTER TABLE "guest_recovery_credentials" ADD CONSTRAINT "guest_recovery_credentials_guestIdentityId_fkey" FOREIGN KEY ("guestIdentityId") REFERENCES "guest_identities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "guest_lifecycle_reports" (
    "id" TEXT NOT NULL,
    "guestIdentityId" TEXT NOT NULL,
    "phase" TEXT NOT NULL,
    "wouldAnonymizeSharedHistory" BOOLEAN NOT NULL,
    "wouldPreserveSharedHistory" BOOLEAN NOT NULL,
    "wouldReleaseQuota" BOOLEAN NOT NULL DEFAULT false,
    "lastSessionEndedAt" TIMESTAMPTZ(6),
    "recoveryUntil" TIMESTAMPTZ(6),
    "softExpiryUntil" TIMESTAMPTZ(6),
    "reportedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "guest_lifecycle_reports_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "guest_lifecycle_reports_reportedAt_idx" ON "guest_lifecycle_reports"("reportedAt");
CREATE INDEX "guest_lifecycle_reports_phase_reportedAt_idx" ON "guest_lifecycle_reports"("phase", "reportedAt");
