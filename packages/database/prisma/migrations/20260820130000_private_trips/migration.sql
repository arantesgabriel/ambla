-- Private Trip and the owner participant. Phase is derived, never stored.
CREATE TYPE "TripAdministrativeState" AS ENUM ('OPEN', 'ARCHIVED', 'CANCELLED');
CREATE TYPE "ParticipantAccessLevel" AS ENUM ('VIEW', 'PARTICIPATE', 'EDIT');
CREATE TYPE "ParticipantState" AS ENUM ('ACTIVE', 'LEFT', 'REMOVED');

CREATE TABLE "trips" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "defaultCurrency" CHAR(3) NOT NULL,
    "startDate" DATE,
    "endDate" DATE,
    "administrativeState" "TripAdministrativeState" NOT NULL,
    "ownerParticipantId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "archivedAt" TIMESTAMPTZ(6),
    "cancelledAt" TIMESTAMPTZ(6),
    CONSTRAINT "trips_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "trips_administrativeState_updatedAt_idx" ON "trips"("administrativeState", "updatedAt");

CREATE TABLE "trip_participants" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "accessLevel" "ParticipantAccessLevel" NOT NULL,
    "isOwner" BOOLEAN NOT NULL,
    "state" "ParticipantState" NOT NULL,
    "joinedAt" TIMESTAMPTZ(6) NOT NULL,
    "leftAt" TIMESTAMPTZ(6),
    "removedAt" TIMESTAMPTZ(6),
    CONSTRAINT "trip_participants_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "trip_participants_tripId_userId_key" ON "trip_participants"("tripId", "userId");
CREATE INDEX "trip_participants_userId_state_idx" ON "trip_participants"("userId", "state");
CREATE INDEX "trip_participants_tripId_state_idx" ON "trip_participants"("tripId", "state");
CREATE UNIQUE INDEX "trip_participants_one_active_owner"
    ON "trip_participants"("tripId")
    WHERE "isOwner" = TRUE AND "state" = 'ACTIVE';

ALTER TABLE "trip_participants"
    ADD CONSTRAINT "trip_participants_tripId_fkey"
    FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "trip_participants"
    ADD CONSTRAINT "trip_participants_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
