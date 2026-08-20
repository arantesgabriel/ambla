-- TripDay and TripItem. Destination foreign keys arrive with destinations.
CREATE TYPE "TripItemType" AS ENUM (
    'PLACE',
    'RESTAURANT',
    'LODGING',
    'ACTIVITY',
    'EVENT',
    'TRANSPORT',
    'CUSTOM',
    'FREE_TIME'
);
CREATE TYPE "TripItemStatus" AS ENUM ('IDEA', 'PLANNED', 'CONFIRMED', 'COMPLETED', 'SKIPPED');

CREATE TABLE "trip_days" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "date" DATE,
    "title" TEXT,
    "notes" TEXT,
    CONSTRAINT "trip_days_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "trip_days_tripId_ordinal_key" ON "trip_days"("tripId", "ordinal");
CREATE INDEX "trip_days_tripId_date_idx" ON "trip_days"("tripId", "date");

ALTER TABLE "trip_days"
    ADD CONSTRAINT "trip_days_tripId_fkey"
    FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "trip_items" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "type" "TripItemType" NOT NULL,
    "status" "TripItemStatus" NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "dayId" TEXT,
    "placeId" TEXT,
    "createdByParticipantId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "scheduledDate" DATE,
    "startTime" CHAR(5),
    "endTime" CHAR(5),
    "durationMinutes" INTEGER,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "deletedAt" TIMESTAMPTZ(6),
    CONSTRAINT "trip_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "trip_items_tripId_dayId_position_idx" ON "trip_items"("tripId", "dayId", "position");
CREATE INDEX "trip_items_tripId_deletedAt_idx" ON "trip_items"("tripId", "deletedAt");

ALTER TABLE "trip_items"
    ADD CONSTRAINT "trip_items_tripId_fkey"
    FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "trip_items"
    ADD CONSTRAINT "trip_items_dayId_fkey"
    FOREIGN KEY ("dayId") REFERENCES "trip_days"("id") ON DELETE SET NULL ON UPDATE CASCADE;
