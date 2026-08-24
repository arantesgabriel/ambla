import {
  ConflictError,
  NotFoundError,
  UnauthenticatedError,
  type IdentityUpgradePort,
  type IdentityUpgradeResult,
} from "@ambla/application";
import { createOpaqueId, SESSION_IDLE_MS } from "@ambla/domain";

import { Prisma, type PrismaClient } from "./generated/prisma/client.js";

interface IdentityUpgradeObserver {
  attempt?(facts: { guestIdentityId: string; userId: string }): void;
  replay?(facts: { affectedCount: number; guestIdentityId: string; userId: string }): void;
  rollback?(facts: { category: string; guestIdentityId: string }): void;
  success?(facts: { affectedCount: number; guestIdentityId: string; userId: string }): void;
}

interface StoredUpgradeResult {
  readonly guestIdentityId: string;
  readonly participants: ReadonlyArray<{
    readonly participantId: string;
    readonly revision: number;
    readonly tripId: string;
  }>;
  readonly upgradedAt: string;
  readonly userId: string;
}

function restoreResult(
  result: Prisma.JsonValue,
  outcome: IdentityUpgradeResult["outcome"],
): IdentityUpgradeResult {
  const stored = result as unknown as StoredUpgradeResult;
  return {
    guestIdentityId: stored.guestIdentityId,
    outcome,
    participants: stored.participants,
    upgradedAt: new Date(stored.upgradedAt),
    userId: stored.userId,
  };
}

function safeCategory(error: unknown): string {
  return error instanceof ConflictError
    ? "conflict"
    : error instanceof UnauthenticatedError
      ? "invalid-credential"
      : error instanceof NotFoundError
        ? "not-found"
        : "transaction-failed";
}

function isSerializationFailure(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  const databaseCode =
    error.meta && typeof error.meta === "object" && "code" in error.meta
      ? String(error.meta.code)
      : undefined;
  return (
    error.code === "P2034" ||
    databaseCode === "40001" ||
    (error.code === "P2010" && error.message.includes("40001"))
  );
}

async function retrySerializable<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= 2 || !isSerializationFailure(error)) throw error;
    }
  }
}

export function createPrismaIdentityUpgradePort(
  client: PrismaClient,
  options: {
    readonly clock?: { now(): Date };
    /** Test-only transaction fault seam; production callers must omit it. */
    readonly faultAfterParticipant?: (participantIndex: number) => void;
    readonly observer?: IdentityUpgradeObserver;
  } = {},
): IdentityUpgradePort {
  const clock = options.clock ?? { now: () => new Date() };
  return {
    async upgrade(input) {
      options.observer?.attempt?.({
        guestIdentityId: input.guestIdentityId,
        userId: input.userId,
      });
      try {
        const result = await retrySerializable(() =>
          client.$transaction(
            async (tx) => {
              const now = clock.now();
              const guests = await tx.$queryRaw<
                Array<{ claimedByUserId: string | null; id: string }>
              >`
              SELECT "id", "claimedByUserId"
              FROM "guest_identities"
              WHERE "id" = ${input.guestIdentityId}
              FOR UPDATE
            `;
              const guest = guests[0];
              if (!guest) throw new NotFoundError("That guest identity was not found.");

              const existing = await tx.identityUpgrade.findUnique({
                where: { guestIdentityId: input.guestIdentityId },
              });
              if (existing) {
                const credential = await tx.guestSession.findFirst({
                  select: { id: true },
                  where: {
                    guestIdentityId: input.guestIdentityId,
                    id: input.guestSessionId,
                  },
                });
                if (!credential) {
                  throw new UnauthenticatedError("GuestSession does not prove this identity.");
                }
                if (existing.userId !== input.userId) {
                  throw new ConflictError(
                    "This guest identity already belongs to another account.",
                  );
                }
                return restoreResult(existing.result, "already-upgraded");
              }
              if (guest.claimedByUserId && guest.claimedByUserId !== input.userId) {
                throw new ConflictError("This guest identity already belongs to another account.");
              }

              const users = await tx.$queryRaw<Array<{ id: string }>>`
              SELECT "id" FROM "users" WHERE "id" = ${input.userId} FOR UPDATE
            `;
              if (!users[0]) throw new NotFoundError("That registered user was not found.");

              const idleCutoff = new Date(now.getTime() - SESSION_IDLE_MS);
              const sessions = await tx.$queryRaw<Array<{ id: string }>>`
              SELECT session."id"
              FROM "guest_sessions" AS session
              INNER JOIN "trip_participants" AS participant
                ON participant."id" = session."participantId"
              WHERE session."id" = ${input.guestSessionId}
                AND session."guestIdentityId" = ${input.guestIdentityId}
                AND session."revokedAt" IS NULL
                AND session."expiresAt" > ${now}
                AND session."lastActiveAt" > ${idleCutoff}
                AND participant."state" = 'ACTIVE'
              FOR UPDATE
            `;
              if (!sessions[0]) {
                throw new UnauthenticatedError("An active GuestSession is required to register.");
              }

              const participants = await tx.$queryRaw<Array<{ id: string; tripId: string }>>`
              SELECT "id", "tripId"
              FROM "trip_participants"
              WHERE "guestIdentityId" = ${input.guestIdentityId}
              ORDER BY "tripId", "id"
              FOR UPDATE
            `;
              if (participants.length === 0) {
                throw new ConflictError("This guest identity has no eligible Trip participation.");
              }

              const tripIds = participants.map((participant) => participant.tripId);
              const collisions = await tx.tripParticipant.count({
                where: { tripId: { in: tripIds }, userId: input.userId },
              });
              if (collisions > 0) {
                throw new ConflictError("Participant collision requires reconciliation.");
              }

              await tx.$queryRaw<Array<{ id: string }>>`
              SELECT "id" FROM "trips"
              WHERE "id" IN (${Prisma.join(tripIds)})
              ORDER BY "id"
              FOR UPDATE
            `;

              const affected: Array<{ participantId: string; revision: number; tripId: string }> =
                [];
              for (const [index, participant] of participants.entries()) {
                await tx.tripParticipant.update({
                  data: { guestIdentityId: null, userId: input.userId },
                  where: { id: participant.id },
                });
                options.faultAfterParticipant?.(index);
                const trip = await tx.trip.update({
                  data: {
                    guestClaimable: false,
                    revision: { increment: 1 },
                    updatedAt: now,
                  },
                  select: { revision: true },
                  where: { id: participant.tripId },
                });
                await tx.changeRecord.create({
                  data: {
                    actorParticipantId: participant.id,
                    createdAt: now,
                    executionSource: "MANUAL",
                    id: createOpaqueId(now.getTime() + index),
                    revision: trip.revision,
                    summary: "Upgraded Guest identity",
                    tripId: participant.tripId,
                  },
                });
                affected.push({
                  participantId: participant.id,
                  revision: trip.revision,
                  tripId: participant.tripId,
                });
              }

              const guestProgress = await tx.guestIdentity.findUniqueOrThrow({
                select: {
                  onboardingCompletedAt: true,
                  onboardingCompletedIntents: true,
                  onboardingVersion: true,
                },
                where: { id: input.guestIdentityId },
              });
              const userProgress = await tx.user.findUniqueOrThrow({
                select: {
                  onboardingCompletedAt: true,
                  onboardingCompletedIntents: true,
                  onboardingVersion: true,
                },
                where: { id: input.userId },
              });
            const completedVersions = [
              userProgress.onboardingVersion,
              guestProgress.onboardingVersion,
            ].filter((version): version is number => version !== null);
            const onboardingVersion =
              completedVersions.length === 0 ? null : Math.max(...completedVersions);
            const completedAt = [
              {
                at: userProgress.onboardingCompletedAt,
                version: userProgress.onboardingVersion,
              },
              {
                at: guestProgress.onboardingCompletedAt,
                version: guestProgress.onboardingVersion,
              },
            ]
              .filter(
                (progress): progress is { at: Date; version: number } =>
                  progress.at !== null && progress.version === onboardingVersion,
              )
              .map((progress) => progress.at)
              .sort((left, right) => left.getTime() - right.getTime())[0];
            await tx.user.update({
                data: {
                  onboardingCompletedAt: completedAt ?? null,
                  onboardingCompletedIntents: Array.from(
                    new Set([
                      ...userProgress.onboardingCompletedIntents,
                      ...guestProgress.onboardingCompletedIntents,
                    ]),
                  ),
                  onboardingVersion,
                  updatedAt: now,
                },
                where: { id: input.userId },
              });
              await tx.guestIdentity.update({
                data: { claimedAt: now, claimedByUserId: input.userId },
                where: { id: input.guestIdentityId },
              });
              await tx.guestSession.updateMany({
                data: { revokedAt: now },
                where: { guestIdentityId: input.guestIdentityId, revokedAt: null },
              });

              const stored: StoredUpgradeResult = {
                guestIdentityId: input.guestIdentityId,
                participants: affected,
                upgradedAt: now.toISOString(),
                userId: input.userId,
              };
              await tx.identityUpgrade.create({
                data: {
                  guestIdentityId: input.guestIdentityId,
                  id: createOpaqueId(now.getTime()),
                  idempotencyKey: input.idempotencyKey,
                  result: stored as unknown as Prisma.InputJsonValue,
                  upgradedAt: now,
                  userId: input.userId,
                },
              });
              for (const participant of affected) {
                const payload = JSON.stringify({
                  revision: participant.revision,
                  tripId: participant.tripId,
                });
                await tx.$executeRaw`SELECT pg_notify('ambla_trip_changes', ${payload})`;
              }
              return restoreResult(stored as unknown as Prisma.JsonValue, "upgraded");
            },
            {
              isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
              maxWait: 10_000,
              timeout: 20_000,
            },
          ),
        );
        const facts = {
          affectedCount: result.participants.length,
          guestIdentityId: input.guestIdentityId,
          userId: input.userId,
        };
        if (result.outcome === "upgraded") options.observer?.success?.(facts);
        else options.observer?.replay?.(facts);
        return result;
      } catch (error) {
        options.observer?.rollback?.({
          category: safeCategory(error),
          guestIdentityId: input.guestIdentityId,
        });
        throw error;
      }
    },
  };
}
