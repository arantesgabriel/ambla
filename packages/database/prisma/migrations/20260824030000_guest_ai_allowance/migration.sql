CREATE TABLE "guest_ai_allowances" (
  "guestIdentityId" TEXT NOT NULL,
  "used" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "guest_ai_allowances_pkey" PRIMARY KEY ("guestIdentityId"),
  CONSTRAINT "guest_ai_allowances_guestIdentityId_fkey"
    FOREIGN KEY ("guestIdentityId") REFERENCES "guest_identities"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "guest_ai_allowances_used_nonnegative" CHECK ("used" >= 0)
);
