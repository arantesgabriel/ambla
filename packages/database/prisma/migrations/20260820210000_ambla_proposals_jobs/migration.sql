-- CreateEnum
CREATE TYPE "AmblaProposalStatus" AS ENUM ('DRAFT', 'PRESENTED', 'APPLIED', 'DISMISSED', 'SUPERSEDED', 'UNDONE');

-- CreateEnum
CREATE TYPE "AmblaJobKind" AS ENUM ('BUILD', 'REVIEW', 'REPLAN');

-- CreateEnum
CREATE TYPE "AmblaJobStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "ambla_proposals" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "createdByParticipantId" TEXT NOT NULL,
    "status" "AmblaProposalStatus" NOT NULL,
    "baseRevision" INTEGER NOT NULL,
    "scope" TEXT NOT NULL DEFAULT 'TRIP',
    "scopeId" TEXT,
    "changeSet" JSONB NOT NULL,
    "inverseChangeSet" JSONB,
    "reasons" JSONB NOT NULL,
    "evidence" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    "presentedAt" TIMESTAMPTZ(6),
    "appliedAt" TIMESTAMPTZ(6),
    "dismissedAt" TIMESTAMPTZ(6),
    "supersededAt" TIMESTAMPTZ(6),
    "undoneAt" TIMESTAMPTZ(6),

    CONSTRAINT "ambla_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ambla_jobs" (
    "id" TEXT NOT NULL,
    "tripId" TEXT,
    "kind" "AmblaJobKind" NOT NULL,
    "status" "AmblaJobStatus" NOT NULL,
    "actorParticipantId" TEXT,
    "actorUserId" TEXT,
    "correlationId" TEXT,
    "payload" JSONB NOT NULL,
    "resultJson" TEXT,
    "retryGuidance" TEXT,
    "errorCategory" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ambla_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ambla_usage_events" (
    "id" TEXT NOT NULL,
    "tripId" TEXT,
    "capability" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "latencyMs" INTEGER NOT NULL,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "structuredOutputValid" BOOLEAN NOT NULL,
    "errorCategory" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ambla_usage_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ambla_proposals_tripId_status_idx" ON "ambla_proposals"("tripId", "status");

-- CreateIndex
CREATE INDEX "ambla_jobs_tripId_status_idx" ON "ambla_jobs"("tripId", "status");

-- CreateIndex
CREATE INDEX "ambla_usage_events_createdAt_idx" ON "ambla_usage_events"("createdAt");

-- AddForeignKey
ALTER TABLE "ambla_proposals" ADD CONSTRAINT "ambla_proposals_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ambla_jobs" ADD CONSTRAINT "ambla_jobs_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;
