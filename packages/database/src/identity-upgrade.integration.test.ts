import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { createDatabase } from "./index.js";
import { createPrismaIdentityUpgradePort } from "./identity-upgrade.js";

const execFileAsync = promisify(execFile);
const workspaceRoot = path.resolve(import.meta.dirname, "../../..");
let container: StartedPostgreSqlContainer;
let database: ReturnType<typeof createDatabase>;

const at = new Date("2026-08-24T12:00:00.000Z");

async function seedNonCollidingIdentity() {
  await database.client.authUser.create({
    data: {
      createdAt: at,
      email: "mia@example.test",
      emailVerified: true,
      id: "auth-mia",
      name: "Mia",
      updatedAt: at,
    },
  });
  await database.client.user.create({
    data: {
      authUserId: "auth-mia",
      createdAt: at,
      displayName: "Mia",
      id: "user-mia",
      onboardingCompletedIntents: ["direct-signup"],
      onboardingCompletedAt: new Date("2026-08-23T12:00:00.000Z"),
      onboardingVersion: 1,
      updatedAt: at,
    },
  });
  await database.client.guestIdentity.create({
    data: {
      createdAt: at,
      displayName: "Guest Mia",
      id: "guest-mia",
      onboardingCompletedAt: at,
      onboardingCompletedIntents: ["plan-trip", "invite-join"],
      onboardingVersion: 3,
    },
  });
  for (const suffix of ["one", "two"] as const) {
    await database.client.trip.create({
      data: {
        administrativeState: "OPEN",
        createdAt: at,
        defaultCurrency: "USD",
        id: `trip-${suffix}`,
        name: `Trip ${suffix}`,
        ownerParticipantId: `participant-${suffix}`,
        revision: suffix === "one" ? 2 : 5,
        updatedAt: at,
      },
    });
    await database.client.tripParticipant.create({
      data: {
        accessLevel: "EDIT",
        displayName: "Guest Mia",
        guestIdentityId: "guest-mia",
        id: `participant-${suffix}`,
        isOwner: true,
        joinedAt: at,
        state: "ACTIVE",
        tripId: `trip-${suffix}`,
      },
    });
    await database.client.guestSession.create({
      data: {
        createdAt: at,
        expiresAt: new Date("2026-11-20T12:00:00.000Z"),
        guestIdentityId: "guest-mia",
        id: `session-${suffix}`,
        lastActiveAt: at,
        participantId: `participant-${suffix}`,
        tokenHash: `${suffix}`.repeat(64),
        tripId: `trip-${suffix}`,
      },
    });
  }
  await database.client.participantTripProfile.create({
    data: {
      interests: ["food"],
      pace: "RELAXED",
      transportPreferences: ["train"],
      tripParticipantId: "participant-one",
    },
  });
}

beforeAll(async () => {
  container = await new PostgreSqlContainer("postgres:18-alpine")
    .withDatabase("ambla_identity_upgrade_test")
    .withPassword("ambla-test-only")
    .withUsername("ambla")
    .start();
  const url = container.getConnectionUri();
  await execFileAsync("pnpm", ["--filter", "@ambla/api", "db:migrate:deploy"], {
    cwd: workspaceRoot,
    env: { ...process.env, DATABASE_URL: url },
  });
  database = createDatabase({ url, readinessTimeoutMs: 10_000 });
}, 120_000);

beforeEach(async () => {
  await database.client.$executeRawUnsafe('TRUNCATE TABLE "participant_merge_provenance"');
  await database.client.identityUpgrade.deleteMany();
  await database.client.guestSession.deleteMany();
  await database.client.changeRecord.deleteMany();
  await database.client.tripParticipant.deleteMany();
  await database.client.trip.deleteMany();
  await database.client.guestIdentity.deleteMany();
  await database.client.user.deleteMany();
  await database.client.authUser.deleteMany();
  await seedNonCollidingIdentity();
});

async function seedUserCollision(
  input: {
    accessLevel?: "VIEW" | "PARTICIPATE" | "EDIT";
    id?: string;
    isOwner?: boolean;
    joinedAt?: Date;
    state?: "ACTIVE" | "LEFT" | "REMOVED";
    tripId?: string;
  } = {},
) {
  const tripId = input.tripId ?? "trip-one";
  return database.client.tripParticipant.create({
    data: {
      accessLevel: input.accessLevel ?? "EDIT",
      displayName: "Mia",
      id: input.id ?? `participant-user-${tripId}`,
      isOwner: input.isOwner ?? false,
      joinedAt: input.joinedAt ?? new Date("2026-08-23T12:00:00.000Z"),
      state: input.state ?? "ACTIVE",
      tripId,
      userId: "user-mia",
    },
  });
}

afterAll(async () => {
  await database?.disconnect();
  await container?.stop();
});

describe("PostgreSQL IdentityUpgrade", () => {
  it("reconciles an Owner collision, contributions and immutable provenance without a third participant", async () => {
    const userParticipant = await seedUserCollision({ accessLevel: "EDIT" });
    await database.client.participantTripProfile.create({
      data: {
        interests: ["art"],
        transportPreferences: ["walk"],
        tripParticipantId: userParticipant.id,
        walkingPreference: "HIGH",
      },
    });
    await database.client.tripItem.create({
      data: {
        assignedParticipantIds: [userParticipant.id, "participant-one"],
        createdAt: at,
        createdByParticipantId: userParticipant.id,
        flexibilityDate: "UNSPECIFIED",
        flexibilityDuration: "UNSPECIFIED",
        flexibilityEndTime: "UNSPECIFIED",
        flexibilityParticipants: "UNSPECIFIED",
        flexibilityPlace: "UNSPECIFIED",
        flexibilityStartTime: "UNSPECIFIED",
        id: "item-collision",
        position: 0,
        status: "IDEA",
        title: "Museum",
        tripId: "trip-one",
        type: "PLACE",
        updatedAt: at,
      },
    });
    await database.client.participantItemPriority.createMany({
      data: [
        {
          level: "INTERESTED",
          tripItemId: "item-collision",
          tripParticipantId: userParticipant.id,
        },
        { level: "MUST_SEE", tripItemId: "item-collision", tripParticipantId: "participant-one" },
      ],
    });
    await database.client.inboxEntry.create({
      data: {
        contentType: "TEXT",
        createdAt: at,
        createdByParticipantId: userParticipant.id,
        id: "inbox-collision",
        rawContent: "Keep this",
        status: "UNPROCESSED",
        tripId: "trip-one",
        updatedAt: at,
      },
    });
    await database.client.amblaProposal.create({
      data: {
        baseRevision: 2,
        changeSet: {},
        createdAt: at,
        createdByParticipantId: userParticipant.id,
        evidence: {},
        id: "proposal-collision",
        reasons: {},
        status: "DRAFT",
        tripId: "trip-one",
      },
    });
    await database.client.travelConstraint.create({
      data: {
        createdByParticipantId: userParticipant.id,
        id: "constraint-collision",
        scope: "PARTICIPANT",
        targetId: userParticipant.id,
        tripId: "trip-one",
        type: "diet",
        value: "vegetarian",
      },
    });

    const result = await createPrismaIdentityUpgradePort(database.client, {
      clock: { now: () => at },
    }).upgrade({
      guestIdentityId: "guest-mia",
      guestSessionId: "session-one",
      idempotencyKey: "owner-collision",
      userId: "user-mia",
    });

    expect(result.participants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ participantId: "participant-one", tripId: "trip-one" }),
      ]),
    );
    await expect(
      database.client.tripParticipant.count({ where: { tripId: "trip-one" } }),
    ).resolves.toBe(1);
    await expect(
      database.client.tripParticipant.findUnique({ where: { id: "participant-one" } }),
    ).resolves.toEqual(
      expect.objectContaining({
        accessLevel: "EDIT",
        guestIdentityId: null,
        isOwner: true,
        userId: "user-mia",
      }),
    );
    await expect(database.client.participantItemPriority.findMany()).resolves.toEqual([
      expect.objectContaining({ level: "MUST_SEE", tripParticipantId: "participant-one" }),
    ]);
    await expect(
      database.client.tripItem.findUnique({ where: { id: "item-collision" } }),
    ).resolves.toEqual(
      expect.objectContaining({
        assignedParticipantIds: ["participant-one"],
        createdByParticipantId: "participant-one",
      }),
    );
    await expect(
      database.client.inboxEntry.findUnique({ where: { id: "inbox-collision" } }),
    ).resolves.toEqual(expect.objectContaining({ createdByParticipantId: "participant-one" }));
    await expect(
      database.client.amblaProposal.findUnique({ where: { id: "proposal-collision" } }),
    ).resolves.toEqual(expect.objectContaining({ createdByParticipantId: "participant-one" }));
    await expect(
      database.client.travelConstraint.findUnique({ where: { id: "constraint-collision" } }),
    ).resolves.toEqual(
      expect.objectContaining({
        createdByParticipantId: "participant-one",
        targetId: "participant-one",
      }),
    );
    await expect(database.client.participantMergeProvenance.findFirst()).resolves.toEqual(
      expect.objectContaining({
        absorbedParticipantId: userParticipant.id,
        resolution: "OWNER_WINS",
        survivorParticipantId: "participant-one",
        tripId: "trip-one",
      }),
    );
    await expect(
      database.client.participantTripProfile.findUnique({
        where: { tripParticipantId: "participant-one" },
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        interests: ["food", "art"],
        pace: "RELAXED",
        transportPreferences: ["train", "walk"],
        walkingPreference: "HIGH",
      }),
    );
    const provenance = await database.client.participantMergeProvenance.findFirstOrThrow();
    await expect(
      database.client.participantMergeProvenance.update({
        data: { resolution: "TAMPERED" },
        where: { id: provenance.id },
      }),
    ).rejects.toThrow("participant merge provenance is immutable");
  });

  it("uses oldest joinedAt while restrictive state prevents silent reactivation", async () => {
    await database.client.tripParticipant.update({
      data: { accessLevel: "VIEW", isOwner: false },
      where: { id: "participant-one" },
    });
    await seedUserCollision({
      accessLevel: "EDIT",
      id: "participant-a",
      joinedAt: new Date("2026-08-24T13:00:00.000Z"),
      state: "REMOVED",
    });

    await createPrismaIdentityUpgradePort(database.client, { clock: { now: () => at } }).upgrade({
      guestIdentityId: "guest-mia",
      guestSessionId: "session-one",
      idempotencyKey: "oldest-collision",
      userId: "user-mia",
    });

    await expect(
      database.client.tripParticipant.findUnique({ where: { id: "participant-a" } }),
    ).resolves.toBeNull();
    await expect(
      database.client.tripParticipant.findUnique({ where: { id: "participant-one" } }),
    ).resolves.toEqual(
      expect.objectContaining({ accessLevel: "VIEW", state: "REMOVED", userId: "user-mia" }),
    );
    await expect(database.client.participantMergeProvenance.findFirst()).resolves.toEqual(
      expect.objectContaining({
        absorbedParticipantId: "participant-a",
        resolution: "OLDEST_WINS",
      }),
    );
  });

  it("rolls back both-Owner invariant violations without changing either participant", async () => {
    await seedUserCollision({ isOwner: true, state: "REMOVED" });
    const port = createPrismaIdentityUpgradePort(database.client, { clock: { now: () => at } });

    await expect(
      port.upgrade({
        guestIdentityId: "guest-mia",
        guestSessionId: "session-one",
        idempotencyKey: "both-owner",
        userId: "user-mia",
      }),
    ).rejects.toThrow("Both participants cannot own the same Trip");

    await expect(
      database.client.tripParticipant.count({ where: { tripId: "trip-one" } }),
    ).resolves.toBe(2);
    await expect(database.client.identityUpgrade.count()).resolves.toBe(0);
    await expect(database.client.participantMergeProvenance.count()).resolves.toBe(0);
    await expect(database.client.guestSession.count({ where: { revokedAt: null } })).resolves.toBe(
      2,
    );
  });

  it("does not silently overwrite conflicting singular profile facts", async () => {
    const collision = await seedUserCollision();
    await database.client.participantTripProfile.create({
      data: {
        interests: ["art"],
        pace: "PACKED",
        transportPreferences: [],
        tripParticipantId: collision.id,
      },
    });

    await expect(
      createPrismaIdentityUpgradePort(database.client, { clock: { now: () => at } }).upgrade({
        guestIdentityId: "guest-mia",
        guestSessionId: "session-one",
        idempotencyKey: "profile-conflict",
        userId: "user-mia",
      }),
    ).rejects.toThrow("profiles conflict on pace");

    await expect(database.client.participantTripProfile.count()).resolves.toBe(2);
    await expect(
      database.client.tripParticipant.count({ where: { tripId: "trip-one" } }),
    ).resolves.toBe(2);
    await expect(database.client.identityUpgrade.count()).resolves.toBe(0);
  });

  it("rolls back an already-reassociated collision when a later upgrade step fails", async () => {
    const collision = await seedUserCollision();
    await database.client.inboxEntry.create({
      data: {
        contentType: "TEXT",
        createdAt: at,
        createdByParticipantId: collision.id,
        id: "inbox-rollback",
        rawContent: "Still belongs to original participant",
        status: "UNPROCESSED",
        tripId: "trip-one",
        updatedAt: at,
      },
    });
    const port = createPrismaIdentityUpgradePort(database.client, {
      clock: { now: () => at },
      faultAfterParticipant(index) {
        if (index === 0) throw new Error("after collision reassociation");
      },
    });

    await expect(
      port.upgrade({
        guestIdentityId: "guest-mia",
        guestSessionId: "session-one",
        idempotencyKey: "collision-rollback",
        userId: "user-mia",
      }),
    ).rejects.toThrow("after collision reassociation");

    await expect(
      database.client.tripParticipant.count({ where: { tripId: "trip-one" } }),
    ).resolves.toBe(2);
    await expect(
      database.client.inboxEntry.findUnique({ where: { id: "inbox-rollback" } }),
    ).resolves.toEqual(expect.objectContaining({ createdByParticipantId: collision.id }));
    await expect(database.client.participantMergeProvenance.count()).resolves.toBe(0);
    await expect(database.client.identityUpgrade.count()).resolves.toBe(0);
  });

  it("converges concurrent reconciliations and replay without duplicating provenance or changes", async () => {
    await database.client.tripParticipant.update({
      data: { isOwner: false },
      where: { id: "participant-one" },
    });
    await seedUserCollision({ isOwner: true });
    const port = createPrismaIdentityUpgradePort(database.client, { clock: { now: () => at } });
    const input = {
      guestIdentityId: "guest-mia",
      guestSessionId: "session-one",
      idempotencyKey: "collision-replay",
      userId: "user-mia",
    };

    const concurrent = await Promise.all([port.upgrade(input), port.upgrade(input)]);
    expect(concurrent.map((result) => result.outcome).sort()).toEqual([
      "already-upgraded",
      "upgraded",
    ]);
    const first = concurrent.find((result) => result.outcome === "upgraded")!;
    const replay = await port.upgrade({ ...input, idempotencyKey: "collision-retry" });

    expect(replay).toEqual({ ...first, outcome: "already-upgraded" });
    await expect(database.client.participantMergeProvenance.count()).resolves.toBe(1);
    await expect(database.client.changeRecord.count()).resolves.toBe(2);
  });

  it("upgrades every non-colliding Trip in one identity-scoped commit", async () => {
    const port = createPrismaIdentityUpgradePort(database.client, { clock: { now: () => at } });

    const result = await port.upgrade({
      guestIdentityId: "guest-mia",
      guestSessionId: "session-one",
      idempotencyKey: "callback-one",
      userId: "user-mia",
    });

    expect(result).toEqual({
      guestIdentityId: "guest-mia",
      outcome: "upgraded",
      participants: [
        { participantId: "participant-one", revision: 3, tripId: "trip-one" },
        { participantId: "participant-two", revision: 6, tripId: "trip-two" },
      ],
      upgradedAt: at,
      userId: "user-mia",
    });
    await expect(
      database.client.tripParticipant.findMany({ orderBy: { id: "asc" } }),
    ).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          guestIdentityId: null,
          id: "participant-one",
          userId: "user-mia",
        }),
        expect.objectContaining({
          guestIdentityId: null,
          id: "participant-two",
          userId: "user-mia",
        }),
      ]),
    );
    await expect(database.client.guestSession.count({ where: { revokedAt: null } })).resolves.toBe(
      0,
    );
    await expect(database.client.user.findUnique({ where: { id: "user-mia" } })).resolves.toEqual(
      expect.objectContaining({
        onboardingCompletedIntents: ["direct-signup", "plan-trip", "invite-join"],
        onboardingCompletedAt: at,
        onboardingVersion: 3,
      }),
    );
    await expect(
      database.client.participantTripProfile.findUnique({
        where: { tripParticipantId: "participant-one" },
      }),
    ).resolves.toEqual(
      expect.objectContaining({ interests: ["food"], tripParticipantId: "participant-one" }),
    );
  });

  it("rolls back identity, participants, Trips, onboarding and sessions on a mid-operation failure", async () => {
    const port = createPrismaIdentityUpgradePort(database.client, {
      clock: { now: () => at },
      faultAfterParticipant(index) {
        if (index === 1) throw new Error("injected failure");
      },
    });

    await expect(
      port.upgrade({
        guestIdentityId: "guest-mia",
        guestSessionId: "session-one",
        idempotencyKey: "callback-failure",
        userId: "user-mia",
      }),
    ).rejects.toThrow("injected failure");

    await expect(
      database.client.guestIdentity.findUnique({ where: { id: "guest-mia" } }),
    ).resolves.toEqual(expect.objectContaining({ claimedAt: null, claimedByUserId: null }));
    await expect(
      database.client.tripParticipant.count({ where: { guestIdentityId: "guest-mia" } }),
    ).resolves.toBe(2);
    await expect(database.client.guestSession.count({ where: { revokedAt: null } })).resolves.toBe(
      2,
    );
    await expect(
      database.client.trip.findMany({
        orderBy: { id: "asc" },
        select: { id: true, revision: true },
      }),
    ).resolves.toEqual([
      { id: "trip-one", revision: 2 },
      { id: "trip-two", revision: 5 },
    ]);
    await expect(database.client.identityUpgrade.count()).resolves.toBe(0);
    await expect(database.client.changeRecord.count()).resolves.toBe(0);
    await expect(database.client.user.findUnique({ where: { id: "user-mia" } })).resolves.toEqual(
      expect.objectContaining({
        onboardingCompletedIntents: ["direct-signup"],
        onboardingVersion: 1,
      }),
    );
  });

  it("converges retries and concurrent callbacks on one stable committed result", async () => {
    const firstPort = createPrismaIdentityUpgradePort(database.client, {
      clock: { now: () => at },
    });
    const secondPort = createPrismaIdentityUpgradePort(database.client, {
      clock: { now: () => at },
    });
    const input = {
      guestIdentityId: "guest-mia",
      guestSessionId: "session-one",
      idempotencyKey: "callback-concurrent",
      userId: "user-mia",
    };

    const concurrent = await Promise.all([firstPort.upgrade(input), secondPort.upgrade(input)]);
    expect(concurrent.map((result) => result.outcome).sort()).toEqual([
      "already-upgraded",
      "upgraded",
    ]);
    expect(concurrent[0]?.participants).toEqual(concurrent[1]?.participants);
    expect(concurrent[0]?.upgradedAt).toEqual(concurrent[1]?.upgradedAt);

    const retry = await firstPort.upgrade({ ...input, idempotencyKey: "callback-retry" });
    expect(retry).toEqual({
      ...concurrent.find((result) => result.outcome === "upgraded"),
      outcome: "already-upgraded",
    });
    await expect(database.client.identityUpgrade.count()).resolves.toBe(1);
    await expect(database.client.changeRecord.count()).resolves.toBe(2);

    await expect(
      firstPort.upgrade({ ...input, guestSessionId: "session-from-another-browser" }),
    ).rejects.toThrow("does not prove this identity");
  });

  it("atomically upgrades, consumes the browser-bound intent and creates one resumed Trip", async () => {
    await database.client.resumableEntryIntent.create({
      data: {
        action: "CREATE_TRIP",
        browserBindingHash: "one".repeat(64),
        createdAt: at,
        destination: "/trips/new",
        draft: {
          defaultCurrency: "BRL",
          destination: "Recife",
          name: "Northeast escape",
          startDate: "2026-10-10",
        },
        expiresAt: new Date("2026-08-25T12:00:00.000Z"),
        guestIdentityId: "guest-mia",
        id: "intent-additional-trip",
        kind: "plan-trip",
        updatedAt: at,
      },
    });
    const port = createPrismaIdentityUpgradePort(database.client, { clock: { now: () => at } });
    const input = {
      entryIntentBindingHash: "one".repeat(64),
      guestIdentityId: "guest-mia",
      guestSessionId: "session-one",
      idempotencyKey: "registration-callback",
      userId: "user-mia",
    };

    const results = await Promise.all([port.upgrade(input), port.upgrade(input)]);
    const tripId = results[0]?.continuation?.tripId;

    expect(tripId).toBeDefined();
    if (!tripId) throw new Error("The resumed Trip id is required.");
    expect(results[1]?.continuation).toEqual(results[0]?.continuation);
    await expect(
      database.client.trip.count({
        where: { creationOrigin: "REGISTERED", name: "Northeast escape" },
      }),
    ).resolves.toBe(1);
    await expect(database.client.trip.findUnique({ where: { id: tripId } })).resolves.toEqual(
      expect.objectContaining({ defaultCurrency: "BRL", name: "Northeast escape" }),
    );
    await expect(
      database.client.tripParticipant.findUnique({
        where: { tripId_userId: { tripId, userId: "user-mia" } },
      }),
    ).resolves.toEqual(expect.objectContaining({ isOwner: true, userId: "user-mia" }));
    await expect(
      database.client.resumableEntryIntent.findUnique({ where: { id: "intent-additional-trip" } }),
    ).resolves.toEqual(expect.objectContaining({ consumedAt: at }));
  });

  it("rolls back the upgrade when the preserved draft cannot be resumed", async () => {
    await database.client.resumableEntryIntent.create({
      data: {
        action: "CREATE_TRIP",
        browserBindingHash: "one".repeat(64),
        createdAt: at,
        destination: "/trips/new",
        draft: { defaultCurrency: "BRL" },
        expiresAt: new Date("2026-08-25T12:00:00.000Z"),
        guestIdentityId: "guest-mia",
        id: "intent-invalid-draft",
        kind: "plan-trip",
        updatedAt: at,
      },
    });

    await expect(
      createPrismaIdentityUpgradePort(database.client, { clock: { now: () => at } }).upgrade({
        entryIntentBindingHash: "one".repeat(64),
        guestIdentityId: "guest-mia",
        guestSessionId: "session-one",
        idempotencyKey: "registration-failure",
        userId: "user-mia",
      }),
    ).rejects.toThrow("preserved Trip draft is invalid");

    await expect(database.client.identityUpgrade.count()).resolves.toBe(0);
    await expect(database.client.guestSession.count({ where: { revokedAt: null } })).resolves.toBe(
      2,
    );
    await expect(
      database.client.guestIdentity.findUnique({ where: { id: "guest-mia" } }),
    ).resolves.toEqual(expect.objectContaining({ claimedByUserId: null }));
    await expect(
      database.client.resumableEntryIntent.findUnique({ where: { id: "intent-invalid-draft" } }),
    ).resolves.toEqual(expect.objectContaining({ consumedAt: null }));
  });
});
