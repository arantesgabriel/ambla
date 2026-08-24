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

afterAll(async () => {
  await database?.disconnect();
  await container?.stop();
});

describe("PostgreSQL IdentityUpgrade", () => {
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
});
