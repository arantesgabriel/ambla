CREATE TABLE "trip_invitation_acceptances" (
  "id" TEXT NOT NULL,
  "tripId" TEXT NOT NULL,
  "participantId" TEXT NOT NULL,
  "shareLinkId" TEXT NOT NULL,
  "quotaScoped" BOOLEAN NOT NULL DEFAULT FALSE,
  "acceptedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "trip_invitation_acceptances_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "trip_invitation_acceptances_tripId_fkey"
    FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "trip_invitation_acceptances_participantId_fkey"
    FOREIGN KEY ("participantId") REFERENCES "trip_participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "trip_invitation_acceptances_shareLinkId_fkey"
    FOREIGN KEY ("shareLinkId") REFERENCES "trip_share_links"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "trip_invitation_acceptances_participantId_key"
  ON "trip_invitation_acceptances"("participantId");
CREATE INDEX "trip_invitation_acceptances_tripId_acceptedAt_idx"
  ON "trip_invitation_acceptances"("tripId", "acceptedAt");
CREATE UNIQUE INDEX "one_guest_trip_invitation_acceptance"
  ON "trip_invitation_acceptances"("tripId")
  WHERE "quotaScoped" = TRUE;

-- Conservatively mark the quota consumed for legacy Guest-created Trips that
-- already have non-owner participation. The oldest participant is provenance;
-- no identities are merged and additional legacy participants remain intact.
INSERT INTO "trip_invitation_acceptances" (
  "id", "tripId", "participantId", "shareLinkId", "quotaScoped", "acceptedAt"
)
SELECT
  'legacy-' || candidate."participantId",
  candidate."tripId",
  candidate."participantId",
  candidate."shareLinkId",
  TRUE,
  candidate."joinedAt"
FROM (
  SELECT DISTINCT ON (participant."tripId")
    participant."id" AS "participantId",
    participant."tripId",
    participant."joinedAt",
    link."id" AS "shareLinkId"
  FROM "trip_participants" participant
  JOIN "trips" trip ON trip."id" = participant."tripId"
  JOIN LATERAL (
    SELECT "id"
    FROM "trip_share_links"
    WHERE "tripId" = participant."tripId"
    ORDER BY "createdAt" ASC, "id" ASC
    LIMIT 1
  ) link ON TRUE
  WHERE trip."creationOrigin" = 'GUEST' AND participant."isOwner" = FALSE
  ORDER BY participant."tripId", participant."joinedAt" ASC, participant."id" ASC
) candidate;
