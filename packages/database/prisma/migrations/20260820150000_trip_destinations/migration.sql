-- Repeatable TripDestinations. Same Place may back more than one destination later.
CREATE TABLE "trip_destinations" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "placeId" TEXT,
    "order" INTEGER NOT NULL,
    "arrivalDate" DATE,
    "departureDate" DATE,
    "notes" TEXT,
    CONSTRAINT "trip_destinations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "trip_destinations_tripId_order_idx" ON "trip_destinations"("tripId", "order");

ALTER TABLE "trip_destinations"
    ADD CONSTRAINT "trip_destinations_tripId_fkey"
    FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "trip_days"
    ADD COLUMN "primaryDestinationId" TEXT;

ALTER TABLE "trip_days"
    ADD CONSTRAINT "trip_days_primaryDestinationId_fkey"
    FOREIGN KEY ("primaryDestinationId") REFERENCES "trip_destinations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "trip_items"
    ADD COLUMN "destinationId" TEXT;

ALTER TABLE "trip_items"
    ADD CONSTRAINT "trip_items_destinationId_fkey"
    FOREIGN KEY ("destinationId") REFERENCES "trip_destinations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
