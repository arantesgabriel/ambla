import {
  ConflictError,
  type InvitationAcceptanceRecord,
  type TripMutation,
  type TripWorkspace,
} from "@ambla/application";
import {
  createOpaqueId,
  createFlexibilityProfile,
  createTripProfile,
  type AmblaJob,
  type AmblaProposal,
  type Booking,
  type ChangeRecord,
  type FlexibilityProfile,
  type GuestIdentity,
  type GuestRecoveryCredential,
  type GuestSession,
  type InboxCandidate,
  type InboxEntry,
  type ParticipantItemPriority,
  type ParticipantTripProfile,
  type Place,
  type RoadJourneyProfile,
  type RoutePlan,
  type RouteStop,
  type TravelConstraint,
  type TravelLeg,
  type Trip,
  type TripDay,
  type TripDestination,
  type TripItem,
  type TripParticipant,
  type TripProfile,
  type TripShareLink,
  ENTRY_INTENTS,
  type EntryIntent,
} from "@ambla/domain";

import { Prisma, PrismaClient } from "./generated/prisma/client.js";

function civilFromDate(value: Date | null): string | undefined {
  if (!value) {
    return undefined;
  }
  return value.toISOString().slice(0, 10);
}

function dateFromCivil(value: string | undefined): Date | undefined {
  if (!value) {
    return undefined;
  }
  return new Date(`${value}T00:00:00.000Z`);
}

function toTrip(record: {
  administrativeState: Trip["administrativeState"];
  archivedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  creationOrigin: string | null;
  defaultCurrency: string;
  endDate: Date | null;
  id: string;
  guestClaimable: boolean;
  guestCreatedByIdentityId: string | null;
  name: string;
  ownerParticipantId: string;
  revision: number;
  startDate: Date | null;
  updatedAt: Date;
}): Trip {
  const endDate = civilFromDate(record.endDate);
  const startDate = civilFromDate(record.startDate);
  return {
    administrativeState: record.administrativeState,
    createdAt: record.createdAt,
    defaultCurrency: record.defaultCurrency,
    id: record.id,
    name: record.name,
    ownerParticipantId: record.ownerParticipantId,
    revision: record.revision,
    updatedAt: record.updatedAt,
    ...(record.creationOrigin === "GUEST" || record.creationOrigin === "REGISTERED"
      ? { creationOrigin: record.creationOrigin }
      : {}),
    ...(record.guestCreatedByIdentityId
      ? { guestCreatedByIdentityId: record.guestCreatedByIdentityId }
      : {}),
    ...(record.guestCreatedByIdentityId ? { guestClaimable: record.guestClaimable } : {}),
    ...(record.archivedAt ? { archivedAt: record.archivedAt } : {}),
    ...(record.cancelledAt ? { cancelledAt: record.cancelledAt } : {}),
    ...(endDate === undefined ? {} : { endDate }),
    ...(startDate === undefined ? {} : { startDate }),
  };
}

function toParticipant(record: {
  accessLevel: TripParticipant["accessLevel"];
  displayName: string;
  guestIdentityId: string | null;
  id: string;
  isOwner: boolean;
  joinedAt: Date;
  leftAt: Date | null;
  removedAt: Date | null;
  state: TripParticipant["state"];
  tripId: string;
  userId: string | null;
}): TripParticipant {
  return {
    accessLevel: record.accessLevel,
    displayName: record.displayName,
    id: record.id,
    isOwner: record.isOwner,
    joinedAt: record.joinedAt,
    state: record.state,
    tripId: record.tripId,
    ...(record.guestIdentityId ? { guestIdentityId: record.guestIdentityId } : {}),
    ...(record.leftAt ? { leftAt: record.leftAt } : {}),
    ...(record.removedAt ? { removedAt: record.removedAt } : {}),
    ...(record.userId ? { userId: record.userId } : {}),
  };
}

function toFlexibility(record: {
  flexibilityDate: FlexibilityProfile["date"];
  flexibilityDuration: FlexibilityProfile["duration"];
  flexibilityEndTime: FlexibilityProfile["endTime"];
  flexibilityParticipants: FlexibilityProfile["participants"];
  flexibilityPlace: FlexibilityProfile["place"];
  flexibilityStartTime: FlexibilityProfile["startTime"];
}): FlexibilityProfile {
  return {
    date: record.flexibilityDate,
    duration: record.flexibilityDuration,
    endTime: record.flexibilityEndTime,
    participants: record.flexibilityParticipants,
    place: record.flexibilityPlace,
    startTime: record.flexibilityStartTime,
  };
}

function toItem(record: {
  assignedParticipantIds: string[];
  createdAt: Date;
  createdByParticipantId: string;
  dayId: string | null;
  deletedAt: Date | null;
  destinationId: string | null;
  durationMinutes: number | null;
  endTime: string | null;
  flexibilityDate: FlexibilityProfile["date"];
  flexibilityDuration: FlexibilityProfile["duration"];
  flexibilityEndTime: FlexibilityProfile["endTime"];
  flexibilityParticipants: FlexibilityProfile["participants"];
  flexibilityPlace: FlexibilityProfile["place"];
  flexibilityStartTime: FlexibilityProfile["startTime"];
  id: string;
  notes: string | null;
  placeId: string | null;
  position: number;
  scheduledDate: Date | null;
  startTime: string | null;
  status: TripItem["status"];
  title: string;
  tripId: string;
  type: TripItem["type"];
  updatedAt: Date;
}): TripItem {
  const scheduledDate = civilFromDate(record.scheduledDate);
  return {
    createdAt: record.createdAt,
    createdByParticipantId: record.createdByParticipantId,
    flexibility: toFlexibility(record),
    id: record.id,
    position: record.position,
    status: record.status,
    title: record.title,
    tripId: record.tripId,
    type: record.type,
    updatedAt: record.updatedAt,
    ...(record.assignedParticipantIds.length > 0
      ? { assignedParticipantIds: record.assignedParticipantIds }
      : {}),
    ...(record.dayId ? { dayId: record.dayId } : {}),
    ...(record.deletedAt ? { deletedAt: record.deletedAt } : {}),
    ...(record.destinationId ? { destinationId: record.destinationId } : {}),
    ...(record.durationMinutes === null ? {} : { durationMinutes: record.durationMinutes }),
    ...(record.endTime ? { endTime: record.endTime.trim() } : {}),
    ...(record.notes ? { notes: record.notes } : {}),
    ...(record.placeId ? { placeId: record.placeId } : {}),
    ...(scheduledDate === undefined ? {} : { scheduledDate }),
    ...(record.startTime ? { startTime: record.startTime.trim() } : {}),
  };
}

function toDay(record: {
  date: Date | null;
  id: string;
  notes: string | null;
  ordinal: number;
  primaryDestinationId: string | null;
  title: string | null;
  tripId: string;
}): TripDay {
  const date = civilFromDate(record.date);
  return {
    id: record.id,
    ordinal: record.ordinal,
    tripId: record.tripId,
    ...(date === undefined ? {} : { date }),
    ...(record.notes ? { notes: record.notes } : {}),
    ...(record.primaryDestinationId ? { primaryDestinationId: record.primaryDestinationId } : {}),
    ...(record.title ? { title: record.title } : {}),
  };
}

function toDestination(record: {
  arrivalDate: Date | null;
  departureDate: Date | null;
  id: string;
  name: string;
  notes: string | null;
  order: number;
  placeId: string | null;
  tripId: string;
}): TripDestination {
  const arrivalDate = civilFromDate(record.arrivalDate);
  const departureDate = civilFromDate(record.departureDate);
  return {
    id: record.id,
    name: record.name,
    order: record.order,
    tripId: record.tripId,
    ...(arrivalDate === undefined ? {} : { arrivalDate }),
    ...(departureDate === undefined ? {} : { departureDate }),
    ...(record.notes ? { notes: record.notes } : {}),
    ...(record.placeId ? { placeId: record.placeId } : {}),
  };
}

function toGuest(record: {
  claimedAt: Date | null;
  claimedByUserId: string | null;
  createdAt: Date;
  displayName: string;
  id: string;
  onboardingCompletedAt: Date | null;
  onboardingCompletedIntents: string[];
  onboardingVersion: number | null;
}): GuestIdentity {
  return {
    createdAt: record.createdAt,
    displayName: record.displayName,
    id: record.id,
    ...(record.onboardingVersion !== null && record.onboardingCompletedAt
      ? {
          onboardingProgress: {
            completedAt: record.onboardingCompletedAt,
            completedIntents: record.onboardingCompletedIntents.filter(
              (intent): intent is EntryIntent => ENTRY_INTENTS.includes(intent as EntryIntent),
            ),
            completedVersion: record.onboardingVersion,
          },
        }
      : {}),
    ...(record.claimedAt ? { claimedAt: record.claimedAt } : {}),
    ...(record.claimedByUserId ? { claimedByUserId: record.claimedByUserId } : {}),
  };
}

function toRecovery(record: {
  expiresAt: Date;
  guestIdentityId: string;
  id: string;
  issuedAt: Date;
  purpose: string;
  revokedAt: Date | null;
  secretHash: string;
  usedAt: Date | null;
}): GuestRecoveryCredential {
  return {
    expiresAt: record.expiresAt,
    guestIdentityId: record.guestIdentityId,
    id: record.id,
    issuedAt: record.issuedAt,
    purpose: "GUEST_IDENTITY",
    secretHash: record.secretHash,
    ...(record.revokedAt ? { revokedAt: record.revokedAt } : {}),
    ...(record.usedAt ? { usedAt: record.usedAt } : {}),
  };
}

function toSession(record: {
  creationIntentHash: string | null;
  createdAt: Date;
  expiresAt: Date;
  guestIdentityId: string;
  id: string;
  lastActiveAt: Date;
  participantId: string;
  revokedAt: Date | null;
  tokenHash: string;
  tripId: string;
}): GuestSession {
  return {
    ...(record.creationIntentHash ? { creationIntentHash: record.creationIntentHash } : {}),
    createdAt: record.createdAt,
    expiresAt: record.expiresAt,
    guestIdentityId: record.guestIdentityId,
    id: record.id,
    lastActiveAt: record.lastActiveAt,
    participantId: record.participantId,
    tokenHash: record.tokenHash,
    tripId: record.tripId,
    ...(record.revokedAt ? { revokedAt: record.revokedAt } : {}),
  };
}

function toShare(record: {
  accessLevel: TripShareLink["accessLevel"];
  codeHash: string;
  createdAt: Date;
  createdByParticipantId: string;
  expiresAt: Date | null;
  id: string;
  revokedAt: Date | null;
  tokenHash: string;
  tripId: string;
}): TripShareLink {
  return {
    accessLevel: record.accessLevel,
    codeHash: record.codeHash,
    createdAt: record.createdAt,
    createdByParticipantId: record.createdByParticipantId,
    id: record.id,
    tokenHash: record.tokenHash,
    tripId: record.tripId,
    ...(record.expiresAt ? { expiresAt: record.expiresAt } : {}),
    ...(record.revokedAt ? { revokedAt: record.revokedAt } : {}),
  };
}

function toBooking(record: {
  confirmationCode: string | null;
  createdAt: Date;
  createdByParticipantId: string;
  id: string;
  provider: string | null;
  sourceReferenceId: string | null;
  status: Booking["status"];
  totalAmount: { toString(): string } | null;
  totalCurrency: string | null;
  tripId: string;
  type: Booking["type"];
  updatedAt: Date;
  components: Array<{
    destinationPlaceId: string | null;
    endLocalDate: Date | null;
    endLocalTime: string | null;
    id: string;
    originPlaceId: string | null;
    participantIds: string[];
    placeId: string | null;
    startLocalDate: Date | null;
    startLocalTime: string | null;
    status: Booking["status"];
    timezone: string | null;
    tripItemId: string | null;
    type: Booking["components"][number]["type"];
  }>;
}): Booking {
  return {
    components: record.components.map((component) => {
      const endLocalDate = civilFromDate(component.endLocalDate);
      const startLocalDate = civilFromDate(component.startLocalDate);
      return {
        id: component.id,
        participantIds: component.participantIds,
        status: component.status,
        type: component.type,
        ...(component.destinationPlaceId
          ? { destinationPlaceId: component.destinationPlaceId }
          : {}),
        ...(endLocalDate === undefined ? {} : { endLocalDate }),
        ...(component.endLocalTime ? { endLocalTime: component.endLocalTime.trim() } : {}),
        ...(component.originPlaceId ? { originPlaceId: component.originPlaceId } : {}),
        ...(component.placeId ? { placeId: component.placeId } : {}),
        ...(startLocalDate === undefined ? {} : { startLocalDate }),
        ...(component.startLocalTime ? { startLocalTime: component.startLocalTime.trim() } : {}),
        ...(component.timezone ? { timezone: component.timezone } : {}),
        ...(component.tripItemId ? { tripItemId: component.tripItemId } : {}),
      };
    }),
    createdAt: record.createdAt,
    createdByParticipantId: record.createdByParticipantId,
    id: record.id,
    status: record.status,
    tripId: record.tripId,
    type: record.type,
    updatedAt: record.updatedAt,
    ...(record.confirmationCode ? { confirmationCode: record.confirmationCode } : {}),
    ...(record.provider ? { provider: record.provider } : {}),
    ...(record.sourceReferenceId ? { sourceReferenceId: record.sourceReferenceId } : {}),
    ...(record.totalAmount && record.totalCurrency
      ? { totalPrice: { amount: record.totalAmount.toString(), currency: record.totalCurrency } }
      : {}),
  };
}

export function createPrismaTripWorkspace(client: PrismaClient): TripWorkspace {
  return {
    async applyMutation(mutation: TripMutation) {
      const applied = await client.$transaction(async (tx) => {
        const expectedPersistedRevision =
          mutation.notify === false ? mutation.trip.revision : mutation.trip.revision - 1;
        const claimedRevision = await tx.trip.updateMany({
          data: { revision: mutation.trip.revision },
          where: {
            id: mutation.trip.id,
            revision: expectedPersistedRevision,
          },
        });
        if (claimedRevision.count !== 1) {
          return false;
        }
        await persistMutation(tx as unknown as PrismaClient, mutation);
        if (mutation.notify !== false) {
          const payload = JSON.stringify({
            revision: mutation.trip.revision,
            tripId: mutation.trip.id,
          });
          await tx.$executeRaw`SELECT pg_notify('ambla_trip_changes', ${payload})`;
        }
        return true;
      });
      if (!applied) {
        throw new ConflictError("The trip changed. Refresh and try again.");
      }
    },
    async completeOnboarding(input) {
      const rows =
        input.identityKind === "guest"
          ? await client.$queryRaw<
              Array<{
                onboardingCompletedAt: Date;
                onboardingCompletedIntents: string[];
                onboardingVersion: number;
              }>
            >`
              UPDATE "guest_identities"
              SET
                "onboardingVersion" = GREATEST(COALESCE("onboardingVersion", 0), ${input.version}),
                "onboardingCompletedAt" = COALESCE("onboardingCompletedAt", ${input.completedAt}),
                "onboardingCompletedIntents" = CASE
                  WHEN ${input.intent} = ANY("onboardingCompletedIntents")
                    THEN "onboardingCompletedIntents"
                  ELSE array_append("onboardingCompletedIntents", ${input.intent})
                END
              WHERE "id" = ${input.identityId}
              RETURNING "onboardingVersion", "onboardingCompletedAt", "onboardingCompletedIntents"
            `
          : await client.$queryRaw<
              Array<{
                onboardingCompletedAt: Date;
                onboardingCompletedIntents: string[];
                onboardingVersion: number;
              }>
            >`
              UPDATE "users"
              SET
                "onboardingVersion" = GREATEST(COALESCE("onboardingVersion", 0), ${input.version}),
                "onboardingCompletedAt" = COALESCE("onboardingCompletedAt", ${input.completedAt}),
                "onboardingCompletedIntents" = CASE
                  WHEN ${input.intent} = ANY("onboardingCompletedIntents")
                    THEN "onboardingCompletedIntents"
                  ELSE array_append("onboardingCompletedIntents", ${input.intent})
                END
              WHERE "id" = ${input.identityId}
              RETURNING "onboardingVersion", "onboardingCompletedAt", "onboardingCompletedIntents"
            `;
      const progress = rows[0];
      if (!progress) throw new Error("Onboarding identity not found.");
      return {
        completedAt: progress.onboardingCompletedAt,
        completedIntents: progress.onboardingCompletedIntents.filter(
          (intent): intent is EntryIntent => ENTRY_INTENTS.includes(intent as EntryIntent),
        ),
        completedVersion: progress.onboardingVersion,
      };
    },
    async createFirstGuestTrip(graph) {
      const creationIntentHash = graph.session.creationIntentHash;
      if (!creationIntentHash) {
        throw new Error("First Guest Trip requires an idempotency intent hash.");
      }
      const existing = await client.guestSession.findUnique({
        include: { guestIdentity: true, participant: true, trip: true },
        where: { creationIntentHash },
      });
      if (existing) {
        return {
          guestIdentity: toGuest(existing.guestIdentity),
          owner: toParticipant(existing.participant),
          session: toSession(existing),
          trip: toTrip(existing.trip),
        };
      }
      try {
        const endDate = dateFromCivil(graph.trip.endDate);
        const startDate = dateFromCivil(graph.trip.startDate);
        await client.$transaction(async (tx) => {
          await tx.guestIdentity.create({ data: graph.guestIdentity });
          await tx.trip.create({
            data: {
              administrativeState: graph.trip.administrativeState,
              createdAt: graph.trip.createdAt,
              creationOrigin: "GUEST",
              defaultCurrency: graph.trip.defaultCurrency,
              guestClaimable: true,
              guestCreatedByIdentityId: graph.guestIdentity.id,
              id: graph.trip.id,
              name: graph.trip.name,
              ownerParticipantId: graph.trip.ownerParticipantId,
              revision: graph.trip.revision,
              updatedAt: graph.trip.updatedAt,
              ...(endDate ? { endDate } : {}),
              ...(startDate ? { startDate } : {}),
            },
          });
          await tx.tripParticipant.create({
            data: {
              accessLevel: graph.owner.accessLevel,
              displayName: graph.owner.displayName,
              guestIdentityId: graph.guestIdentity.id,
              id: graph.owner.id,
              isOwner: true,
              joinedAt: graph.owner.joinedAt,
              state: graph.owner.state,
              tripId: graph.trip.id,
            },
          });
          await tx.tripProfile.create({
            data: { interests: [], transportPreferences: [], tripId: graph.trip.id },
          });
          await tx.guestSession.create({
            data: {
              createdAt: graph.session.createdAt,
              creationIntentHash,
              expiresAt: graph.session.expiresAt,
              guestIdentityId: graph.session.guestIdentityId,
              id: graph.session.id,
              lastActiveAt: graph.session.lastActiveAt,
              participantId: graph.session.participantId,
              tokenHash: graph.session.tokenHash,
              tripId: graph.session.tripId,
            },
          });
          if (graph.recoveryCredential) {
            await tx.guestRecoveryCredential.create({
              data: {
                expiresAt: graph.recoveryCredential.expiresAt,
                guestIdentityId: graph.recoveryCredential.guestIdentityId,
                id: graph.recoveryCredential.id,
                issuedAt: graph.recoveryCredential.issuedAt,
                purpose: graph.recoveryCredential.purpose,
                secretHash: graph.recoveryCredential.secretHash,
              },
            });
          }
          if (graph.destination) {
            await tx.tripDestination.create({
              data: {
                id: graph.destination.id,
                name: graph.destination.name,
                order: graph.destination.order,
                tripId: graph.destination.tripId,
              },
            });
          }
          await tx.changeRecord.create({ data: graph.change });
        });
        return graph;
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
          throw error;
        }
        const replay = await client.guestSession.findUnique({
          include: { guestIdentity: true, participant: true, trip: true },
          where: { creationIntentHash },
        });
        if (!replay) throw error;
        return {
          guestIdentity: toGuest(replay.guestIdentity),
          owner: toParticipant(replay.participant),
          session: toSession(replay),
          trip: toTrip(replay.trip),
        };
      }
    },
    async findBooking(tripId, bookingId) {
      const record = await client.booking.findFirst({
        include: { components: true },
        where: { id: bookingId, tripId },
      });
      return record ? toBooking(record) : undefined;
    },
    async findGuestIdentity(id) {
      const record = await client.guestIdentity.findUnique({ where: { id } });
      return record ? toGuest(record) : undefined;
    },
    async findGuestSessionByTokenHash(tokenHash) {
      const record = await client.guestSession.findUnique({ where: { tokenHash } });
      return record ? toSession(record) : undefined;
    },
    async consumeUnusedRecoveryCredential(secretHash, at) {
      const updated = await client.guestRecoveryCredential.updateMany({
        data: { usedAt: at },
        where: {
          expiresAt: { gt: at },
          revokedAt: null,
          secretHash,
          usedAt: null,
        },
      });
      if (updated.count !== 1) return undefined;
      const record = await client.guestRecoveryCredential.findUnique({ where: { secretHash } });
      return record ? toRecovery(record) : undefined;
    },
    async listActiveParticipantsForGuest(guestIdentityId) {
      const records = await client.tripParticipant.findMany({
        where: { guestIdentityId, state: "ACTIVE" },
      });
      return records.map(toParticipant);
    },
    async listGuestIdentities() {
      const records = await client.guestIdentity.findMany();
      return records.map(toGuest);
    },
    async saveGuestLifecycleReport(report) {
      await client.guestLifecycleReport.create({
        data: {
          guestIdentityId: report.guestIdentityId,
          id: report.id,
          phase: report.phase,
          reportedAt: report.reportedAt,
          wouldAnonymizeSharedHistory: report.wouldAnonymizeSharedHistory,
          wouldPreserveSharedHistory: report.wouldPreserveSharedHistory,
          wouldReleaseQuota: report.wouldReleaseQuota,
          ...(report.lastSessionEndedAt ? { lastSessionEndedAt: report.lastSessionEndedAt } : {}),
          ...(report.recoveryUntil ? { recoveryUntil: report.recoveryUntil } : {}),
          ...(report.softExpiryUntil ? { softExpiryUntil: report.softExpiryUntil } : {}),
        },
      });
    },
    async saveRecoveryCredential(credential) {
      await client.guestRecoveryCredential.create({
        data: {
          expiresAt: credential.expiresAt,
          guestIdentityId: credential.guestIdentityId,
          id: credential.id,
          issuedAt: credential.issuedAt,
          purpose: credential.purpose,
          secretHash: credential.secretHash,
        },
      });
    },
    async guestAiAvailable(guestIdentityId, allowance) {
      const record = await client.guestAiAllowance.findUnique({ where: { guestIdentityId } });
      return (record?.used ?? 0) < allowance;
    },
    async consumeGuestAi(guestIdentityId, allowance, at) {
      const rows = await client.$queryRaw<Array<{ used: number }>>`
        INSERT INTO "guest_ai_allowances" ("guestIdentityId", "used", "updatedAt")
        VALUES (${guestIdentityId}, 1, ${at})
        ON CONFLICT ("guestIdentityId") DO UPDATE
        SET "used" = "guest_ai_allowances"."used" + 1, "updatedAt" = ${at}
        WHERE "guest_ai_allowances"."used" < ${allowance}
        RETURNING "used"
      `;
      return rows.length === 1 && (rows[0]?.used ?? allowance + 1) <= allowance;
    },
    async findIdempotency(participantId, key) {
      const record = await client.commandIdempotency.findUnique({
        where: { participantId_key: { key, participantId } },
      });
      return record
        ? {
            key: record.key,
            participantId: record.participantId,
            responseJson: record.responseJson,
            tripId: record.tripId,
          }
        : undefined;
    },
    async findItem(tripId, itemId) {
      const record = await client.tripItem.findFirst({ where: { id: itemId, tripId } });
      return record ? toItem(record) : undefined;
    },
    async findInboxEntry(tripId, entryId) {
      const record = await client.inboxEntry.findFirst({ where: { id: entryId, tripId } });
      return record ? toInboxEntry(record) : undefined;
    },
    async findJob(jobId) {
      const record = await client.amblaJob.findUnique({ where: { id: jobId } });
      return record ? toJob(record) : undefined;
    },
    async findParticipantByGuest(tripId, guestIdentityId) {
      const record = await client.tripParticipant.findFirst({ where: { guestIdentityId, tripId } });
      return record ? toParticipant(record) : undefined;
    },
    async findParticipantByUser(tripId, userId) {
      const record = await client.tripParticipant.findFirst({ where: { tripId, userId } });
      return record ? toParticipant(record) : undefined;
    },
    async findProposal(tripId, proposalId) {
      const record = await client.amblaProposal.findFirst({ where: { id: proposalId, tripId } });
      return record ? toProposal(record) : undefined;
    },
    async findPlace(id) {
      const record = await client.place.findUnique({
        include: { references: true },
        where: { id },
      });
      return record ? toPlace(record) : undefined;
    },
    async findPlaceByExternalId(provider, externalId) {
      const record = await client.externalPlaceReference.findUnique({
        include: { place: { include: { references: true } } },
        where: { provider_externalId: { externalId, provider } },
      });
      return record ? toPlace(record.place) : undefined;
    },
    async findShareByCodeHash(codeHash) {
      const record = await client.tripShareLink.findUnique({ where: { codeHash } });
      return record ? toShare(record) : undefined;
    },
    async findShareByTokenHash(tokenHash) {
      const record = await client.tripShareLink.findUnique({ where: { tokenHash } });
      return record ? toShare(record) : undefined;
    },
    async findShareLink(tripId, shareLinkId) {
      const record = await client.tripShareLink.findFirst({ where: { id: shareLinkId, tripId } });
      return record ? toShare(record) : undefined;
    },
    async findTrip(tripId) {
      const record = await client.trip.findUnique({ where: { id: tripId } });
      return record ? toTrip(record) : undefined;
    },
    async findTripProfile(tripId) {
      const record = await client.tripProfile.findUnique({ where: { tripId } });
      return record ? toTripProfile(record) : undefined;
    },
    async listBookings(tripId) {
      const records = await client.booking.findMany({
        include: { components: true },
        where: { tripId },
      });
      return records.map(toBooking);
    },
    async listChangeRecords(tripId) {
      const records = await client.changeRecord.findMany({
        orderBy: { revision: "desc" },
        where: { tripId },
      });
      return records.map(toChange);
    },
    async listConstraints(tripId) {
      const records = await client.travelConstraint.findMany({ where: { tripId } });
      return records.map(toConstraint);
    },
    async listDays(tripId) {
      const records = await client.tripDay.findMany({
        orderBy: { ordinal: "asc" },
        where: { tripId },
      });
      return records.map(toDay);
    },
    async listDestinations(tripId) {
      const records = await client.tripDestination.findMany({
        orderBy: { order: "asc" },
        where: { tripId },
      });
      return records.map(toDestination);
    },
    async listDestinationsByTripIds(tripIds) {
      if (tripIds.length === 0) {
        return [];
      }
      const records = await client.tripDestination.findMany({
        orderBy: { order: "asc" },
        where: { tripId: { in: [...tripIds] } },
      });
      return records.map(toDestination);
    },
    async listGuestSessionsByGuest(guestIdentityId) {
      const records = await client.guestSession.findMany({ where: { guestIdentityId } });
      return records.map(toSession);
    },
    async listInboxEntries(tripId) {
      const records = await client.inboxEntry.findMany({
        orderBy: { createdAt: "desc" },
        where: { tripId },
      });
      return records.map(toInboxEntry);
    },
    async listInvitationAcceptances(tripId): Promise<InvitationAcceptanceRecord[]> {
      return client.tripInvitationAcceptance.findMany({
        orderBy: { acceptedAt: "asc" },
        where: { tripId },
      });
    },
    async listItems(tripId) {
      const records = await client.tripItem.findMany({
        orderBy: [{ position: "asc" }],
        where: { tripId },
      });
      return records.map(toItem);
    },
    async listJobs(tripId) {
      const records = await client.amblaJob.findMany({ where: { tripId } });
      return records.map(toJob);
    },
    async listParticipantProfiles(tripId) {
      const records = await client.participantTripProfile.findMany({
        where: { participant: { tripId } },
      });
      return records.map(toParticipantProfile);
    },
    async listParticipants(tripId) {
      const records = await client.tripParticipant.findMany({ where: { tripId } });
      return records.map(toParticipant);
    },
    async listParticipantsByTripIds(tripIds) {
      if (tripIds.length === 0) {
        return [];
      }
      const records = await client.tripParticipant.findMany({
        where: { tripId: { in: [...tripIds] } },
      });
      return records.map(toParticipant);
    },
    async listPlaces(ids) {
      if (ids.length === 0) {
        return [];
      }
      const records = await client.place.findMany({
        include: { references: true },
        where: { id: { in: [...ids] } },
      });
      return records.map(toPlace);
    },
    async listProposals(tripId) {
      const records = await client.amblaProposal.findMany({
        orderBy: { createdAt: "desc" },
        where: { tripId },
      });
      return records.map(toProposal);
    },
    async listPriorities(tripId) {
      const records = await client.participantItemPriority.findMany({
        where: { item: { tripId } },
      });
      return records.map(toPriority);
    },
    async listRoadJourneyProfiles(tripId) {
      const records = await client.roadJourneyProfile.findMany({ where: { tripId } });
      return records.map(toRoadJourneyProfile);
    },
    async listRoutePlans(tripId) {
      const records = await client.routePlan.findMany({ where: { tripId } });
      return records.map(toRoutePlan);
    },
    async listRouteStops(tripId) {
      const records = await client.routeStop.findMany({ where: { tripId } });
      return records.map(toRouteStop);
    },
    async listShareLinks(tripId) {
      const records = await client.tripShareLink.findMany({ where: { tripId } });
      return records.map(toShare);
    },
    async listTravelLegs(tripId) {
      const records = await client.travelLeg.findMany({ where: { tripId } });
      return records.map(toTravelLeg);
    },
    async listTripsForGuest(guestIdentityId) {
      const records = await client.trip.findMany({
        orderBy: { updatedAt: "desc" },
        where: { participants: { some: { guestIdentityId, state: "ACTIVE" } } },
      });
      return records.map(toTrip);
    },
    async listTripsForUser(userId) {
      const records = await client.trip.findMany({
        orderBy: { updatedAt: "desc" },
        where: { participants: { some: { state: "ACTIVE", userId } } },
      });
      return records.map(toTrip);
    },
    async saveInboxEntry(entry) {
      await persistInboxEntry(client, entry);
    },
    async saveGuestSession(session) {
      await client.guestSession.update({
        data: { lastActiveAt: session.lastActiveAt, revokedAt: session.revokedAt ?? null },
        where: { id: session.id },
      });
    },
    async saveGuestOwnedTrip(input) {
      const endDate = dateFromCivil(input.trip.endDate);
      const guestCreatedByIdentityId = input.trip.guestCreatedByIdentityId;
      const guestIdentityId = input.owner.guestIdentityId;
      const startDate = dateFromCivil(input.trip.startDate);
      if (!guestIdentityId || !guestCreatedByIdentityId) {
        throw new Error("Guest-owned Trip requires a GuestIdentity owner");
      }
      try {
        await client.$transaction(async (tx) => {
          await tx.trip.create({
            data: {
              administrativeState: input.trip.administrativeState,
              createdAt: input.trip.createdAt,
              creationOrigin: "GUEST",
              defaultCurrency: input.trip.defaultCurrency,
              guestClaimable: true,
              guestCreatedByIdentityId,
              id: input.trip.id,
              name: input.trip.name,
              ownerParticipantId: input.owner.id,
              revision: input.trip.revision,
              updatedAt: input.trip.updatedAt,
              ...(endDate ? { endDate } : {}),
              ...(startDate ? { startDate } : {}),
            },
          });
          await tx.tripParticipant.create({
            data: {
              accessLevel: "EDIT",
              displayName: input.owner.displayName,
              guestIdentityId,
              id: input.owner.id,
              isOwner: true,
              joinedAt: input.owner.joinedAt,
              state: "ACTIVE",
              tripId: input.trip.id,
            },
          });
          await tx.tripProfile.create({
            data: { interests: [], transportPreferences: [], tripId: input.trip.id },
          });
          if (input.destination) {
            await tx.tripDestination.create({
              data: {
                id: input.destination.id,
                name: input.destination.name,
                order: input.destination.order,
                tripId: input.destination.tripId,
              },
            });
          }
          await tx.changeRecord.create({ data: input.change });
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new ConflictError("Register to create another Trip.");
        }
        throw error;
      }
    },
    async saveJob(job) {
      await persistJob(client, job);
    },
    async saveProposal(proposal) {
      await persistProposal(client, proposal);
    },
    async savePrivateTrip(input) {
      const endDate = dateFromCivil(input.trip.endDate);
      const startDate = dateFromCivil(input.trip.startDate);
      await client.$transaction([
        client.trip.create({
          data: {
            administrativeState: input.trip.administrativeState,
            createdAt: input.trip.createdAt,
            creationOrigin: "REGISTERED",
            defaultCurrency: input.trip.defaultCurrency,
            id: input.trip.id,
            name: input.trip.name,
            ownerParticipantId: input.trip.ownerParticipantId,
            revision: input.trip.revision,
            updatedAt: input.trip.updatedAt,
            ...(endDate === undefined ? {} : { endDate }),
            ...(startDate === undefined ? {} : { startDate }),
          },
        }),
        client.tripParticipant.create({
          data: {
            accessLevel: input.owner.accessLevel,
            displayName: input.owner.displayName,
            id: input.owner.id,
            isOwner: input.owner.isOwner,
            joinedAt: input.owner.joinedAt,
            state: input.owner.state,
            tripId: input.owner.tripId,
            userId: input.owner.userId ?? null,
          },
        }),
        client.tripProfile.create({
          data: { interests: [], transportPreferences: [], tripId: input.trip.id },
        }),
      ]);
    },
  };
}

function toTripProfile(record: {
  budgetSensitivity: TripProfile["budgetSensitivity"] | null;
  earliestStart: string | null;
  interests: string[];
  latestEnd: string | null;
  pace: TripProfile["pace"] | null;
  transportPreferences: string[];
  tripId: string;
  walkingPreference: TripProfile["walkingPreference"] | null;
}): TripProfile {
  return createTripProfile({
    interests: record.interests,
    transportPreferences: record.transportPreferences,
    tripId: record.tripId,
    ...(record.budgetSensitivity ? { budgetSensitivity: record.budgetSensitivity } : {}),
    ...(record.earliestStart ? { earliestStart: record.earliestStart } : {}),
    ...(record.latestEnd ? { latestEnd: record.latestEnd } : {}),
    ...(record.pace ? { pace: record.pace } : {}),
    ...(record.walkingPreference ? { walkingPreference: record.walkingPreference } : {}),
  });
}

function toParticipantProfile(record: {
  budgetSensitivity: ParticipantTripProfile["budgetSensitivity"] | null;
  interests: string[];
  pace: ParticipantTripProfile["pace"] | null;
  transportPreferences: string[];
  tripParticipantId: string;
  walkingPreference: ParticipantTripProfile["walkingPreference"] | null;
}): ParticipantTripProfile {
  return {
    interests: record.interests,
    transportPreferences: record.transportPreferences,
    tripParticipantId: record.tripParticipantId,
    ...(record.budgetSensitivity ? { budgetSensitivity: record.budgetSensitivity } : {}),
    ...(record.pace ? { pace: record.pace } : {}),
    ...(record.walkingPreference ? { walkingPreference: record.walkingPreference } : {}),
  };
}

function toConstraint(record: {
  createdByParticipantId: string | null;
  id: string;
  scope: TravelConstraint["scope"];
  targetId: string | null;
  tripId: string;
  type: string;
  value: string;
}): TravelConstraint {
  return {
    id: record.id,
    scope: record.scope,
    source: "TRAVELER",
    strength: "HARD",
    tripId: record.tripId,
    type: record.type,
    value: record.value,
    ...(record.createdByParticipantId
      ? { createdByParticipantId: record.createdByParticipantId }
      : {}),
    ...(record.targetId ? { targetId: record.targetId } : {}),
  };
}

function toPriority(record: {
  level: ParticipantItemPriority["level"];
  tripItemId: string;
  tripParticipantId: string;
}): ParticipantItemPriority {
  return {
    level: record.level,
    tripItemId: record.tripItemId,
    tripParticipantId: record.tripParticipantId,
  };
}

function toChange(record: {
  actorParticipantId: string;
  createdAt: Date;
  executionSource: ChangeRecord["executionSource"];
  id: string;
  revision: number;
  summary: string;
  tripId: string;
}): ChangeRecord {
  return {
    actorParticipantId: record.actorParticipantId,
    createdAt: record.createdAt,
    executionSource: record.executionSource,
    id: record.id,
    revision: record.revision,
    summary: record.summary,
    tripId: record.tripId,
  };
}

async function persistMutation(tx: PrismaClient, mutation: TripMutation): Promise<void> {
  await tx.trip.update({
    data: {
      administrativeState: mutation.trip.administrativeState,
      archivedAt: mutation.trip.archivedAt ?? null,
      cancelledAt: mutation.trip.cancelledAt ?? null,
      endDate: dateFromCivil(mutation.trip.endDate) ?? null,
      name: mutation.trip.name,
      ownerParticipantId: mutation.trip.ownerParticipantId,
      revision: mutation.trip.revision,
      startDate: dateFromCivil(mutation.trip.startDate) ?? null,
      updatedAt: mutation.trip.updatedAt,
    },
    where: { id: mutation.trip.id },
  });
  await tx.changeRecord.upsert({
    create: mutation.change,
    update: {},
    where: { id: mutation.change.id },
  });
  for (const day of mutation.days ?? []) {
    const date = dateFromCivil(day.date);
    await tx.tripDay.upsert({
      create: {
        id: day.id,
        ordinal: day.ordinal,
        tripId: day.tripId,
        ...(date === undefined ? {} : { date }),
        ...(day.notes === undefined ? {} : { notes: day.notes }),
        ...(day.primaryDestinationId === undefined
          ? {}
          : { primaryDestinationId: day.primaryDestinationId }),
        ...(day.title === undefined ? {} : { title: day.title }),
      },
      update: {
        date: date ?? null,
        notes: day.notes ?? null,
        ordinal: day.ordinal,
        primaryDestinationId: day.primaryDestinationId ?? null,
        title: day.title ?? null,
      },
      where: { id: day.id },
    });
  }
  for (const destination of mutation.destinations ?? []) {
    await tx.tripDestination.upsert({
      create: {
        id: destination.id,
        name: destination.name,
        order: destination.order,
        tripId: destination.tripId,
        ...(destination.placeId === undefined ? {} : { placeId: destination.placeId }),
      },
      update: {
        name: destination.name,
        order: destination.order,
        placeId: destination.placeId ?? null,
      },
      where: { id: destination.id },
    });
  }
  for (const place of mutation.places ?? []) {
    await persistPlace(tx, place);
  }
  for (const item of mutation.items ?? []) {
    const data = {
      assignedParticipantIds: [...(item.assignedParticipantIds ?? [])],
      createdByParticipantId: item.createdByParticipantId,
      dayId: item.dayId ?? null,
      deletedAt: item.deletedAt ?? null,
      destinationId: item.destinationId ?? null,
      durationMinutes: item.durationMinutes ?? null,
      endTime: item.endTime ?? null,
      flexibilityDate: item.flexibility.date,
      flexibilityDuration: item.flexibility.duration,
      flexibilityEndTime: item.flexibility.endTime,
      flexibilityParticipants: item.flexibility.participants,
      flexibilityPlace: item.flexibility.place,
      flexibilityStartTime: item.flexibility.startTime,
      notes: item.notes ?? null,
      placeId: item.placeId ?? null,
      position: item.position,
      scheduledDate: dateFromCivil(item.scheduledDate) ?? null,
      startTime: item.startTime ?? null,
      status: item.status,
      title: item.title,
      type: item.type,
      updatedAt: item.updatedAt,
    };
    await tx.tripItem.upsert({
      create: { ...data, createdAt: item.createdAt, id: item.id, tripId: item.tripId },
      update: data,
      where: { id: item.id },
    });
  }
  for (const guest of mutation.guestIdentities ?? []) {
    await tx.guestIdentity.upsert({
      create: {
        createdAt: guest.createdAt,
        displayName: guest.displayName,
        id: guest.id,
        claimedAt: guest.claimedAt ?? null,
        claimedByUserId: guest.claimedByUserId ?? null,
      },
      update: {
        claimedAt: guest.claimedAt ?? null,
        claimedByUserId: guest.claimedByUserId ?? null,
        displayName: guest.displayName,
      },
      where: { id: guest.id },
    });
  }
  for (const participant of mutation.participants ?? []) {
    await tx.tripParticipant.upsert({
      create: {
        accessLevel: participant.accessLevel,
        displayName: participant.displayName,
        guestIdentityId: participant.guestIdentityId ?? null,
        id: participant.id,
        isOwner: participant.isOwner,
        joinedAt: participant.joinedAt,
        leftAt: participant.leftAt ?? null,
        removedAt: participant.removedAt ?? null,
        state: participant.state,
        tripId: participant.tripId,
        userId: participant.userId ?? null,
      },
      update: {
        accessLevel: participant.accessLevel,
        displayName: participant.displayName,
        guestIdentityId: participant.guestIdentityId ?? null,
        isOwner: participant.isOwner,
        leftAt: participant.leftAt ?? null,
        removedAt: participant.removedAt ?? null,
        state: participant.state,
        userId: participant.userId ?? null,
      },
      where: { id: participant.id },
    });
  }
  for (const acceptance of mutation.invitationAcceptances ?? []) {
    await tx.tripInvitationAcceptance.upsert({
      create: acceptance,
      update: {},
      where: { id: acceptance.id },
    });
  }
  for (const session of mutation.guestSessions ?? []) {
    await tx.guestSession.upsert({
      create: {
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        guestIdentityId: session.guestIdentityId,
        id: session.id,
        lastActiveAt: session.lastActiveAt,
        participantId: session.participantId,
        revokedAt: session.revokedAt ?? null,
        tokenHash: session.tokenHash,
        tripId: session.tripId,
      },
      update: {
        lastActiveAt: session.lastActiveAt,
        revokedAt: session.revokedAt ?? null,
      },
      where: { id: session.id },
    });
  }
  for (const link of mutation.shareLinks ?? []) {
    await tx.tripShareLink.upsert({
      create: {
        accessLevel: link.accessLevel,
        codeHash: link.codeHash,
        createdAt: link.createdAt,
        createdByParticipantId: link.createdByParticipantId,
        expiresAt: link.expiresAt ?? null,
        id: link.id,
        revokedAt: link.revokedAt ?? null,
        tokenHash: link.tokenHash,
        tripId: link.tripId,
      },
      update: {
        expiresAt: link.expiresAt ?? null,
        revokedAt: link.revokedAt ?? null,
      },
      where: { id: link.id },
    });
  }
  for (const priority of mutation.priorities ?? []) {
    await tx.participantItemPriority.upsert({
      create: priority,
      update: { level: priority.level },
      where: {
        tripParticipantId_tripItemId: {
          tripItemId: priority.tripItemId,
          tripParticipantId: priority.tripParticipantId,
        },
      },
    });
  }
  for (const constraint of mutation.constraints ?? []) {
    await tx.travelConstraint.upsert({
      create: {
        createdByParticipantId: constraint.createdByParticipantId ?? null,
        id: constraint.id,
        scope: constraint.scope,
        source: constraint.source,
        strength: constraint.strength,
        targetId: constraint.targetId ?? null,
        tripId: constraint.tripId,
        type: constraint.type,
        value: constraint.value,
      },
      update: { value: constraint.value },
      where: { id: constraint.id },
    });
  }
  if (mutation.tripProfile) {
    await tx.tripProfile.upsert({
      create: {
        budgetSensitivity: mutation.tripProfile.budgetSensitivity ?? null,
        earliestStart: mutation.tripProfile.earliestStart ?? null,
        interests: [...mutation.tripProfile.interests],
        latestEnd: mutation.tripProfile.latestEnd ?? null,
        pace: mutation.tripProfile.pace ?? null,
        transportPreferences: [...mutation.tripProfile.transportPreferences],
        tripId: mutation.tripProfile.tripId,
        walkingPreference: mutation.tripProfile.walkingPreference ?? null,
      },
      update: {
        budgetSensitivity: mutation.tripProfile.budgetSensitivity ?? null,
        earliestStart: mutation.tripProfile.earliestStart ?? null,
        interests: [...mutation.tripProfile.interests],
        latestEnd: mutation.tripProfile.latestEnd ?? null,
        pace: mutation.tripProfile.pace ?? null,
        transportPreferences: [...mutation.tripProfile.transportPreferences],
        walkingPreference: mutation.tripProfile.walkingPreference ?? null,
      },
      where: { tripId: mutation.tripProfile.tripId },
    });
  }
  for (const profile of mutation.participantProfiles ?? []) {
    await tx.participantTripProfile.upsert({
      create: {
        budgetSensitivity: profile.budgetSensitivity ?? null,
        interests: [...profile.interests],
        pace: profile.pace ?? null,
        transportPreferences: [...profile.transportPreferences],
        tripParticipantId: profile.tripParticipantId,
        walkingPreference: profile.walkingPreference ?? null,
      },
      update: {
        budgetSensitivity: profile.budgetSensitivity ?? null,
        interests: [...profile.interests],
        pace: profile.pace ?? null,
        transportPreferences: [...profile.transportPreferences],
        walkingPreference: profile.walkingPreference ?? null,
      },
      where: { tripParticipantId: profile.tripParticipantId },
    });
  }
  for (const booking of mutation.bookings ?? []) {
    await tx.booking.upsert({
      create: {
        confirmationCode: booking.confirmationCode ?? null,
        createdAt: booking.createdAt,
        createdByParticipantId: booking.createdByParticipantId,
        id: booking.id,
        provider: booking.provider ?? null,
        sourceReferenceId: booking.sourceReferenceId ?? null,
        status: booking.status,
        totalAmount: booking.totalPrice?.amount ?? null,
        totalCurrency: booking.totalPrice?.currency ?? null,
        tripId: booking.tripId,
        type: booking.type,
        updatedAt: booking.updatedAt,
      },
      update: {
        confirmationCode: booking.confirmationCode ?? null,
        provider: booking.provider ?? null,
        status: booking.status,
        totalAmount: booking.totalPrice?.amount ?? null,
        totalCurrency: booking.totalPrice?.currency ?? null,
        updatedAt: booking.updatedAt,
      },
      where: { id: booking.id },
    });
    await tx.bookingComponent.deleteMany({ where: { bookingId: booking.id } });
    if (booking.components.length > 0) {
      await tx.bookingComponent.createMany({
        data: booking.components.map((component) => ({
          bookingId: booking.id,
          destinationPlaceId: component.destinationPlaceId ?? null,
          endLocalDate: dateFromCivil(component.endLocalDate) ?? null,
          endLocalTime: component.endLocalTime ?? null,
          id: component.id,
          originPlaceId: component.originPlaceId ?? null,
          participantIds: [...component.participantIds],
          placeId: component.placeId ?? null,
          startLocalDate: dateFromCivil(component.startLocalDate) ?? null,
          startLocalTime: component.startLocalTime ?? null,
          status: component.status,
          timezone: component.timezone ?? null,
          tripItemId: component.tripItemId ?? null,
          type: component.type,
        })),
      });
    }
  }
  for (const leg of mutation.travelLegs ?? []) {
    await persistTravelLeg(tx, leg);
  }
  for (const profile of mutation.roadJourneyProfiles ?? []) {
    await persistRoadJourneyProfile(tx, mutation.trip.id, profile);
  }
  for (const plan of mutation.routePlans ?? []) {
    await persistRoutePlan(tx, mutation.trip.id, plan);
  }
  for (const stop of mutation.routeStops ?? []) {
    await persistRouteStop(tx, mutation.trip.id, stop);
  }
  for (const proposal of mutation.proposals ?? []) {
    await persistProposal(tx, proposal);
  }
  for (const entry of mutation.inboxEntries ?? []) {
    await persistInboxEntry(tx, entry);
  }
  if (mutation.idempotency) {
    await tx.commandIdempotency.upsert({
      create: {
        createdAt: mutation.trip.updatedAt,
        id: createOpaqueId(mutation.trip.updatedAt.getTime()),
        key: mutation.idempotency.key,
        participantId: mutation.idempotency.participantId,
        responseJson: mutation.idempotency.responseJson,
        tripId: mutation.idempotency.tripId,
      },
      update: { responseJson: mutation.idempotency.responseJson },
      where: {
        participantId_key: {
          key: mutation.idempotency.key,
          participantId: mutation.idempotency.participantId,
        },
      },
    });
  }
}

async function persistPlace(tx: PrismaClient, place: Place): Promise<void> {
  await tx.place.upsert({
    create: {
      address: place.address ?? null,
      category: place.category ?? null,
      id: place.id,
      latitude: place.latitude ?? null,
      longitude: place.longitude ?? null,
      name: place.name,
      timezone: place.timezone ?? null,
    },
    update: {
      address: place.address ?? null,
      category: place.category ?? null,
      latitude: place.latitude ?? null,
      longitude: place.longitude ?? null,
      name: place.name,
      timezone: place.timezone ?? null,
    },
    where: { id: place.id },
  });
  for (const reference of place.externalReferences) {
    await tx.externalPlaceReference.upsert({
      create: {
        externalId: reference.externalId,
        id: `${place.id}:${reference.provider}:${reference.externalId}`,
        placeId: place.id,
        provider: reference.provider,
        url: reference.url ?? null,
      },
      update: {
        placeId: place.id,
        url: reference.url ?? null,
      },
      where: {
        provider_externalId: { externalId: reference.externalId, provider: reference.provider },
      },
    });
  }
}

async function persistTravelLeg(tx: PrismaClient, leg: TravelLeg): Promise<void> {
  const data = {
    createdByParticipantId: leg.createdByParticipantId,
    destinationItemId: leg.destinationItemId,
    distanceMeters: leg.estimate?.distanceMeters ?? null,
    durationSeconds: leg.estimate?.durationSeconds ?? null,
    endDayId: leg.endDayId ?? null,
    estimateConfidence: leg.estimate?.confidence ?? null,
    estimateLive: leg.estimate?.live ?? false,
    estimateObservedAt: leg.estimate?.source.observedAt ?? null,
    estimateProvider: leg.estimate?.source.provider ?? null,
    fxAmount: leg.fxQuote?.amount ?? null,
    fxCurrency: leg.fxQuote?.currency ?? null,
    fxObservedAt: leg.fxQuote?.observedAt ?? null,
    fxSource: leg.fxQuote?.source ?? null,
    mode: leg.mode,
    originItemId: leg.originItemId,
    originalAmount: leg.originalCost?.amount ?? null,
    originalCurrency: leg.originalCost?.currency ?? null,
    plannedArrival: leg.plannedArrival ?? null,
    plannedDeparture: leg.plannedDeparture ?? null,
    startDayId: leg.startDayId ?? null,
    state: leg.state,
  };
  await tx.travelLeg.upsert({
    create: { ...data, id: leg.id, tripId: leg.tripId },
    update: data,
    where: { id: leg.id },
  });
}

async function persistRoadJourneyProfile(
  tx: PrismaClient,
  tripId: string,
  profile: RoadJourneyProfile,
): Promise<void> {
  const data = {
    averageConsumption: profile.vehicleContext.averageConsumption ?? null,
    detourTolerance: profile.detourTolerance,
    driverParticipantIds: [...profile.driverParticipantIds],
    energyType: profile.vehicleContext.energyType,
    interestingStopsPreference: profile.interestingStopsPreference,
    nightDrivingPreference: profile.nightDrivingPreference,
    stopPreference: profile.stopPreference,
    tripId,
  };
  await tx.roadJourneyProfile.upsert({
    create: { ...data, createdAt: new Date(), travelLegId: profile.travelLegId },
    update: data,
    where: { travelLegId: profile.travelLegId },
  });
}

async function persistRoutePlan(tx: PrismaClient, tripId: string, plan: RoutePlan): Promise<void> {
  const data = {
    active: plan.active,
    distanceMeters: plan.distanceMeters ?? null,
    drivingDurationSeconds: plan.drivingDurationSeconds ?? null,
    estimatedArrival: plan.estimatedArrival ?? null,
    estimatedDeparture: plan.estimatedDeparture ?? null,
    estimatedJourneyDurationSeconds: plan.estimatedJourneyDurationSeconds ?? null,
    routeGeometryReference: plan.routeGeometryReference ?? null,
    source: plan.source,
    travelLegId: plan.travelLegId,
    tripId,
    version: plan.version,
  };
  await tx.routePlan.upsert({
    create: { ...data, createdAt: plan.createdAt, id: plan.id },
    update: data,
    where: { id: plan.id },
  });
}

async function persistRouteStop(tx: PrismaClient, tripId: string, stop: RouteStop): Promise<void> {
  if (!stop.routePlanId) {
    throw new Error("A route stop must belong to a route plan version.");
  }
  const data = {
    flexibility: stop.flexibilityProfile as unknown as Prisma.InputJsonValue,
    placeId: stop.placeId ?? null,
    plannedDurationMinutes: stop.plannedDurationMinutes ?? null,
    plannedWindow: stop.plannedWindow ?? null,
    position: stop.position,
    purposes: [...stop.purposes],
    routePlanId: stop.routePlanId,
    state: stop.state,
    title: stop.title,
    travelLegId: stop.travelLegId,
    tripId,
  };
  await tx.routeStop.upsert({
    create: { ...data, createdAt: new Date(), id: stop.id },
    update: data,
    where: { id: stop.id },
  });
}

function toRoadJourneyProfile(record: {
  averageConsumption: number | null;
  detourTolerance: RoadJourneyProfile["detourTolerance"];
  driverParticipantIds: string[];
  energyType: RoadJourneyProfile["vehicleContext"]["energyType"];
  interestingStopsPreference: RoadJourneyProfile["interestingStopsPreference"];
  nightDrivingPreference: RoadJourneyProfile["nightDrivingPreference"];
  stopPreference: RoadJourneyProfile["stopPreference"];
  travelLegId: string;
}): RoadJourneyProfile {
  return {
    detourTolerance: record.detourTolerance,
    driverParticipantIds: record.driverParticipantIds,
    interestingStopsPreference: record.interestingStopsPreference,
    nightDrivingPreference: record.nightDrivingPreference,
    stopPreference: record.stopPreference,
    travelLegId: record.travelLegId,
    vehicleContext: {
      energyType: record.energyType,
      ...(record.averageConsumption === null
        ? {}
        : { averageConsumption: record.averageConsumption }),
    },
  };
}

function toRoutePlan(record: {
  active: boolean;
  createdAt: Date;
  distanceMeters: number | null;
  drivingDurationSeconds: number | null;
  estimatedArrival: string | null;
  estimatedDeparture: string | null;
  estimatedJourneyDurationSeconds: number | null;
  id: string;
  routeGeometryReference: string | null;
  source: string;
  travelLegId: string;
  version: number;
}): RoutePlan {
  return {
    active: record.active,
    createdAt: record.createdAt,
    id: record.id,
    source: record.source,
    travelLegId: record.travelLegId,
    version: record.version,
    ...(record.distanceMeters === null ? {} : { distanceMeters: record.distanceMeters }),
    ...(record.drivingDurationSeconds === null
      ? {}
      : { drivingDurationSeconds: record.drivingDurationSeconds }),
    ...(record.estimatedArrival ? { estimatedArrival: record.estimatedArrival } : {}),
    ...(record.estimatedDeparture ? { estimatedDeparture: record.estimatedDeparture } : {}),
    ...(record.estimatedJourneyDurationSeconds === null
      ? {}
      : { estimatedJourneyDurationSeconds: record.estimatedJourneyDurationSeconds }),
    ...(record.routeGeometryReference
      ? { routeGeometryReference: record.routeGeometryReference }
      : {}),
  };
}

function toRouteStop(record: {
  flexibility: Prisma.JsonValue;
  id: string;
  placeId: string | null;
  plannedDurationMinutes: number | null;
  plannedWindow: string | null;
  position: number;
  purposes: RouteStop["purposes"][number][];
  routePlanId: string;
  state: RouteStop["state"];
  title: string;
  travelLegId: string;
}): RouteStop {
  const flexibility = record.flexibility as unknown as FlexibilityProfile;
  return {
    flexibilityProfile: createFlexibilityProfile(flexibility),
    id: record.id,
    position: record.position,
    purposes: record.purposes,
    routePlanId: record.routePlanId,
    state: record.state,
    title: record.title,
    travelLegId: record.travelLegId,
    ...(record.placeId ? { placeId: record.placeId } : {}),
    ...(record.plannedDurationMinutes === null
      ? {}
      : { plannedDurationMinutes: record.plannedDurationMinutes }),
    ...(record.plannedWindow ? { plannedWindow: record.plannedWindow } : {}),
  };
}

function toPlace(record: {
  address: string | null;
  category: string | null;
  id: string;
  latitude: number | null;
  longitude: number | null;
  name: string;
  references: Array<{ externalId: string; provider: string; url: string | null }>;
  timezone: string | null;
}): Place {
  return {
    externalReferences: record.references.map((reference) => ({
      externalId: reference.externalId,
      provider: reference.provider as Place["externalReferences"][number]["provider"],
      ...(reference.url ? { url: reference.url } : {}),
    })),
    id: record.id,
    name: record.name,
    ...(record.address ? { address: record.address } : {}),
    ...(record.category ? { category: record.category } : {}),
    ...(record.latitude === null ? {} : { latitude: record.latitude }),
    ...(record.longitude === null ? {} : { longitude: record.longitude }),
    ...(record.timezone ? { timezone: record.timezone } : {}),
  };
}

function toTravelLeg(record: {
  createdByParticipantId: string;
  destinationItemId: string;
  distanceMeters: number | null;
  durationSeconds: number | null;
  endDayId: string | null;
  estimateConfidence: string | null;
  estimateLive: boolean;
  estimateObservedAt: Date | null;
  estimateProvider: string | null;
  fxAmount: { toString(): string } | null;
  fxCurrency: string | null;
  fxObservedAt: Date | null;
  fxSource: string | null;
  id: string;
  mode: TravelLeg["mode"];
  originItemId: string;
  originalAmount: { toString(): string } | null;
  originalCurrency: string | null;
  plannedArrival: string | null;
  plannedDeparture: string | null;
  startDayId: string | null;
  state: TravelLeg["state"];
  tripId: string;
}): TravelLeg {
  return {
    createdByParticipantId: record.createdByParticipantId,
    destinationItemId: record.destinationItemId,
    id: record.id,
    mode: record.mode,
    originItemId: record.originItemId,
    state: record.state,
    tripId: record.tripId,
    ...(record.endDayId ? { endDayId: record.endDayId } : {}),
    ...(record.startDayId ? { startDayId: record.startDayId } : {}),
    ...(record.plannedArrival ? { plannedArrival: record.plannedArrival } : {}),
    ...(record.plannedDeparture ? { plannedDeparture: record.plannedDeparture } : {}),
    ...(record.originalAmount && record.originalCurrency
      ? {
          originalCost: {
            amount: record.originalAmount.toString(),
            currency: record.originalCurrency,
          },
        }
      : {}),
    ...(record.fxAmount && record.fxCurrency && record.fxObservedAt && record.fxSource
      ? {
          fxQuote: {
            amount: record.fxAmount.toString(),
            currency: record.fxCurrency,
            observedAt: record.fxObservedAt,
            source: record.fxSource,
          },
        }
      : {}),
    ...(record.distanceMeters !== null &&
    record.durationSeconds !== null &&
    record.estimateConfidence &&
    record.estimateProvider &&
    record.estimateObservedAt
      ? {
          estimate: {
            confidence: record.estimateConfidence as NonNullable<
              TravelLeg["estimate"]
            >["confidence"],
            distanceMeters: record.distanceMeters,
            durationSeconds: record.durationSeconds,
            live: record.estimateLive,
            source: {
              observedAt: record.estimateObservedAt,
              provider: record.estimateProvider,
              sourceType: "OFFICIAL_PROVIDER",
            },
          },
        }
      : {}),
  };
}

function asJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

async function persistProposal(tx: PrismaClient, proposal: AmblaProposal): Promise<void> {
  const data = {
    appliedAt: proposal.appliedAt ?? null,
    baseRevision: proposal.baseRevision,
    changeSet: asJson(proposal.changeSet),
    createdByParticipantId: proposal.createdByParticipantId,
    dismissedAt: proposal.dismissedAt ?? null,
    evidence: asJson(proposal.evidence),
    inverseChangeSet: proposal.inverseChangeSet ? asJson(proposal.inverseChangeSet) : Prisma.DbNull,
    presentedAt: proposal.presentedAt ?? null,
    reasons: asJson(proposal.reasons),
    scope: proposal.scope,
    scopeId: proposal.scopeId ?? null,
    status: proposal.status,
    supersededAt: proposal.supersededAt ?? null,
    tripId: proposal.tripId,
    undoneAt: proposal.undoneAt ?? null,
  };
  await tx.amblaProposal.upsert({
    create: { ...data, createdAt: proposal.createdAt, id: proposal.id },
    update: data,
    where: { id: proposal.id },
  });
}

async function persistJob(tx: PrismaClient, job: AmblaJob): Promise<void> {
  const data = {
    actorParticipantId: job.actorParticipantId ?? null,
    actorUserId: job.actorUserId ?? null,
    correlationId: job.correlationId ?? null,
    errorCategory: job.errorCategory ?? null,
    kind: job.kind,
    payload: asJson(job.payload),
    resultJson: job.resultJson ?? null,
    retryGuidance: job.retryGuidance ?? null,
    status: job.status,
    tripId: job.tripId ?? null,
    updatedAt: job.updatedAt,
  };
  await tx.amblaJob.upsert({
    create: { ...data, createdAt: job.createdAt, id: job.id },
    update: data,
    where: { id: job.id },
  });
}

async function persistInboxEntry(tx: PrismaClient, entry: InboxEntry): Promise<void> {
  const data = {
    candidate: entry.candidate ? asJson(entry.candidate) : Prisma.DbNull,
    contentType: entry.contentType,
    createdByParticipantId: entry.createdByParticipantId,
    extractionFailed: entry.candidate?.extractionFailed ?? false,
    processedAt: entry.processedAt ?? null,
    processedIntoBookingId: entry.processedIntoBookingId ?? null,
    processedIntoTripItemId: entry.processedIntoTripItemId ?? null,
    rawContent: entry.rawContent,
    sourceUrl: entry.sourceUrl ?? null,
    status: entry.status,
    tripId: entry.tripId,
    updatedAt: entry.updatedAt,
  };
  await tx.inboxEntry.upsert({
    create: { ...data, createdAt: entry.createdAt, id: entry.id },
    update: data,
    where: { id: entry.id },
  });
}

function toInboxEntry(record: {
  candidate: unknown;
  contentType: InboxEntry["contentType"];
  createdAt: Date;
  createdByParticipantId: string;
  extractionFailed: boolean;
  id: string;
  processedAt: Date | null;
  processedIntoBookingId: string | null;
  processedIntoTripItemId: string | null;
  rawContent: string;
  sourceUrl: string | null;
  status: InboxEntry["status"];
  tripId: string;
  updatedAt: Date;
}): InboxEntry {
  const candidate = record.candidate as InboxCandidate | null;
  return {
    contentType: record.contentType,
    createdAt: record.createdAt,
    createdByParticipantId: record.createdByParticipantId,
    id: record.id,
    rawContent: record.rawContent,
    status: record.status,
    tripId: record.tripId,
    updatedAt: record.updatedAt,
    ...(candidate ? { candidate } : {}),
    ...(record.processedAt ? { processedAt: record.processedAt } : {}),
    ...(record.processedIntoBookingId
      ? { processedIntoBookingId: record.processedIntoBookingId }
      : {}),
    ...(record.processedIntoTripItemId
      ? { processedIntoTripItemId: record.processedIntoTripItemId }
      : {}),
    ...(record.sourceUrl ? { sourceUrl: record.sourceUrl } : {}),
  };
}

function toProposal(record: {
  appliedAt: Date | null;
  baseRevision: number;
  changeSet: unknown;
  createdAt: Date;
  createdByParticipantId: string;
  dismissedAt: Date | null;
  evidence: unknown;
  id: string;
  inverseChangeSet: unknown;
  presentedAt: Date | null;
  reasons: unknown;
  scope: string;
  scopeId: string | null;
  status: AmblaProposal["status"];
  supersededAt: Date | null;
  tripId: string;
  undoneAt: Date | null;
}): AmblaProposal {
  return {
    baseRevision: record.baseRevision,
    changeSet: record.changeSet as AmblaProposal["changeSet"],
    createdAt: record.createdAt,
    createdByParticipantId: record.createdByParticipantId,
    evidence: (record.evidence as AmblaProposal["evidence"]) ?? [],
    id: record.id,
    reasons: (record.reasons as AmblaProposal["reasons"]) ?? [],
    scope: record.scope,
    status: record.status,
    tripId: record.tripId,
    ...(record.appliedAt ? { appliedAt: record.appliedAt } : {}),
    ...(record.dismissedAt ? { dismissedAt: record.dismissedAt } : {}),
    ...(record.inverseChangeSet
      ? {
          inverseChangeSet: record.inverseChangeSet as NonNullable<
            AmblaProposal["inverseChangeSet"]
          >,
        }
      : {}),
    ...(record.presentedAt ? { presentedAt: record.presentedAt } : {}),
    ...(record.scopeId ? { scopeId: record.scopeId } : {}),
    ...(record.supersededAt ? { supersededAt: record.supersededAt } : {}),
    ...(record.undoneAt ? { undoneAt: record.undoneAt } : {}),
  };
}

function toJob(record: {
  actorParticipantId: string | null;
  actorUserId: string | null;
  correlationId: string | null;
  createdAt: Date;
  errorCategory: string | null;
  id: string;
  kind: AmblaJob["kind"];
  payload: unknown;
  resultJson: string | null;
  retryGuidance: string | null;
  status: AmblaJob["status"];
  tripId: string | null;
  updatedAt: Date;
}): AmblaJob {
  return {
    createdAt: record.createdAt,
    id: record.id,
    kind: record.kind,
    payload: (record.payload as AmblaJob["payload"]) ?? {},
    status: record.status,
    updatedAt: record.updatedAt,
    ...(record.actorParticipantId ? { actorParticipantId: record.actorParticipantId } : {}),
    ...(record.actorUserId ? { actorUserId: record.actorUserId } : {}),
    ...(record.correlationId ? { correlationId: record.correlationId } : {}),
    ...(record.errorCategory ? { errorCategory: record.errorCategory } : {}),
    ...(record.resultJson ? { resultJson: record.resultJson } : {}),
    ...(record.retryGuidance ? { retryGuidance: record.retryGuidance } : {}),
    ...(record.tripId ? { tripId: record.tripId } : {}),
  };
}
