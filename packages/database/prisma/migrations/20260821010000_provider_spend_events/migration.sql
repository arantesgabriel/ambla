-- CreateTable
CREATE TABLE "provider_spend_events" (
    "id" TEXT NOT NULL,
    "environment" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "capability" TEXT NOT NULL,
    "estimatedCostUsd" DECIMAL(12,8) NOT NULL,
    "tripId" TEXT,
    "userId" TEXT,
    "model" TEXT,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "latencyMs" INTEGER,
    "success" BOOLEAN NOT NULL,
    "cacheOutcome" TEXT,
    "errorCategory" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "provider_spend_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "provider_spend_events_environment_createdAt_idx" ON "provider_spend_events"("environment", "createdAt");

-- CreateIndex
CREATE INDEX "provider_spend_events_provider_capability_createdAt_idx" ON "provider_spend_events"("provider", "capability", "createdAt");
