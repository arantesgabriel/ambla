import {
  ConflictError,
  decideParticipantCollision,
  EntryIntentExpiredError,
  NotFoundError,
  UnauthenticatedError,
  type IdentityUpgradePort,
  type IdentityUpgradeResult,
} from "@ambla/application";
import { createOpaqueId, SESSION_IDLE_MS } from "@ambla/domain";

import { Prisma, type PrismaClient } from "./generated/prisma/client.js";

type Transaction = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

interface LockedParticipant {
  accessLevel: "VIEW" | "PARTICIPATE" | "EDIT";
  guestIdentityId: string | null;
  id: string;
  isOwner: boolean;
  joinedAt: Date;
  leftAt: Date | null;
  removedAt: Date | null;
  state: "ACTIVE" | "LEFT" | "REMOVED";
  tripId: string;
  userId: string | null;
}

const priorityRank = { IF_TIME: 1, INTERESTED: 2, MUST_SEE: 3 } as const;

function mergeScalar<T>(field: string, survivor: T | null, absorbed: T | null): T | null {
  if (survivor !== null && absorbed !== null && survivor !== absorbed) {
    throw new ConflictError(`Participant profiles conflict on ${field}.`);
  }
  return survivor ?? absorbed;
}

async function reassignParticipantFacts(
  tx: Transaction,
  input: { absorbedId: string; survivorId: string },
): Promise<Record<string, number>> {
  const [survivorProfile, absorbedProfile] = await Promise.all([
    tx.participantTripProfile.findUnique({ where: { tripParticipantId: input.survivorId } }),
    tx.participantTripProfile.findUnique({ where: { tripParticipantId: input.absorbedId } }),
  ]);
  if (absorbedProfile) {
    const data = {
      budgetSensitivity: mergeScalar(
        "budgetSensitivity",
        survivorProfile?.budgetSensitivity ?? null,
        absorbedProfile.budgetSensitivity,
      ),
      interests: Array.from(
        new Set([...(survivorProfile?.interests ?? []), ...absorbedProfile.interests]),
      ),
      pace: mergeScalar("pace", survivorProfile?.pace ?? null, absorbedProfile.pace),
      transportPreferences: Array.from(
        new Set([
          ...(survivorProfile?.transportPreferences ?? []),
          ...absorbedProfile.transportPreferences,
        ]),
      ),
      walkingPreference: mergeScalar(
        "walkingPreference",
        survivorProfile?.walkingPreference ?? null,
        absorbedProfile.walkingPreference,
      ),
    };
    if (survivorProfile) {
      await tx.participantTripProfile.update({
        data,
        where: { tripParticipantId: input.survivorId },
      });
    } else {
      await tx.participantTripProfile.create({
        data: { ...data, tripParticipantId: input.survivorId },
      });
    }
    await tx.participantTripProfile.delete({ where: { tripParticipantId: input.absorbedId } });
  }

  const absorbedPriorities = await tx.participantItemPriority.findMany({
    where: { tripParticipantId: input.absorbedId },
  });
  for (const priority of absorbedPriorities) {
    const survivorPriority = await tx.participantItemPriority.findUnique({
      where: {
        tripParticipantId_tripItemId: {
          tripItemId: priority.tripItemId,
          tripParticipantId: input.survivorId,
        },
      },
    });
    if (!survivorPriority) {
      await tx.participantItemPriority.update({
        data: { tripParticipantId: input.survivorId },
        where: {
          tripParticipantId_tripItemId: {
            tripItemId: priority.tripItemId,
            tripParticipantId: input.absorbedId,
          },
        },
      });
    } else {
      if (priorityRank[priority.level] > priorityRank[survivorPriority.level]) {
        await tx.participantItemPriority.update({
          data: { level: priority.level },
          where: {
            tripParticipantId_tripItemId: {
              tripItemId: priority.tripItemId,
              tripParticipantId: input.survivorId,
            },
          },
        });
      }
      await tx.participantItemPriority.delete({
        where: {
          tripParticipantId_tripItemId: {
            tripItemId: priority.tripItemId,
            tripParticipantId: input.absorbedId,
          },
        },
      });
    }
  }

  const scalarTables = [
    "trip_items",
    "bookings",
    "travel_legs",
    "ambla_proposals",
    "inbox_entries",
    "trip_share_links",
  ] as const;
  const counts: Record<string, number> = {
    priorities: absorbedPriorities.length,
    profiles: absorbedProfile ? 1 : 0,
  };
  for (const table of scalarTables) {
    const changed = await tx.$executeRawUnsafe(
      `UPDATE "${table}" SET "createdByParticipantId" = $1 WHERE "createdByParticipantId" = $2`,
      input.survivorId,
      input.absorbedId,
    );
    counts[table] = changed;
  }
  counts.travelConstraints = await tx.$executeRaw`
    UPDATE "travel_constraints" SET "createdByParticipantId" = ${input.survivorId}
    WHERE "createdByParticipantId" = ${input.absorbedId}
  `;
  counts.participantConstraints = await tx.$executeRaw`
    UPDATE "travel_constraints" SET "targetId" = ${input.survivorId}
    WHERE "scope" = 'PARTICIPANT' AND "targetId" = ${input.absorbedId}
  `;
  counts.changeRecords = await tx.$executeRaw`
    UPDATE "change_records" SET "actorParticipantId" = ${input.survivorId}
    WHERE "actorParticipantId" = ${input.absorbedId}
  `;
  counts.amblaJobs = await tx.$executeRaw`
    UPDATE "ambla_jobs" SET "actorParticipantId" = ${input.survivorId}
    WHERE "actorParticipantId" = ${input.absorbedId}
  `;
  counts.invitationAcceptances = await tx.$executeRaw`
    UPDATE "trip_invitation_acceptances" SET "participantId" = ${input.survivorId}
    WHERE "participantId" = ${input.absorbedId}
  `;
  counts.guestSessions = await tx.$executeRaw`
    UPDATE "guest_sessions" SET "participantId" = ${input.survivorId}
    WHERE "participantId" = ${input.absorbedId}
  `;
  for (const [table, column] of [
    ["trip_items", "assignedParticipantIds"],
    ["booking_components", "participantIds"],
    ["road_journey_profiles", "driverParticipantIds"],
  ] as const) {
    counts[`${table}.${column}`] = await tx.$executeRawUnsafe(
      `UPDATE "${table}" SET "${column}" = ARRAY(SELECT DISTINCT value FROM unnest(array_replace("${column}", $1, $2)) AS value) WHERE $1 = ANY("${column}")`,
      input.absorbedId,
      input.survivorId,
    );
  }
  const duplicateKeys = await tx.commandIdempotency.findMany({
    select: { id: true, key: true },
    where: { participantId: input.absorbedId },
  });
  for (const key of duplicateKeys) {
    const existing = await tx.commandIdempotency.findUnique({
      where: { participantId_key: { key: key.key, participantId: input.survivorId } },
    });
    if (existing) await tx.commandIdempotency.delete({ where: { id: key.id } });
    else
      await tx.commandIdempotency.update({
        data: { participantId: input.survivorId },
        where: { id: key.id },
      });
  }
  counts.commandIdempotency = duplicateKeys.length;
  return counts;
}

interface IdentityUpgradeObserver {
  attempt?(facts: { guestIdentityId: string; userId: string }): void;
  replay?(facts: { affectedCount: number; guestIdentityId: string; userId: string }): void;
  rollback?(facts: { category: string; guestIdentityId: string }): void;
  success?(facts: { affectedCount: number; guestIdentityId: string; userId: string }): void;
}

interface StoredUpgradeResult {
  readonly continuation?: {
    readonly action: "CREATE_TRIP";
    readonly destination: string;
    readonly entryIntentId: string;
    readonly tripId: string;
  };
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
    ...(stored.continuation ? { continuation: stored.continuation } : {}),
  };
}

function draftFromJson(value: Prisma.JsonValue): {
  defaultCurrency: string;
  destination?: string;
  endDate?: string;
  name: string;
  startDate?: string;
} {
  if (!value || Array.isArray(value) || typeof value !== "object") {
    throw new ConflictError("The preserved Trip draft is invalid.");
  }
  const draft = value as Record<string, Prisma.JsonValue>;
  if (
    typeof draft.name !== "string" ||
    typeof draft.defaultCurrency !== "string" ||
    !/^[A-Z]{3}$/.test(draft.defaultCurrency)
  ) {
    throw new ConflictError("The preserved Trip draft is invalid.");
  }
  return {
    defaultCurrency: draft.defaultCurrency,
    name: draft.name,
    ...(typeof draft.destination === "string" ? { destination: draft.destination } : {}),
    ...(typeof draft.endDate === "string" ? { endDate: draft.endDate } : {}),
    ...(typeof draft.startDate === "string" ? { startDate: draft.startDate } : {}),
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

              const entryIntent = input.entryIntentBindingHash
                ? await tx.resumableEntryIntent.findUnique({
                    where: { browserBindingHash: input.entryIntentBindingHash },
                  })
                : null;
              if (entryIntent) {
                if (
                  entryIntent.guestIdentityId !== input.guestIdentityId ||
                  entryIntent.cancelledAt ||
                  entryIntent.consumedAt
                ) {
                  throw new ConflictError("The preserved continuation cannot be used.");
                }
                if (entryIntent.expiresAt.getTime() <= now.getTime()) {
                  throw new EntryIntentExpiredError();
                }
                if (
                  entryIntent.kind !== "plan-trip" ||
                  entryIntent.action !== "CREATE_TRIP" ||
                  entryIntent.destination !== "/trips/new"
                ) {
                  throw new ConflictError("The preserved continuation is invalid.");
                }
              }

              const participants = await tx.$queryRaw<LockedParticipant[]>`
              SELECT "id", "tripId", "userId", "guestIdentityId", "accessLevel", "isOwner",
                     "joinedAt", "state", "leftAt", "removedAt"
              FROM "trip_participants"
              WHERE "guestIdentityId" = ${input.guestIdentityId}
              ORDER BY "tripId", "id"
              FOR UPDATE
            `;
              if (participants.length === 0) {
                throw new ConflictError("This guest identity has no eligible Trip participation.");
              }

              const tripIds = participants.map((participant) => participant.tripId);
              const userParticipants = await tx.$queryRaw<LockedParticipant[]>`
                SELECT "id", "tripId", "userId", "guestIdentityId", "accessLevel", "isOwner",
                       "joinedAt", "state", "leftAt", "removedAt"
                FROM "trip_participants"
                WHERE "tripId" IN (${Prisma.join(tripIds)}) AND "userId" = ${input.userId}
                ORDER BY "tripId", "id"
                FOR UPDATE
              `;
              const userByTrip = new Map(
                userParticipants.map((participant) => [participant.tripId, participant]),
              );

              await tx.$queryRaw<Array<{ id: string }>>`
              SELECT "id" FROM "trips"
              WHERE "id" IN (${Prisma.join(tripIds)})
              ORDER BY "id"
              FOR UPDATE
            `;

              const affected: Array<{ participantId: string; revision: number; tripId: string }> =
                [];
              const upgradeId = createOpaqueId(now.getTime());
              const merges: Array<{
                absorbedParticipantId: string;
                counts: Record<string, number>;
                resolution: string;
                survivorParticipantId: string;
                tripId: string;
              }> = [];
              for (const [index, participant] of participants.entries()) {
                const collision = userByTrip.get(participant.tripId);
                let survivorId = participant.id;
                if (collision) {
                  const decision = decideParticipantCollision({
                    guest: participant,
                    user: collision,
                  });
                  const survivor = decision.survivorId === participant.id ? participant : collision;
                  const absorbed = decision.absorbedId === participant.id ? participant : collision;
                  const counts = await reassignParticipantFacts(tx, {
                    absorbedId: absorbed.id,
                    survivorId: survivor.id,
                  });
                  await tx.tripParticipant.delete({ where: { id: absorbed.id } });
                  await tx.tripParticipant.update({
                    data: {
                      accessLevel: decision.accessLevel,
                      guestIdentityId: null,
                      leftAt:
                        decision.state === "LEFT"
                          ? (participant.leftAt ?? collision.leftAt ?? now)
                          : null,
                      removedAt:
                        decision.state === "REMOVED"
                          ? (participant.removedAt ?? collision.removedAt ?? now)
                          : null,
                      state: decision.state,
                      userId: input.userId,
                    },
                    where: { id: survivor.id },
                  });
                  survivorId = survivor.id;
                  merges.push({
                    absorbedParticipantId: absorbed.id,
                    counts,
                    resolution: decision.resolution,
                    survivorParticipantId: survivor.id,
                    tripId: participant.tripId,
                  });
                } else {
                  await tx.tripParticipant.update({
                    data: { guestIdentityId: null, userId: input.userId },
                    where: { id: participant.id },
                  });
                }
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
                    actorParticipantId: survivorId,
                    createdAt: now,
                    executionSource: "MANUAL",
                    id: createOpaqueId(now.getTime() + index),
                    revision: trip.revision,
                    summary: "Upgraded Guest identity",
                    tripId: participant.tripId,
                  },
                });
                affected.push({
                  participantId: survivorId,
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

              let continuation: StoredUpgradeResult["continuation"];
              if (entryIntent) {
                const draft = draftFromJson(entryIntent.draft);
                const tripId = createOpaqueId(now.getTime() + 10_000);
                const ownerId = createOpaqueId(now.getTime() + 10_001);
                const user = await tx.user.findUniqueOrThrow({
                  select: { displayName: true },
                  where: { id: input.userId },
                });
                await tx.trip.create({
                  data: {
                    administrativeState: "OPEN",
                    createdAt: now,
                    creationOrigin: "REGISTERED",
                    defaultCurrency: draft.defaultCurrency,
                    id: tripId,
                    name: draft.name,
                    ownerParticipantId: ownerId,
                    revision: 0,
                    updatedAt: now,
                    ...(draft.endDate
                      ? { endDate: new Date(`${draft.endDate}T00:00:00.000Z`) }
                      : {}),
                    ...(draft.startDate
                      ? { startDate: new Date(`${draft.startDate}T00:00:00.000Z`) }
                      : {}),
                  },
                });
                await tx.tripParticipant.create({
                  data: {
                    accessLevel: "EDIT",
                    displayName: user.displayName,
                    id: ownerId,
                    isOwner: true,
                    joinedAt: now,
                    state: "ACTIVE",
                    tripId,
                    userId: input.userId,
                  },
                });
                await tx.tripProfile.create({
                  data: { interests: [], transportPreferences: [], tripId },
                });
                if (draft.destination) {
                  await tx.tripDestination.create({
                    data: {
                      id: createOpaqueId(now.getTime() + 10_002),
                      name: draft.destination,
                      order: 1,
                      tripId,
                    },
                  });
                }
                await tx.changeRecord.create({
                  data: {
                    actorParticipantId: ownerId,
                    createdAt: now,
                    executionSource: "MANUAL",
                    id: createOpaqueId(now.getTime() + 10_003),
                    revision: 0,
                    summary: "Created the trip",
                    tripId,
                  },
                });
                const consumed = await tx.resumableEntryIntent.updateMany({
                  data: { consumedAt: now, updatedAt: now },
                  where: { consumedAt: null, id: entryIntent.id },
                });
                if (consumed.count !== 1) {
                  throw new ConflictError("The continuation was already consumed.");
                }
                continuation = {
                  action: "CREATE_TRIP",
                  destination: `/trips/${tripId}/itinerary`,
                  entryIntentId: entryIntent.id,
                  tripId,
                };
              }
              await tx.guestSession.updateMany({
                data: { revokedAt: now },
                where: { guestIdentityId: input.guestIdentityId, revokedAt: null },
              });

              const stored: StoredUpgradeResult = {
                guestIdentityId: input.guestIdentityId,
                participants: affected,
                upgradedAt: now.toISOString(),
                userId: input.userId,
                ...(continuation ? { continuation } : {}),
              };
              await tx.identityUpgrade.create({
                data: {
                  guestIdentityId: input.guestIdentityId,
                  id: upgradeId,
                  idempotencyKey: input.idempotencyKey,
                  result: stored as unknown as Prisma.InputJsonValue,
                  upgradedAt: now,
                  userId: input.userId,
                },
              });
              for (const [index, merge] of merges.entries()) {
                await tx.participantMergeProvenance.create({
                  data: {
                    absorbedParticipantId: merge.absorbedParticipantId,
                    id: createOpaqueId(now.getTime() + participants.length + index + 1),
                    identityUpgradeId: upgradeId,
                    mergedAt: now,
                    reassociatedCounts: merge.counts,
                    resolution: merge.resolution,
                    survivorParticipantId: merge.survivorParticipantId,
                    tripId: merge.tripId,
                  },
                });
              }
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
