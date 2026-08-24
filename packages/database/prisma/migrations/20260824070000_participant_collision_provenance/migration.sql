-- Multiple historical invite acceptances may converge on one surviving participant.
DROP INDEX "trip_invitation_acceptances_participantId_key";
CREATE INDEX "trip_invitation_acceptances_participantId_idx"
  ON "trip_invitation_acceptances"("participantId");

CREATE TABLE "participant_merge_provenance" (
  "id" TEXT NOT NULL,
  "identityUpgradeId" TEXT NOT NULL,
  "tripId" TEXT NOT NULL,
  "survivorParticipantId" TEXT NOT NULL,
  "absorbedParticipantId" TEXT NOT NULL,
  "resolution" TEXT NOT NULL,
  "reassociatedCounts" JSONB NOT NULL,
  "mergedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "participant_merge_provenance_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "participant_merge_provenance_absorbedParticipantId_key"
  ON "participant_merge_provenance"("absorbedParticipantId");
CREATE INDEX "participant_merge_provenance_identityUpgradeId_tripId_idx"
  ON "participant_merge_provenance"("identityUpgradeId", "tripId");
CREATE INDEX "participant_merge_provenance_survivorParticipantId_idx"
  ON "participant_merge_provenance"("survivorParticipantId");

ALTER TABLE "participant_merge_provenance"
  ADD CONSTRAINT "participant_merge_provenance_identityUpgradeId_fkey"
  FOREIGN KEY ("identityUpgradeId") REFERENCES "identity_upgrades"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE FUNCTION reject_participant_merge_provenance_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'participant merge provenance is immutable';
END;
$$;

CREATE TRIGGER "participant_merge_provenance_immutable"
BEFORE UPDATE OR DELETE ON "participant_merge_provenance"
FOR EACH ROW EXECUTE FUNCTION reject_participant_merge_provenance_mutation();
ALTER TABLE "participant_merge_provenance"
  ADD CONSTRAINT "participant_merge_provenance_tripId_fkey"
  FOREIGN KEY ("tripId") REFERENCES "trips"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "participant_merge_provenance"
  ADD CONSTRAINT "participant_merge_provenance_survivorParticipantId_fkey"
  FOREIGN KEY ("survivorParticipantId") REFERENCES "trip_participants"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
