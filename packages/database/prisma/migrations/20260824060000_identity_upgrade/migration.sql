CREATE TABLE "identity_upgrades" (
  "id" TEXT NOT NULL,
  "guestIdentityId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "result" JSONB NOT NULL,
  "upgradedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "identity_upgrades_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "identity_upgrades_guestIdentityId_key"
  ON "identity_upgrades"("guestIdentityId");
CREATE INDEX "identity_upgrades_userId_upgradedAt_idx"
  ON "identity_upgrades"("userId", "upgradedAt");

ALTER TABLE "identity_upgrades"
  ADD CONSTRAINT "identity_upgrades_guestIdentityId_fkey"
  FOREIGN KEY ("guestIdentityId") REFERENCES "guest_identities"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "identity_upgrades"
  ADD CONSTRAINT "identity_upgrades_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
