-- CreateEnum
CREATE TYPE "InboxEntryStatus" AS ENUM ('UNPROCESSED', 'RECOGNIZED', 'PROCESSED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "InboxContentType" AS ENUM ('TEXT', 'URL');

-- CreateTable
CREATE TABLE "inbox_entries" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "rawContent" TEXT NOT NULL,
    "contentType" "InboxContentType" NOT NULL,
    "sourceUrl" TEXT,
    "status" "InboxEntryStatus" NOT NULL,
    "createdByParticipantId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "processedAt" TIMESTAMPTZ(6),
    "processedIntoTripItemId" TEXT,
    "processedIntoBookingId" TEXT,
    "candidate" JSONB,
    "extractionFailed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "inbox_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inbox_entries_tripId_status_idx" ON "inbox_entries"("tripId", "status");

-- AddForeignKey
ALTER TABLE "inbox_entries" ADD CONSTRAINT "inbox_entries_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;
