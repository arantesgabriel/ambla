CREATE TABLE "resumable_entry_intents" (
    "id" TEXT NOT NULL,
    "guestIdentityId" TEXT NOT NULL,
    "browserBindingHash" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "draft" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "consumedAt" TIMESTAMPTZ(6),
    "cancelledAt" TIMESTAMPTZ(6),

    CONSTRAINT "resumable_entry_intents_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "resumable_entry_intents_browserBindingHash_key"
ON "resumable_entry_intents"("browserBindingHash");

CREATE INDEX "resumable_entry_intents_expiresAt_idx"
ON "resumable_entry_intents"("expiresAt");

CREATE INDEX "resumable_entry_intents_guestIdentityId_consumedAt_cancelledAt_idx"
ON "resumable_entry_intents"("guestIdentityId", "consumedAt", "cancelledAt");

ALTER TABLE "resumable_entry_intents"
ADD CONSTRAINT "resumable_entry_intents_guestIdentityId_fkey"
FOREIGN KEY ("guestIdentityId") REFERENCES "guest_identities"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
