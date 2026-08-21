-- CreateEnum
CREATE TYPE "StopPreference" AS ENUM ('FEW', 'BALANCED', 'FREQUENT');

-- CreateEnum
CREATE TYPE "DetourTolerance" AS ENUM ('MINIMAL', 'MODERATE', 'FLEXIBLE');

-- CreateEnum
CREATE TYPE "NightDrivingPreference" AS ENUM ('AVOID', 'ACCEPT', 'UNSPECIFIED');

-- CreateEnum
CREATE TYPE "InterestingStopsPreference" AS ENUM ('NONE', 'OCCASIONAL', 'OPEN');

-- CreateEnum
CREATE TYPE "EnergyType" AS ENUM ('GASOLINE', 'ETHANOL', 'DIESEL', 'HYBRID', 'ELECTRIC', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "RouteStopPurpose" AS ENUM ('COFFEE', 'MEAL', 'REST', 'FUEL', 'CHARGE', 'BATHROOM', 'OVERNIGHT', 'EXPERIENCE', 'PICKUP', 'CUSTOM');

-- CreateEnum
CREATE TYPE "RouteStopState" AS ENUM ('SUGGESTED', 'PLANNED', 'CONFIRMED', 'SKIPPED', 'COMPLETED');

-- CreateTable
CREATE TABLE "road_journey_profiles" (
    "travelLegId" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "stopPreference" "StopPreference" NOT NULL,
    "detourTolerance" "DetourTolerance" NOT NULL,
    "nightDrivingPreference" "NightDrivingPreference" NOT NULL,
    "interestingStopsPreference" "InterestingStopsPreference" NOT NULL,
    "energyType" "EnergyType" NOT NULL,
    "averageConsumption" DOUBLE PRECISION,
    "driverParticipantIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "road_journey_profiles_pkey" PRIMARY KEY ("travelLegId")
);

-- CreateTable
CREATE TABLE "route_plans" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "travelLegId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL,
    "distanceMeters" INTEGER,
    "drivingDurationSeconds" INTEGER,
    "estimatedJourneyDurationSeconds" INTEGER,
    "estimatedDeparture" CHAR(5),
    "estimatedArrival" CHAR(5),
    "routeGeometryReference" TEXT,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "route_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "route_stops" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "travelLegId" TEXT NOT NULL,
    "routePlanId" TEXT NOT NULL,
    "placeId" TEXT,
    "title" TEXT NOT NULL,
    "purposes" "RouteStopPurpose"[] DEFAULT ARRAY[]::"RouteStopPurpose"[],
    "state" "RouteStopState" NOT NULL,
    "position" INTEGER NOT NULL,
    "plannedWindow" TEXT,
    "plannedDurationMinutes" INTEGER,
    "flexibility" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "route_stops_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "road_journey_profiles_tripId_idx" ON "road_journey_profiles"("tripId");

-- CreateIndex
CREATE UNIQUE INDEX "route_plans_travelLegId_version_key" ON "route_plans"("travelLegId", "version");

-- CreateIndex
CREATE INDEX "route_plans_travelLegId_active_idx" ON "route_plans"("travelLegId", "active");

-- CreateIndex
CREATE INDEX "route_stops_routePlanId_position_idx" ON "route_stops"("routePlanId", "position");

-- AddForeignKey
ALTER TABLE "road_journey_profiles" ADD CONSTRAINT "road_journey_profiles_travelLegId_fkey" FOREIGN KEY ("travelLegId") REFERENCES "travel_legs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "road_journey_profiles" ADD CONSTRAINT "road_journey_profiles_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_plans" ADD CONSTRAINT "route_plans_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_plans" ADD CONSTRAINT "route_plans_travelLegId_fkey" FOREIGN KEY ("travelLegId") REFERENCES "travel_legs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_stops" ADD CONSTRAINT "route_stops_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_stops" ADD CONSTRAINT "route_stops_travelLegId_fkey" FOREIGN KEY ("travelLegId") REFERENCES "travel_legs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_stops" ADD CONSTRAINT "route_stops_routePlanId_fkey" FOREIGN KEY ("routePlanId") REFERENCES "route_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_stops" ADD CONSTRAINT "route_stops_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "places"("id") ON DELETE SET NULL ON UPDATE CASCADE;
