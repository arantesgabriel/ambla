import { createPrivacyCommands, type PrivacyRequestRepository } from "@ambla/application";
import {
  anonymizeUser,
  completePrivacyRequest,
  type PrivacyRequest,
  type User,
} from "@ambla/domain";

import { Prisma, type PrismaClient } from "./generated/prisma/client.js";
import { createPrismaTripWorkspace } from "./trip-workspace.js";

function toPrivacyRequest(record: {
  completedAt: Date | null;
  id: string;
  kind: PrivacyRequest["kind"];
  purgeDueAt: Date | null;
  requestedAt: Date;
  status: PrivacyRequest["status"];
  userId: string;
}): PrivacyRequest {
  return {
    id: record.id,
    kind: record.kind,
    requestedAt: record.requestedAt,
    status: record.status,
    userId: record.userId,
    ...(record.completedAt ? { completedAt: record.completedAt } : {}),
    ...(record.purgeDueAt ? { purgeDueAt: record.purgeDueAt } : {}),
  };
}

function toUser(record: {
  authUserId: string;
  createdAt: Date;
  displayName: string;
  id: string;
  locale: string | null;
  purgedAt: Date | null;
}): User {
  return {
    authUserId: record.authUserId,
    createdAt: record.createdAt,
    displayName: record.displayName,
    id: record.id,
    ...(record.locale ? { locale: record.locale } : {}),
    ...(record.purgedAt ? { purgedAt: record.purgedAt } : {}),
  };
}

function createRequestRepository(client: PrismaClient): PrivacyRequestRepository {
  return {
    async listByUser(userId) {
      return (
        await client.privacyRequest.findMany({
          orderBy: { requestedAt: "desc" },
          where: { userId },
        })
      ).map(toPrivacyRequest);
    },
    async listDueDeletions(now) {
      return (
        await client.privacyRequest.findMany({
          where: { kind: "DELETION", purgeDueAt: { lte: now }, status: "ACCEPTED" },
        })
      ).map(toPrivacyRequest);
    },
    async save(request) {
      const data = {
        completedAt: request.completedAt ?? null,
        kind: request.kind,
        purgeDueAt: request.purgeDueAt ?? null,
        requestedAt: request.requestedAt,
        status: request.status,
        updatedAt: request.completedAt ?? request.requestedAt,
        userId: request.userId,
      };
      return toPrivacyRequest(
        await client.privacyRequest.upsert({
          create: { ...data, createdAt: request.requestedAt, id: request.id },
          update: data,
          where: { id: request.id },
        }),
      );
    },
  };
}

export function createPrismaPrivacyCommands(client: PrismaClient) {
  const requests = createRequestRepository(client);
  const workspace = createPrismaTripWorkspace(client);
  const users = {
    async establish(user: User): Promise<User> {
      return toUser(
        await client.user.upsert({
          create: {
            authUserId: user.authUserId,
            createdAt: user.createdAt,
            displayName: user.displayName,
            id: user.id,
            locale: user.locale ?? null,
            updatedAt: user.createdAt,
          },
          update: {},
          where: { authUserId: user.authUserId },
        }),
      );
    },
    async findByAuthUserId(authUserId: string): Promise<User | undefined> {
      const record = await client.user.findUnique({ where: { authUserId } });
      return record ? toUser(record) : undefined;
    },
    async findById(id: string): Promise<User | undefined> {
      const record = await client.user.findUnique({ where: { id } });
      return record ? toUser(record) : undefined;
    },
    async saveProfile(user: User): Promise<User> {
      return toUser(
        await client.user.update({
          data: {
            displayName: user.displayName,
            locale: user.locale ?? null,
            purgedAt: user.purgedAt ?? null,
            updatedAt: user.purgedAt ?? new Date(),
          },
          where: { id: user.id },
        }),
      );
    },
  };

  return createPrivacyCommands({
    async completePrimaryDataPurge(request, now) {
      return client.$transaction(async (transaction) => {
        const storedRequest = await transaction.privacyRequest.findUnique({
          where: { id: request.id },
        });
        if (
          !storedRequest ||
          storedRequest.kind !== "DELETION" ||
          storedRequest.status !== "ACCEPTED" ||
          !storedRequest.purgeDueAt ||
          storedRequest.purgeDueAt > now
        ) {
          return { kind: "not-due" } as const;
        }
        const storedUser = await transaction.user.findUnique({
          include: { authUser: true },
          where: { id: storedRequest.userId },
        });
        if (!storedUser) {
          await transaction.privacyRequest.update({
            data: { completedAt: now, status: "COMPLETED", updatedAt: now },
            where: { id: storedRequest.id },
          });
          return { kind: "already-completed" } as const;
        }
        if (storedUser.purgedAt) {
          await transaction.privacyRequest.update({
            data: { completedAt: now, status: "COMPLETED", updatedAt: now },
            where: { id: storedRequest.id },
          });
          return { kind: "already-completed" } as const;
        }

        const participants = await transaction.tripParticipant.findMany({
          select: { id: true, isOwner: true, tripId: true },
          where: { userId: storedUser.id },
        });
        const participantIds = participants.map(({ id }) => id);
        const ownedParticipants = participants.filter(({ isOwner }) => isOwner);
        const soloOwnedTripIds: string[] = [];
        for (const participant of ownedParticipants) {
          const otherActiveParticipants = await transaction.tripParticipant.count({
            where: {
              id: { not: participant.id },
              state: "ACTIVE",
              tripId: participant.tripId,
            },
          });
          if (otherActiveParticipants === 0) {
            soloOwnedTripIds.push(participant.tripId);
          }
        }
        const preservedParticipants = participants.filter(
          ({ tripId }) => !soloOwnedTripIds.includes(tripId),
        );

        // A solo private Trip has no remaining data subject to serve. Collaborative Trips retain
        // official history and their owner invariant through an anonymous placeholder identity.
        await transaction.trip.deleteMany({ where: { id: { in: soloOwnedTripIds } } });
        // Idempotency responses are replay snapshots, not audit history. They may contain the
        // sensitive representation returned by a command even after source rows are sanitized.
        await transaction.commandIdempotency.deleteMany({
          where: { participantId: { in: participantIds } },
        });
        await transaction.participantItemPriority.deleteMany({
          where: { tripParticipantId: { in: participantIds } },
        });
        await transaction.participantTripProfile.deleteMany({
          where: { tripParticipantId: { in: participantIds } },
        });
        await transaction.booking.updateMany({
          data: { confirmationCode: null },
          where: { createdByParticipantId: { in: participantIds } },
        });
        await transaction.tripItem.updateMany({
          data: { notes: null },
          where: { createdByParticipantId: { in: participantIds } },
        });
        await transaction.inboxEntry.updateMany({
          data: { candidate: Prisma.DbNull, rawContent: "[content removed]", sourceUrl: null },
          where: { createdByParticipantId: { in: participantIds } },
        });
        await transaction.travelConstraint.deleteMany({
          where: { createdByParticipantId: { in: participantIds } },
        });
        await transaction.amblaProposal.deleteMany({
          where: { createdByParticipantId: { in: participantIds } },
        });
        await transaction.amblaJob.deleteMany({
          where: {
            OR: [{ actorParticipantId: { in: participantIds } }, { actorUserId: storedUser.id }],
          },
        });
        for (const participant of preservedParticipants) {
          const placeholderId = `purged-guest-${participant.id}`;
          await transaction.guestIdentity.upsert({
            create: {
              createdAt: now,
              displayName: "Deleted traveler",
              id: placeholderId,
            },
            update: { claimedAt: null, claimedByUserId: null, displayName: "Deleted traveler" },
            where: { id: placeholderId },
          });
          await transaction.tripParticipant.update({
            data: {
              displayName: "Deleted traveler",
              guestIdentityId: placeholderId,
              ...(participant.isOwner
                ? { leftAt: null, state: "ACTIVE" }
                : { leftAt: now, state: "LEFT" }),
              userId: null,
            },
            where: { id: participant.id },
          });
        }
        await transaction.guestSession.deleteMany({
          where: { guestIdentity: { claimedByUserId: storedUser.id } },
        });
        await transaction.guestIdentity.updateMany({
          data: {
            claimedAt: null,
            claimedByUserId: null,
            displayName: "Deleted traveler",
          },
          where: { claimedByUserId: storedUser.id },
        });
        await transaction.providerSpendEvent.updateMany({
          data: { userId: null },
          where: { userId: storedUser.id },
        });
        await transaction.authSession.deleteMany({ where: { userId: storedUser.authUserId } });
        await transaction.authAccount.deleteMany({ where: { userId: storedUser.authUserId } });
        await transaction.authVerification.deleteMany({
          where: { identifier: storedUser.authUser.email },
        });
        await transaction.authUser.update({
          data: {
            email: `purged-${storedUser.authUserId}@purged.invalid`,
            image: null,
            name: "Deleted traveler",
            updatedAt: now,
          },
          where: { id: storedUser.authUserId },
        });
        const anonymized = anonymizeUser(toUser(storedUser), now, toPrivacyRequest(storedRequest));
        const updated = await transaction.user.update({
          data: {
            displayName: anonymized.displayName,
            locale: null,
            purgedAt: now,
            updatedAt: now,
          },
          where: { id: storedUser.id },
        });
        const completed = completePrivacyRequest(toPrivacyRequest(storedRequest), now);
        await transaction.privacyRequest.update({
          data: { completedAt: now, status: completed.status, updatedAt: now },
          where: { id: storedRequest.id },
        });
        return { kind: "purged", user: toUser(updated) } as const;
      });
    },
    async listTrips(userId) {
      const trips = await workspace.listTripsForUser(userId);
      return Promise.all(
        trips.map(async (trip) => {
          const destinations = await workspace.listDestinations(trip.id);
          return {
            id: trip.id,
            name: trip.name,
            ...(destinations[0]?.name ? { destinationName: destinations[0].name } : {}),
          };
        }),
      );
    },
    requests,
    users,
  });
}
