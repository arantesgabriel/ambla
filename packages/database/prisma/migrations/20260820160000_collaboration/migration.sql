-- Collaboration, bookings, revision history and guest identity.
CREATE TYPE "ShareLinkState" AS ENUM ('ACTIVE', 'REVOKED', 'EXPIRED');
CREATE TYPE "FlexibilityValue" AS ENUM ('FIXED', 'FLEXIBLE', 'UNSPECIFIED');
CREATE TYPE "ItemPriorityLevel" AS ENUM ('MUST_SEE', 'INTERESTED', 'IF_TIME');
CREATE TYPE "BookingType" AS ENUM ('FLIGHT', 'LODGING', 'TRAIN', 'RESTAURANT', 'ACTIVITY', 'RENTAL_CAR', 'OTHER');
CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED');
CREATE TYPE "BookingComponentType" AS ENUM ('SEGMENT', 'STAY', 'SEAT', 'TRANSFER', 'OTHER');
CREATE TYPE "ConstraintScope" AS ENUM ('TRIP', 'PARTICIPANT');
CREATE TYPE "ExecutionSource" AS ENUM ('MANUAL', 'AMBLA', 'SYSTEM');
CREATE TYPE "PacePreference" AS ENUM ('RELAXED', 'BALANCED', 'PACKED');
CREATE TYPE "WalkingPreference" AS ENUM ('LOW', 'MODERATE', 'HIGH');
CREATE TYPE "BudgetSensitivity" AS ENUM ('LOW', 'MODERATE', 'HIGH');

CREATE TABLE "guest_identities" (
    "id" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "claimedByUserId" TEXT,
    "claimedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "guest_identities_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "guest_identities_claimedByUserId_idx" ON "guest_identities"("claimedByUserId");

ALTER TABLE "guest_identities"
    ADD CONSTRAINT "guest_identities_claimedByUserId_fkey"
    FOREIGN KEY ("claimedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "trip_participants"
    ALTER COLUMN "userId" DROP NOT NULL;

ALTER TABLE "trip_participants"
    ADD COLUMN "guestIdentityId" TEXT;

ALTER TABLE "trip_participants"
    ADD CONSTRAINT "trip_participants_guestIdentityId_fkey"
    FOREIGN KEY ("guestIdentityId") REFERENCES "guest_identities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "trip_participants"
    ADD CONSTRAINT "trip_participants_identity_chk"
    CHECK ("userId" IS NOT NULL OR "guestIdentityId" IS NOT NULL);

CREATE UNIQUE INDEX "trip_participants_tripId_guestIdentityId_key"
    ON "trip_participants"("tripId", "guestIdentityId");

CREATE INDEX "trip_participants_guestIdentityId_state_idx"
    ON "trip_participants"("guestIdentityId", "state");

CREATE TABLE "trip_share_links" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "accessLevel" "ParticipantAccessLevel" NOT NULL,
    "createdByParticipantId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    "expiresAt" TIMESTAMPTZ(6),
    "revokedAt" TIMESTAMPTZ(6),
    CONSTRAINT "trip_share_links_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "trip_share_links_tokenHash_key" ON "trip_share_links"("tokenHash");
CREATE UNIQUE INDEX "trip_share_links_codeHash_key" ON "trip_share_links"("codeHash");
CREATE INDEX "trip_share_links_tripId_idx" ON "trip_share_links"("tripId");

ALTER TABLE "trip_share_links"
    ADD CONSTRAINT "trip_share_links_tripId_fkey"
    FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "guest_sessions" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "guestIdentityId" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    "lastActiveAt" TIMESTAMPTZ(6) NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "revokedAt" TIMESTAMPTZ(6),
    CONSTRAINT "guest_sessions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "guest_sessions_tokenHash_key" ON "guest_sessions"("tokenHash");
CREATE INDEX "guest_sessions_guestIdentityId_idx" ON "guest_sessions"("guestIdentityId");
CREATE INDEX "guest_sessions_tripId_participantId_idx" ON "guest_sessions"("tripId", "participantId");

ALTER TABLE "guest_sessions"
    ADD CONSTRAINT "guest_sessions_guestIdentityId_fkey"
    FOREIGN KEY ("guestIdentityId") REFERENCES "guest_identities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "guest_sessions"
    ADD CONSTRAINT "guest_sessions_participantId_fkey"
    FOREIGN KEY ("participantId") REFERENCES "trip_participants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "guest_sessions"
    ADD CONSTRAINT "guest_sessions_tripId_fkey"
    FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "trip_profiles" (
    "tripId" TEXT NOT NULL,
    "pace" "PacePreference",
    "walkingPreference" "WalkingPreference",
    "budgetSensitivity" "BudgetSensitivity",
    "earliestStart" CHAR(5),
    "latestEnd" CHAR(5),
    "interests" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "transportPreferences" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    CONSTRAINT "trip_profiles_pkey" PRIMARY KEY ("tripId")
);

ALTER TABLE "trip_profiles"
    ADD CONSTRAINT "trip_profiles_tripId_fkey"
    FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "participant_trip_profiles" (
    "tripParticipantId" TEXT NOT NULL,
    "pace" "PacePreference",
    "walkingPreference" "WalkingPreference",
    "budgetSensitivity" "BudgetSensitivity",
    "interests" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "transportPreferences" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    CONSTRAINT "participant_trip_profiles_pkey" PRIMARY KEY ("tripParticipantId")
);

ALTER TABLE "participant_trip_profiles"
    ADD CONSTRAINT "participant_trip_profiles_tripParticipantId_fkey"
    FOREIGN KEY ("tripParticipantId") REFERENCES "trip_participants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "travel_constraints" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "scope" "ConstraintScope" NOT NULL,
    "targetId" TEXT,
    "type" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "strength" TEXT NOT NULL DEFAULT 'HARD',
    "source" TEXT NOT NULL DEFAULT 'TRAVELER',
    "createdByParticipantId" TEXT,
    CONSTRAINT "travel_constraints_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "travel_constraints_tripId_scope_idx" ON "travel_constraints"("tripId", "scope");

ALTER TABLE "travel_constraints"
    ADD CONSTRAINT "travel_constraints_tripId_fkey"
    FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "trip_items"
    ADD COLUMN "assignedParticipantIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "flexibilityPlace" "FlexibilityValue" NOT NULL DEFAULT 'UNSPECIFIED',
    ADD COLUMN "flexibilityDate" "FlexibilityValue" NOT NULL DEFAULT 'UNSPECIFIED',
    ADD COLUMN "flexibilityStartTime" "FlexibilityValue" NOT NULL DEFAULT 'UNSPECIFIED',
    ADD COLUMN "flexibilityEndTime" "FlexibilityValue" NOT NULL DEFAULT 'UNSPECIFIED',
    ADD COLUMN "flexibilityDuration" "FlexibilityValue" NOT NULL DEFAULT 'UNSPECIFIED',
    ADD COLUMN "flexibilityParticipants" "FlexibilityValue" NOT NULL DEFAULT 'UNSPECIFIED';

CREATE TABLE "participant_item_priorities" (
    "tripParticipantId" TEXT NOT NULL,
    "tripItemId" TEXT NOT NULL,
    "level" "ItemPriorityLevel" NOT NULL,
    CONSTRAINT "participant_item_priorities_pkey" PRIMARY KEY ("tripParticipantId", "tripItemId")
);

CREATE INDEX "participant_item_priorities_tripItemId_idx" ON "participant_item_priorities"("tripItemId");

ALTER TABLE "participant_item_priorities"
    ADD CONSTRAINT "participant_item_priorities_tripParticipantId_fkey"
    FOREIGN KEY ("tripParticipantId") REFERENCES "trip_participants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "participant_item_priorities"
    ADD CONSTRAINT "participant_item_priorities_tripItemId_fkey"
    FOREIGN KEY ("tripItemId") REFERENCES "trip_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "bookings" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "type" "BookingType" NOT NULL,
    "provider" TEXT,
    "confirmationCode" TEXT,
    "status" "BookingStatus" NOT NULL,
    "totalAmount" DECIMAL(12, 2),
    "totalCurrency" CHAR(3),
    "sourceReferenceId" TEXT,
    "createdByParticipantId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "bookings_tripId_status_idx" ON "bookings"("tripId", "status");

ALTER TABLE "bookings"
    ADD CONSTRAINT "bookings_tripId_fkey"
    FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "booking_components" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "type" "BookingComponentType" NOT NULL,
    "status" "BookingStatus" NOT NULL,
    "startLocalDate" DATE,
    "startLocalTime" CHAR(5),
    "endLocalDate" DATE,
    "endLocalTime" CHAR(5),
    "timezone" TEXT,
    "originPlaceId" TEXT,
    "destinationPlaceId" TEXT,
    "placeId" TEXT,
    "participantIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "tripItemId" TEXT,
    CONSTRAINT "booking_components_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "booking_components_bookingId_idx" ON "booking_components"("bookingId");

ALTER TABLE "booking_components"
    ADD CONSTRAINT "booking_components_bookingId_fkey"
    FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "booking_components"
    ADD CONSTRAINT "booking_components_tripItemId_fkey"
    FOREIGN KEY ("tripItemId") REFERENCES "trip_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "change_records" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "actorParticipantId" TEXT NOT NULL,
    "executionSource" "ExecutionSource" NOT NULL,
    "summary" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "change_records_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "change_records_tripId_revision_idx" ON "change_records"("tripId", "revision");

ALTER TABLE "change_records"
    ADD CONSTRAINT "change_records_tripId_fkey"
    FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "command_idempotency" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "responseJson" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "command_idempotency_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "command_idempotency_participantId_key_key" ON "command_idempotency"("participantId", "key");
CREATE INDEX "command_idempotency_tripId_idx" ON "command_idempotency"("tripId");

ALTER TABLE "command_idempotency"
    ADD CONSTRAINT "command_idempotency_tripId_fkey"
    FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;
