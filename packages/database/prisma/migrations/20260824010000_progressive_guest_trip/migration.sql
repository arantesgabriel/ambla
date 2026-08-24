ALTER TABLE "trips"
  ADD COLUMN "creationOrigin" TEXT,
  ADD COLUMN "guestCreatedByIdentityId" TEXT,
  ADD COLUMN "guestClaimable" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "guest_sessions"
  ADD COLUMN "creationIntentHash" TEXT;

UPDATE "trips"
SET "creationOrigin" = 'REGISTERED'
WHERE "creationOrigin" IS NULL;

CREATE INDEX "trips_guestCreatedByIdentityId_guestClaimable_idx"
  ON "trips"("guestCreatedByIdentityId", "guestClaimable");

CREATE UNIQUE INDEX "trips_one_claimable_guest_created_idx"
  ON "trips"("guestCreatedByIdentityId")
  WHERE "guestCreatedByIdentityId" IS NOT NULL AND "guestClaimable" = true;

CREATE UNIQUE INDEX "guest_sessions_creationIntentHash_key"
  ON "guest_sessions"("creationIntentHash");

ALTER TABLE "trips"
  ADD CONSTRAINT "trips_guestCreatedByIdentityId_fkey"
  FOREIGN KEY ("guestCreatedByIdentityId") REFERENCES "guest_identities"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
