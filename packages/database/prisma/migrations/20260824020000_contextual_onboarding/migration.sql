ALTER TABLE "users"
  ADD COLUMN "onboardingVersion" INTEGER,
  ADD COLUMN "onboardingCompletedAt" TIMESTAMPTZ(6),
  ADD COLUMN "onboardingCompletedIntents" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "guest_identities"
  ADD COLUMN "onboardingVersion" INTEGER,
  ADD COLUMN "onboardingCompletedAt" TIMESTAMPTZ(6),
  ADD COLUMN "onboardingCompletedIntents" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
