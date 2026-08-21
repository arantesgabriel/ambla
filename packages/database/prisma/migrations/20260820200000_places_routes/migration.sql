-- CreateEnum
CREATE TYPE "TravelMode" AS ENUM ('CAR', 'TRAIN', 'FLIGHT', 'BUS', 'FERRY', 'WALK', 'OTHER');

-- CreateEnum
CREATE TYPE "TravelLegState" AS ENUM ('PLANNING', 'READY', 'ACTIVE', 'ARRIVED', 'CANCELLED');

-- CreateTable
CREATE TABLE "places" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "address" TEXT,
    "timezone" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "places_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "external_place_references" (
    "id" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "url" TEXT,

    CONSTRAINT "external_place_references_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "travel_legs" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "originItemId" TEXT NOT NULL,
    "destinationItemId" TEXT NOT NULL,
    "originPlaceId" TEXT,
    "destinationPlaceId" TEXT,
    "mode" "TravelMode" NOT NULL,
    "state" "TravelLegState" NOT NULL,
    "startDayId" TEXT,
    "endDayId" TEXT,
    "plannedDeparture" CHAR(5),
    "plannedArrival" CHAR(5),
    "createdByParticipantId" TEXT NOT NULL,
    "distanceMeters" INTEGER,
    "durationSeconds" INTEGER,
    "estimateLive" BOOLEAN NOT NULL DEFAULT false,
    "estimateConfidence" TEXT,
    "estimateProvider" TEXT,
    "estimateObservedAt" TIMESTAMPTZ(6),
    "originalAmount" DECIMAL(12,2),
    "originalCurrency" CHAR(3),
    "fxAmount" DECIMAL(12,2),
    "fxCurrency" CHAR(3),
    "fxSource" TEXT,
    "fxObservedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "travel_legs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "external_place_references_provider_externalId_key" ON "external_place_references"("provider", "externalId");

-- CreateIndex
CREATE INDEX "external_place_references_placeId_idx" ON "external_place_references"("placeId");

-- CreateIndex
CREATE INDEX "travel_legs_tripId_state_idx" ON "travel_legs"("tripId", "state");

-- AddForeignKey
ALTER TABLE "trip_items" ADD CONSTRAINT "trip_items_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "places"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "external_place_references" ADD CONSTRAINT "external_place_references_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "places"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "travel_legs" ADD CONSTRAINT "travel_legs_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "travel_legs" ADD CONSTRAINT "travel_legs_originItemId_fkey" FOREIGN KEY ("originItemId") REFERENCES "trip_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "travel_legs" ADD CONSTRAINT "travel_legs_destinationItemId_fkey" FOREIGN KEY ("destinationItemId") REFERENCES "trip_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "travel_legs" ADD CONSTRAINT "travel_legs_originPlaceId_fkey" FOREIGN KEY ("originPlaceId") REFERENCES "places"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "travel_legs" ADD CONSTRAINT "travel_legs_destinationPlaceId_fkey" FOREIGN KEY ("destinationPlaceId") REFERENCES "places"("id") ON DELETE SET NULL ON UPDATE CASCADE;
