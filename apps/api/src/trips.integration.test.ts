import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

import { createIdentityUpgrade, createTripCommands, hashSecret } from "@ambla/application";
import { createDatabase, createPrismaIdentityUpgradePort } from "@ambla/database";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { buildApi } from "./app.js";
import { createAuthRuntime, DevelopmentMailbox } from "./auth.js";
import { createPrismaTripWorkspace } from "./trip-repository.js";
import { createApiPrivacyCommands } from "./privacy-runtime.js";
import { createPrismaUserRepository } from "./user-repository.js";

const execFileAsync = promisify(execFile);
const workspaceRoot = path.resolve(import.meta.dirname, "../../..");

let container: StartedPostgreSqlContainer | undefined;
let databaseUrl: string;

function assertIsIsolatedDatabase(url: string): void {
  const databaseName = new URL(url).pathname.slice(1);
  if (!databaseName.toLowerCase().includes("test")) {
    throw new Error(
      "TEST_DATABASE_URL must identify an isolated database whose name includes 'test'.",
    );
  }
}

async function migrate(url: string): Promise<void> {
  await execFileAsync("pnpm", ["--filter", "@ambla/api", "db:migrate:deploy"], {
    cwd: workspaceRoot,
    env: { ...process.env, DATABASE_URL: url },
  });
}

beforeAll(async () => {
  if (process.env.TEST_DATABASE_URL) {
    databaseUrl = process.env.TEST_DATABASE_URL;
  } else {
    container = await new PostgreSqlContainer("postgres:18-alpine")
      .withDatabase("ambla_trip_test")
      .withPassword("ambla-test-only")
      .withUsername("ambla")
      .start();
    databaseUrl = container.getConnectionUri();
  }
  assertIsIsolatedDatabase(databaseUrl);
  await migrate(databaseUrl);
}, 120_000);

afterAll(async () => {
  await container?.stop();
});

const openApis: Array<ReturnType<typeof buildApi>> = [];
const databases: Array<ReturnType<typeof createDatabase>> = [];
const unsafeMethods = new Set(["DELETE", "PATCH", "POST", "PUT"]);

function addAllowedOriginToCookieMutation(api: ReturnType<typeof buildApi>): void {
  const inject = api.inject.bind(api);
  type InjectInput =
    | string
    | ({
        headers?: Record<string, string | string[] | undefined>;
        method?: string;
      } & Record<string, unknown>);
  api.inject = (async (input: InjectInput) => {
    if (typeof input === "string") {
      return inject(input);
    }
    const method = String(input.method ?? "GET").toUpperCase();
    const headers = { ...input.headers } as Record<string, string | string[] | undefined>;
    if (
      unsafeMethods.has(method) &&
      headers.cookie !== undefined &&
      headers.origin === undefined &&
      headers.referer === undefined
    ) {
      headers.origin = "http://127.0.0.1:3000";
    }
    const omitRevision = headers["x-test-omit-if-match"] === "true";
    delete headers["x-test-omit-if-match"];
    const url = typeof input.url === "string" ? input.url : "";
    const tripMatch = /^\/v1\/trips\/([^/?]+)/.exec(url);
    const revisionExempt = [
      /\/places\/search(?:\?|$)/,
      /\/ambla\/(?:ask|review|suggest|jobs)(?:\?|$)/,
      /\/proposals(?:\?|$)/,
      /\/proposals\/[^/]+\/(?:dismiss|adjust)(?:\?|$)/,
      /\/today\/(?:context|delay)(?:\?|$)/,
      /\/stops\/preview(?:\?|$)/,
      /\/claim(?:\?|$)/,
    ].some((pattern) => pattern.test(url));
    if (
      !omitRevision &&
      tripMatch?.[1] &&
      unsafeMethods.has(method) &&
      headers.cookie !== undefined &&
      headers["if-match"] === undefined &&
      !revisionExempt
    ) {
      const current = await inject({
        headers: { cookie: headers.cookie },
        method: "GET",
        url: `/v1/trips/${tripMatch[1]}`,
      });
      if (current.statusCode === 200) {
        headers["if-match"] = `"${current.json().revision}"`;
      } else {
        headers["if-match"] = '"0"';
      }
    }
    return inject({ ...input, headers } as never);
  }) as typeof api.inject;
}

afterEach(async () => {
  await Promise.all(openApis.splice(0).map(async (api) => api.close()));
  await Promise.all(databases.splice(0).map(async (database) => database.disconnect()));
});

async function buildTripApi(options: { nodeEnv?: "production" | "test" } = {}) {
  const database = createDatabase({ url: databaseUrl });
  databases.push(database);
  const mailbox = new DevelopmentMailbox();
  const auth = createAuthRuntime({
    apiPublicUrl:
      options.nodeEnv === "production" ? "https://api.ambla.test" : "http://127.0.0.1:3001",
    authSecret: "ambla-test-auth-secret-not-for-production",
    corsOrigins:
      options.nodeEnv === "production" ? ["https://ambla.test"] : ["http://127.0.0.1:3000"],
    database: database.client,
    mailbox,
    nodeEnv: options.nodeEnv ?? "test",
    users: createPrismaUserRepository(database.client),
    webAppUrl: options.nodeEnv === "production" ? "https://ambla.test" : "http://127.0.0.1:3000",
  });
  const api = buildApi({
    auth,
    corsOrigins:
      options.nodeEnv === "production" ? ["https://ambla.test"] : ["http://127.0.0.1:3000"],
    enableProgressiveIdentity: true,
    identityUpgrade: createIdentityUpgrade({
      port: createPrismaIdentityUpgradePort(database.client),
    }),
    logger: false,
    privacy: createApiPrivacyCommands(database.client),
    readiness: database,
    trips: createTripCommands({ workspace: createPrismaTripWorkspace(database.client) }),
  });
  if (options.nodeEnv !== "production") {
    addAllowedOriginToCookieMutation(api);
  }
  openApis.push(api);
  return { api, database, mailbox };
}

async function signIn(
  api: ReturnType<typeof buildApi>,
  mailbox: DevelopmentMailbox,
  email: string,
) {
  await api.inject({ method: "POST", payload: { email }, url: "/v1/auth/magic-link" });
  const magicUrl = mailbox.latestFor(email)?.url ?? "";
  const verify = await api.inject({
    method: "GET",
    url: new URL(magicUrl).pathname + new URL(magicUrl).search,
  });
  return String(verify.headers["set-cookie"] ?? "").split(";")[0] ?? "";
}

describe("private trip authorization", () => {
  it("revokes only the current Guest device without changing Trip truth", async () => {
    const { api, database } = await buildTripApi();
    const created = await api.inject({
      headers: { "idempotency-key": `guest-logout-${Date.now()}` },
      method: "POST",
      payload: { displayName: "Mia", name: "Lisbon together" },
      url: "/v1/guest/trips",
    });
    const cookie = String(created.headers["set-cookie"] ?? "").split(";")[0] ?? "";
    const currentToken = decodeURIComponent(cookie.split("=").slice(1).join("="));
    const current = await database.client.guestSession.findUniqueOrThrow({
      where: { tokenHash: hashSecret(currentToken) },
    });
    await database.client.guestSession.create({
      data: {
        createdAt: current.createdAt,
        expiresAt: current.expiresAt,
        guestIdentityId: current.guestIdentityId,
        id: `${current.id}-other`,
        lastActiveAt: current.lastActiveAt,
        participantId: current.participantId,
        tokenHash: hashSecret(`other-device-${current.id}`),
        tripId: current.tripId,
      },
    });
    const before = {
      changes: await database.client.changeRecord.count({ where: { tripId: current.tripId } }),
      guests: await database.client.guestIdentity.count({ where: { id: current.guestIdentityId } }),
      participants: await database.client.tripParticipant.count({ where: { tripId: current.tripId } }),
      revision: (await database.client.trip.findUniqueOrThrow({ where: { id: current.tripId } })).revision,
    };

    const signedOut = await api.inject({
      headers: { cookie },
      method: "POST",
      url: "/v1/identity/guest/sign-out",
    });
    const replay = await api.inject({
      headers: { cookie },
      method: "POST",
      url: "/v1/identity/guest/sign-out",
    });
    const experience = await api.inject({ headers: { cookie }, method: "GET", url: "/v1/experience" });

    expect(signedOut.statusCode, signedOut.body).toBe(204);
    expect(signedOut.headers["set-cookie"]).toContain("Max-Age=0");
    expect(replay.statusCode).toBe(204);
    expect(experience.json().registration).toBe("VISITOR");
    expect(await database.client.guestSession.findUniqueOrThrow({ where: { id: current.id } }))
      .toEqual(expect.objectContaining({ revokedAt: expect.any(Date) }));
    expect(
      await database.client.guestSession.findUniqueOrThrow({ where: { id: `${current.id}-other` } }),
    ).toEqual(expect.objectContaining({ revokedAt: null }));
    expect({
      changes: await database.client.changeRecord.count({ where: { tripId: current.tripId } }),
      guests: await database.client.guestIdentity.count({ where: { id: current.guestIdentityId } }),
      participants: await database.client.tripParticipant.count({ where: { tripId: current.tripId } }),
      revision: (await database.client.trip.findUniqueOrThrow({ where: { id: current.tripId } })).revision,
    }).toEqual(before);
  });

  it("persists Registered User onboarding progress through the same policy", async () => {
    const { api, database, mailbox } = await buildTripApi();
    const cookie = await signIn(api, mailbox, `onboarding-user-${Date.now()}@example.com`);

    const completed = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { intent: "plan-trip", version: 1 },
      url: "/v1/onboarding/complete",
    });
    const context = await api.inject({
      headers: { cookie },
      method: "GET",
      url: "/v1/experience?intent=plan-trip",
    });

    expect(completed.statusCode).toBe(200);
    expect(context.json().onboarding.required).toBe(false);
    expect(
      await database.client.user.count({
        where: { onboardingVersion: 1, onboardingCompletedIntents: { has: "plan-trip" } },
      }),
    ).toBe(1);
  });

  it("creates one recoverable Guest Trip graph under concurrent replay and restores it", async () => {
    const { api, database } = await buildTripApi();
    const baseline = {
      authUsers: await database.client.authUser.count(),
      guestIdentities: await database.client.guestIdentity.count(),
      guestSessions: await database.client.guestSession.count(),
      participants: await database.client.tripParticipant.count(),
      trips: await database.client.trip.count(),
      users: await database.client.user.count(),
    };
    const request = {
      headers: { "idempotency-key": "guest-trip-browser-intent-12345" },
      method: "POST" as const,
      payload: { destination: "Lisbon", displayName: "Mia", name: "Lisbon together" },
      url: "/v1/guest/trips",
    };

    const [first, replay] = await Promise.all([api.inject(request), api.inject(request)]);
    const cookie = String(first.headers["set-cookie"] ?? "").split(";")[0] ?? "";
    const tripId = first.json().id as string;
    const experience = await api.inject({
      headers: { cookie },
      method: "GET",
      url: "/v1/experience",
    });
    const reopened = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });
    const [completed, completedReplay] = await Promise.all([
      api.inject({
        headers: { cookie },
        method: "POST",
        payload: { intent: "plan-trip", version: 1 },
        url: "/v1/onboarding/complete",
      }),
      api.inject({
        headers: { cookie },
        method: "POST",
        payload: { intent: "plan-trip", version: 1 },
        url: "/v1/onboarding/complete",
      }),
    ]);
    const planContext = await api.inject({
      headers: { cookie },
      method: "GET",
      url: "/v1/experience?intent=plan-trip",
    });
    const inviteContext = await api.inject({
      headers: { cookie },
      method: "GET",
      url: "/v1/experience?intent=accept-invite",
    });
    const deniedSecondTrip = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { name: "Second guest trip" },
      url: "/v1/trips",
    });
    const guestToken = decodeURIComponent(cookie.split("=").slice(1).join("="));
    const guestSession = await database.client.guestSession.findUniqueOrThrow({
      where: { tokenHash: hashSecret(guestToken) },
    });
    const aiWorkspace = createPrismaTripWorkspace(database.client);
    const aiDecisions = await Promise.all([
      aiWorkspace.consumeGuestAi(guestSession.guestIdentityId, 2, new Date()),
      aiWorkspace.consumeGuestAi(guestSession.guestIdentityId, 2, new Date()),
      aiWorkspace.consumeGuestAi(guestSession.guestIdentityId, 2, new Date()),
    ]);
    const exhaustedContext = await api.inject({
      headers: { cookie },
      method: "GET",
      url: "/v1/experience?intent=plan-trip",
    });

    expect(first.statusCode).toBe(201);
    expect(replay.statusCode).toBe(201);
    expect(replay.json().id).toBe(tripId);
    expect(cookie).toContain("ambla.guest_session=");
    expect(experience.json().registration).toBe("GUEST");
    expect(experience.json().destination).toBe(`/trips/${tripId}/itinerary`);
    expect(reopened.statusCode).toBe(200);
    expect(completed.statusCode).toBe(200);
    expect(completedReplay.json()).toEqual(completed.json());
    expect(planContext.json().onboarding.required).toBe(false);
    expect(inviteContext.json().onboarding.requiredSteps).toEqual(["shared-trip-basics"]);
    expect(planContext.json().capabilities).toContainEqual({
      id: "CREATE_TRIP",
      reason: "REGISTER_TO_CREATE_ANOTHER_TRIP",
      state: "REGISTRATION_REQUIRED",
    });
    expect(planContext.json().capabilities).toContainEqual({
      id: "MANUAL_PLANNING",
      state: "AVAILABLE",
    });
    expect(deniedSecondTrip.statusCode).toBe(409);
    expect(aiDecisions.filter(Boolean)).toHaveLength(2);
    expect(exhaustedContext.json().capabilities).toContainEqual({
      id: "USE_AMBLA",
      reason: "REGISTER_FOR_MORE_AMBLA",
      state: "REGISTRATION_REQUIRED",
    });
    expect(JSON.stringify(exhaustedContext.json())).not.toMatch(/credits|remaining/i);
    expect(await database.client.guestIdentity.count()).toBe(baseline.guestIdentities + 1);
    expect(await database.client.guestSession.count()).toBe(baseline.guestSessions + 1);
    expect(await database.client.tripParticipant.count()).toBe(baseline.participants + 1);
    expect(await database.client.trip.count()).toBe(baseline.trips + 1);
    expect(await database.client.user.count()).toBe(baseline.users);
    expect(await database.client.authUser.count()).toBe(baseline.authUsers);
  });

  it("reuses Guest identity across invited Trips and enforces Guest-owner capacity atomically", async () => {
    const { api, database, mailbox } = await buildTripApi();
    const baselineGuestIdentities = await database.client.guestIdentity.count();
    const ownerCreated = await api.inject({
      headers: { "idempotency-key": "guest-owner-trip-for-invites" },
      method: "POST",
      payload: { displayName: "Mia", name: "Mia's trip" },
      url: "/v1/guest/trips",
    });
    const guestCookie = String(ownerCreated.headers["set-cookie"] ?? "").split(";")[0] ?? "";
    const guestTripId = ownerCreated.json().id as string;
    const firstLink = await api.inject({
      headers: { cookie: guestCookie },
      method: "POST",
      url: `/v1/trips/${guestTripId}/share-links`,
    });
    const code = firstLink.json().code as string;

    const accepted = await Promise.all([
      api.inject({ method: "POST", payload: { code, displayName: "Alex" }, url: "/v1/join" }),
      api.inject({ method: "POST", payload: { code, displayName: "Sam" }, url: "/v1/join" }),
    ]);

    expect(accepted.map((response) => response.statusCode).sort()).toEqual([201, 409]);
    expect(accepted.find((response) => response.statusCode === 409)?.json().type).toBe(
      "https://ambla.app/problems/invitation-capacity",
    );
    expect(
      await database.client.tripInvitationAcceptance.count({ where: { tripId: guestTripId } }),
    ).toBe(1);
    expect(await database.client.guestIdentity.count()).toBe(baselineGuestIdentities + 2);

    const registeredOwnerCookie = await signIn(
      api,
      mailbox,
      `invite-owner-${Date.now()}@example.com`,
    );
    const registeredTrip = await api.inject({
      headers: { cookie: registeredOwnerCookie },
      method: "POST",
      payload: { name: "Friends in Rome" },
      url: "/v1/trips",
    });
    const registeredTripId = registeredTrip.json().id as string;
    const registeredLink = await api.inject({
      headers: { cookie: registeredOwnerCookie },
      method: "POST",
      url: `/v1/trips/${registeredTripId}/share-links`,
    });
    const joinedAsExistingGuest = await api.inject({
      headers: { cookie: guestCookie },
      method: "POST",
      payload: { code: registeredLink.json().code, displayName: "Mia" },
      url: "/v1/join",
    });
    const guestTrips = await api.inject({
      headers: { cookie: guestCookie },
      method: "GET",
      url: "/v1/trips",
    });

    expect(joinedAsExistingGuest.statusCode).toBe(201);
    expect(joinedAsExistingGuest.json()).toMatchObject({
      identity: "GUEST",
      outcome: "created",
      sessionEstablished: false,
    });
    expect(guestTrips.json().trips.map((trip: { id: string }) => trip.id)).toEqual(
      expect.arrayContaining([guestTripId, registeredTripId]),
    );
    expect(await database.client.guestIdentity.count()).toBe(baselineGuestIdentities + 2);

    const registeredGuestCookie = await signIn(api, mailbox, `invitee-${Date.now()}@example.com`);
    const registeredAcceptance = await api.inject({
      headers: { cookie: registeredGuestCookie },
      method: "POST",
      payload: { code: registeredLink.json().code, displayName: "Mia" },
      url: "/v1/join",
    });
    const travelers = await api.inject({
      headers: { cookie: registeredOwnerCookie },
      method: "GET",
      url: `/v1/trips/${registeredTripId}/travelers`,
    });
    expect(registeredAcceptance.statusCode).toBe(201);
    expect(registeredAcceptance.json()).toMatchObject({ identity: "REGISTERED" });
    expect(await database.client.guestIdentity.count()).toBe(baselineGuestIdentities + 2);
    expect(
      travelers
        .json()
        .participants.filter(
          (participant: { displayName: string }) => participant.displayName === "Mia",
        )
        .map((participant: { displayLabel: string }) => participant.displayLabel),
    ).toEqual(["Mia (1)", "Mia (2)"]);
  });

  it("creates a private trip atomically and forbids outsiders after refresh", async () => {
    const { api, mailbox } = await buildTripApi();
    const ownerCookie = await signIn(api, mailbox, "ana@example.com");
    const outsiderCookie = await signIn(api, mailbox, "leo@example.com");

    const created = await api.inject({
      headers: { cookie: ownerCookie },
      method: "POST",
      payload: { destination: "Lisbon", name: "Lisbon together" },
      url: "/v1/trips",
    });
    expect(created.statusCode).toBe(201);
    const tripId = created.json().id as string;

    const listed = await api.inject({
      headers: { cookie: ownerCookie },
      method: "GET",
      url: "/v1/trips",
    });
    const reopened = await api.inject({
      headers: { cookie: ownerCookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });
    const outsider = await api.inject({
      headers: { cookie: outsiderCookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });
    const leave = await api.inject({
      headers: { cookie: ownerCookie },
      method: "POST",
      url: `/v1/trips/${tripId}/leave`,
    });

    expect(listed.json().trips[0].id).toBe(tripId);
    expect(reopened.statusCode).toBe(200);
    expect(reopened.json().phase).toBe("PLANNING");
    expect(outsider.statusCode).toBe(403);
    expect(leave.statusCode).toBe(409);
  });

  it("persists Free Time, skip history, delete, destinations and timeline projection", async () => {
    const { api, mailbox } = await buildTripApi();
    const cookie = await signIn(api, mailbox, "planner@example.com");
    const created = await api.inject({
      headers: { cookie, origin: "http://127.0.0.1:3000" },
      method: "POST",
      payload: { name: "Portugal" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const destination = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { name: "Lisbon" },
      url: `/v1/trips/${tripId}/destinations`,
    });
    const again = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { name: "Lisbon" },
      url: `/v1/trips/${tripId}/destinations`,
    });
    const day = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { title: "Arrival" },
      url: `/v1/trips/${tripId}/days`,
    });
    const dayId = day.json().day.id as string;
    await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { dayId, title: "Pastéis", type: "RESTAURANT" },
      url: `/v1/trips/${tripId}/items`,
    });
    const free = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { dayId, durationMinutes: 90, title: "Free afternoon", type: "FREE_TIME" },
      url: `/v1/trips/${tripId}/items`,
    });
    const skipped = await api.inject({
      headers: { cookie, "if-match": String(free.json().revision) },
      method: "POST",
      url: `/v1/trips/${tripId}/items/${free.json().item.id}/skip`,
    });
    const other = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { dayId, title: "Tram", type: "ACTIVITY" },
      url: `/v1/trips/${tripId}/items`,
    });
    await api.inject({
      headers: { cookie, "if-match": String(other.json().revision) },
      method: "DELETE",
      url: `/v1/trips/${tripId}/items/${other.json().item.id}`,
    });
    const detail = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });

    expect(destination.statusCode).toBe(201);
    expect(again.json().destination.id).not.toBe(destination.json().destination.id);
    expect(skipped.json().item.status).toBe("SKIPPED");
    expect(detail.json().items.some((item: { title: string }) => item.title === "Tram")).toBe(
      false,
    );
    expect(
      detail.json().timeline.rows.some((row: { title?: string }) => row.title === "Free afternoon"),
    ).toBe(true);
    expect(detail.json().destinations).toHaveLength(2);
  });
});

describe("collaborative trip authorization", () => {
  it("marks a GuestSession cookie Secure in production", async () => {
    const { api, mailbox } = await buildTripApi({ nodeEnv: "production" });
    const ownerCookie = await signIn(api, mailbox, "secure-cookie-owner@example.com");
    const created = await api.inject({
      headers: { cookie: ownerCookie, origin: "https://ambla.test" },
      method: "POST",
      payload: { name: "Secure guest trip" },
      url: "/v1/trips",
    });
    const share = await api.inject({
      headers: {
        cookie: ownerCookie,
        "if-match": String(created.json().revision),
        origin: "https://ambla.test",
      },
      method: "POST",
      url: `/v1/trips/${created.json().id}/share-links`,
    });
    const joined = await api.inject({
      headers: { origin: "https://ambla.test" },
      method: "POST",
      payload: { code: share.json().code, displayName: "Secure guest" },
      url: "/v1/join",
    });

    expect(joined.statusCode).toBe(201);
    expect(joined.headers["set-cookie"]).toContain("Secure");
    expect(joined.headers["set-cookie"]).toContain("HttpOnly");
    expect(joined.headers["set-cookie"]).toContain("SameSite=Lax");
  });

  it("lets a guest join by code, keeps identity on claim, and isolates outsiders", async () => {
    const { api, mailbox } = await buildTripApi();
    const ownerCookie = await signIn(api, mailbox, "owner@example.com");
    const claimCookie = await signIn(api, mailbox, "guest-later@example.com");
    const outsiderCookie = await signIn(api, mailbox, "outsider@example.com");
    const created = await api.inject({
      headers: { cookie: ownerCookie },
      method: "POST",
      payload: { name: "Lisbon together" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const share = await api.inject({
      headers: { cookie: ownerCookie },
      method: "POST",
      url: `/v1/trips/${tripId}/share-links`,
    });
    expect(share.statusCode).toBe(201);
    const joined = await api.inject({
      method: "POST",
      payload: { code: share.json().code, displayName: "Mia" },
      url: "/v1/join",
    });
    expect(joined.statusCode).toBe(201);
    const guestCookie = String(joined.headers["set-cookie"] ?? "").split(";")[0] ?? "";
    const item = await api.inject({
      headers: { cookie: ownerCookie },
      method: "POST",
      payload: { title: "Pastéis", type: "RESTAURANT" },
      url: `/v1/trips/${tripId}/items`,
    });
    const priority = await api.inject({
      headers: { cookie: guestCookie },
      method: "POST",
      payload: { level: "MUST_SEE" },
      url: `/v1/trips/${tripId}/items/${item.json().item.id}/priority`,
    });
    const forbiddenEdit = await api.inject({
      headers: { cookie: guestCookie },
      method: "POST",
      payload: { title: "Secret", type: "PLACE" },
      url: `/v1/trips/${tripId}/items`,
    });
    const outsiderShare = await api.inject({
      headers: { cookie: outsiderCookie },
      method: "GET",
      url: `/v1/trips/${tripId}/share-links`,
    });
    const unrelated = await api.inject({
      headers: { cookie: ownerCookie },
      method: "POST",
      payload: { name: "Unrelated Trip" },
      url: "/v1/trips",
    });
    const mismatchedClaim = await api.inject({
      headers: { cookie: `${claimCookie}; ${guestCookie}` },
      method: "POST",
      url: `/v1/trips/${String(unrelated.json().id)}/claim`,
    });
    const claimed = await api.inject({
      headers: { cookie: `${claimCookie}; ${guestCookie}` },
      method: "POST",
      url: `/v1/trips/${tripId}/claim`,
    });
    const asClaimed = await api.inject({
      headers: { cookie: claimCookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });

    expect(priority.statusCode).toBe(200);
    expect(forbiddenEdit.statusCode).toBe(403);
    expect(outsiderShare.statusCode).toBe(403);
    expect(mismatchedClaim.statusCode).toBe(403);
    expect(claimed.json()).toMatchObject({
      affectedTripIds: [tripId],
      status: "claimed",
      upgradeOutcome: "upgraded",
    });
    expect(claimed.headers["set-cookie"]).toContain("Max-Age=0");
    expect(asClaimed.statusCode).toBe(200);
    expect(asClaimed.json().currentParticipantId).toBe(joined.json().participantId);
  });

  it("returns a safe conflict and preserves both participants for an invalid both-Owner upgrade", async () => {
    const { api, database, mailbox } = await buildTripApi();
    const ownerCookie = await signIn(api, mailbox, "collision-owner@example.com");
    const claimantCookie = await signIn(api, mailbox, "collision-claimant@example.com");
    const created = await api.inject({
      headers: { cookie: ownerCookie },
      method: "POST",
      payload: { name: "Collision Trip" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const share = await api.inject({
      headers: { cookie: ownerCookie },
      method: "POST",
      url: `/v1/trips/${tripId}/share-links`,
    });
    const registeredJoin = await api.inject({
      headers: { cookie: claimantCookie },
      method: "POST",
      payload: { code: share.json().code, displayName: "Mia" },
      url: "/v1/join",
    });
    const guestJoin = await api.inject({
      method: "POST",
      payload: { code: share.json().code, displayName: "Guest Mia" },
      url: "/v1/join",
    });
    const guestCookie = String(guestJoin.headers["set-cookie"] ?? "").split(";")[0] ?? "";
    const guestParticipant = await database.client.tripParticipant.findUniqueOrThrow({
      where: { id: guestJoin.json().participantId as string },
    });
    await database.client.tripParticipant.updateMany({
      data: { isOwner: false },
      where: { tripId },
    });
    await database.client.tripParticipant.update({
      data: { isOwner: true, state: "REMOVED", removedAt: new Date() },
      where: { id: registeredJoin.json().participantId as string },
    });
    await database.client.tripParticipant.update({
      data: { isOwner: true },
      where: { id: guestJoin.json().participantId as string },
    });

    const response = await api.inject({
      headers: { cookie: `${claimantCookie}; ${guestCookie}` },
      method: "POST",
      url: `/v1/trips/${tripId}/claim`,
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({
      status: 409,
      title: "Conflict",
      type: "https://ambla.app/problems/conflict",
    });
    expect(response.json()).not.toHaveProperty("guestIdentityId");
    await expect(database.client.tripParticipant.count({ where: { tripId } })).resolves.toBe(3);
    await expect(
      database.client.identityUpgrade.count({
        where: { guestIdentityId: guestParticipant.guestIdentityId ?? "missing" },
      }),
    ).resolves.toBe(0);
  });

  it("stores a multi-segment booking and returns 409 on a stale write", async () => {
    const { api, mailbox } = await buildTripApi();
    const cookie = await signIn(api, mailbox, "booker@example.com");
    const created = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { name: "Rome" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const booking = await api.inject({
      headers: { "idempotency-key": "booking-1", cookie },
      method: "POST",
      payload: {
        components: [
          { startLocalDate: "2026-09-01", startLocalTime: "08:10", timezone: "Europe/Lisbon" },
          { startLocalDate: "2026-09-08", startLocalTime: "19:40", timezone: "Europe/Rome" },
        ],
        confirmationCode: "ABC123",
        status: "CONFIRMED",
        type: "FLIGHT",
      },
      url: `/v1/trips/${tripId}/bookings`,
    });
    const retry = await api.inject({
      headers: { "idempotency-key": "booking-1", cookie },
      method: "POST",
      payload: {
        components: [{ timezone: "Europe/Lisbon" }],
        status: "CONFIRMED",
        type: "FLIGHT",
      },
      url: `/v1/trips/${tripId}/bookings`,
    });
    const stale = await api.inject({
      headers: { cookie, "if-match": "1" },
      method: "POST",
      payload: { title: "Day 1" },
      url: `/v1/trips/${tripId}/days`,
    });
    const listed = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}/bookings`,
    });

    expect(booking.statusCode).toBe(201);
    expect(retry.json().bookingId).toBe(booking.json().bookingId);
    expect(stale.statusCode).toBe(409);
    expect(listed.json().bookings[0].components).toHaveLength(2);
    expect(listed.json().bookings[0].components).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          startLocalDate: "2026-09-01",
          startLocalTime: "08:10",
          timezone: "Europe/Lisbon",
        }),
        expect.objectContaining({
          startLocalDate: "2026-09-08",
          startLocalTime: "19:40",
          timezone: "Europe/Rome",
        }),
      ]),
    );
  });

  it("allows exactly one of two clients writing the same revision without overwrite", async () => {
    const { api, mailbox } = await buildTripApi();
    const cookie = await signIn(api, mailbox, "concurrent-writers@example.com");
    const created = await api.inject({
      headers: { cookie, origin: "http://127.0.0.1:3000" },
      method: "POST",
      payload: { name: "Concurrent trip" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const revision = created.json().revision as number;

    const writes = await Promise.all([
      api.inject({
        headers: {
          cookie,
          "if-match": `"${revision}"`,
          origin: "http://127.0.0.1:3000",
        },
        method: "POST",
        payload: { title: "Client A" },
        url: `/v1/trips/${tripId}/days`,
      }),
      api.inject({
        headers: {
          cookie,
          "if-match": `"${revision}"`,
          origin: "http://127.0.0.1:3000",
        },
        method: "POST",
        payload: { title: "Client B" },
        url: `/v1/trips/${tripId}/days`,
      }),
    ]);
    const reloaded = await api.inject({
      headers: { cookie, origin: "http://127.0.0.1:3000" },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });

    expect(writes.map((response) => response.statusCode).sort()).toEqual([201, 409]);
    expect(reloaded.json().days).toHaveLength(1);
    expect(["Client A", "Client B"]).toContain(reloaded.json().days[0].title);
    expect(reloaded.json().revision).toBe(revision + 1);
  });

  it("rejects malformed If-Match and requires it before overwriting an item", async () => {
    const { api, mailbox } = await buildTripApi();
    const cookie = await signIn(api, mailbox, "revision-precondition@example.com");
    const created = await api.inject({
      headers: { cookie, origin: "http://127.0.0.1:3000" },
      method: "POST",
      payload: { name: "Revision preconditions" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const malformed = await api.inject({
      headers: {
        cookie,
        "if-match": "1-and-more",
        origin: "http://127.0.0.1:3000",
      },
      method: "POST",
      payload: { title: "Must not exist" },
      url: `/v1/trips/${tripId}/days`,
    });
    const item = await api.inject({
      headers: { cookie, origin: "http://127.0.0.1:3000" },
      method: "POST",
      payload: { title: "Original", type: "ACTIVITY" },
      url: `/v1/trips/${tripId}/items`,
    });
    const missing = await api.inject({
      headers: {
        cookie,
        origin: "http://127.0.0.1:3000",
        "x-test-omit-if-match": "true",
      },
      method: "PATCH",
      payload: { title: "Silent overwrite" },
      url: `/v1/trips/${tripId}/items/${item.json().item.id}`,
    });
    const reloaded = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });

    expect(malformed.statusCode).toBe(400);
    expect(missing.statusCode).toBe(428);
    expect(missing.json().type).toBe("https://ambla.app/problems/precondition-required");
    expect(reloaded.json().items[0].title).toBe("Original");
  });

  it("requires If-Match across significant Trip mutation families", async () => {
    const { api, mailbox } = await buildTripApi();
    const cookie = await signIn(api, mailbox, "required-revision-matrix@example.com");
    const created = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { name: "Revision matrix" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const headers = { cookie, "x-test-omit-if-match": "true" };
    const responses = await Promise.all([
      api.inject({ headers, method: "POST", url: `/v1/trips/${tripId}/archive` }),
      api.inject({
        headers,
        method: "POST",
        payload: { title: "Day" },
        url: `/v1/trips/${tripId}/days`,
      }),
      api.inject({ headers, method: "POST", url: `/v1/trips/${tripId}/share-links` }),
      api.inject({
        headers,
        method: "POST",
        payload: { components: [{}], type: "OTHER" },
        url: `/v1/trips/${tripId}/bookings`,
      }),
      api.inject({
        headers,
        method: "PATCH",
        payload: { interests: ["food"] },
        url: `/v1/trips/${tripId}/profile`,
      }),
      api.inject({
        headers,
        method: "POST",
        payload: { scope: "TRIP", type: "pace", value: "slow" },
        url: `/v1/trips/${tripId}/constraints`,
      }),
      api.inject({
        headers,
        method: "POST",
        payload: { text: "Hotel note" },
        url: `/v1/trips/${tripId}/inbox`,
      }),
    ]);

    expect(responses.map((response) => response.statusCode)).toEqual(Array(7).fill(428));
  });

  it("searches places with degradation and persists a selected place onto a trip item", async () => {
    const { api, mailbox } = await buildTripApi();
    const cookie = await signIn(api, mailbox, "mapper@example.com");
    const created = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { name: "Rome" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const search = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { query: "Colosseum" },
      url: `/v1/trips/${tripId}/places/search`,
    });
    const item = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: {
        placeCandidate: {
          confidence: "TRUSTED_SOURCE",
          externalId: "ChIJcolosseum",
          latitude: 41.8902,
          longitude: 12.4922,
          name: "Colosseum",
          provider: "GOOGLE",
        },
        title: "Visit Colosseum",
        type: "PLACE",
      },
      url: `/v1/trips/${tripId}/items`,
    });
    const loaded = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });

    expect(search.statusCode).toBe(200);
    expect(search.json().degraded).toBe(true);
    expect(item.statusCode).toBe(201);
    expect(item.json().item.placeId).toBeDefined();
    expect(loaded.json().places[0].name).toBe("Colosseum");
  });
});

describe("ideas inbox and overview", () => {
  it("captures a URL candidate, preserves source, and accepts idempotently as an idea", async () => {
    const { api, mailbox } = await buildTripApi();
    const cookie = await signIn(api, mailbox, "inbox@example.com");
    const created = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { name: "Lisbon together" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const idea = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { title: "Miradouro" },
      url: `/v1/trips/${tripId}/ideas`,
    });
    const captured = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { url: "https://example.com/hotel" },
      url: `/v1/trips/${tripId}/inbox/paste-link`,
    });
    const privateUrl = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { url: "http://127.0.0.1/admin" },
      url: `/v1/trips/${tripId}/inbox/paste-link`,
    });
    const accepted = await api.inject({
      headers: { cookie, "idempotency-key": "accept-inbox-1" },
      method: "POST",
      payload: { target: "IDEA" },
      url: `/v1/trips/${tripId}/inbox/${captured.json().id}/accept`,
    });
    const replay = await api.inject({
      headers: { cookie, "idempotency-key": "accept-inbox-1" },
      method: "POST",
      payload: { target: "IDEA" },
      url: `/v1/trips/${tripId}/inbox/${captured.json().id}/accept`,
    });
    const overview = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}/overview`,
    });

    expect(idea.statusCode).toBe(201);
    expect(idea.json().item.status).toBe("IDEA");
    expect(captured.statusCode).toBe(201);
    expect(captured.json().sourceUrl).toBe("https://example.com/hotel");
    expect(privateUrl.statusCode).toBe(400);
    expect(accepted.statusCode).toBe(200);
    expect(accepted.json().item.status).toBe("IDEA");
    expect(replay.json().item.id).toBe(accepted.json().item.id);
    expect(overview.json().signals.some((signal: { kind: string }) => signal.kind === "idea")).toBe(
      true,
    );
    expect(JSON.stringify(overview.json())).not.toMatch(/incomplete/i);
  });
});

describe("today projection", () => {
  function aroundToday() {
    const today = new Date().toISOString().slice(0, 10);
    const start = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
    const end = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    return { end, start, today };
  }

  it("returns Now/Next for an active day without completing items from time", async () => {
    const { api, mailbox } = await buildTripApi();
    const cookie = await signIn(api, mailbox, "today@example.com");
    const outsider = await signIn(api, mailbox, "outsider-today@example.com");
    const dates = aroundToday();
    const created = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: {
        destination: "Rome",
        endDate: dates.end,
        name: "Rome",
        startDate: dates.start,
      },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const day = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { date: dates.today, title: "Centro" },
      url: `/v1/trips/${tripId}/days`,
    });
    await api.inject({
      headers: { cookie },
      method: "POST",
      payload: {
        dayId: day.json().day.id,
        endTime: "14:00",
        startTime: "08:00",
        title: "Colosseum",
        type: "PLACE",
        placeCandidate: {
          confidence: "TRUSTED_SOURCE",
          externalId: "ChIJcolosseum-today",
          latitude: 41.8902,
          longitude: 12.4922,
          name: "Colosseum",
          provider: "GOOGLE",
        },
      },
      url: `/v1/trips/${tripId}/items`,
    });
    await api.inject({
      headers: { cookie },
      method: "POST",
      payload: {
        dayId: day.json().day.id,
        startTime: "19:30",
        title: "Roscioli",
        type: "RESTAURANT",
      },
      url: `/v1/trips/${tripId}/items`,
    });
    const today = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}/today`,
    });
    const forbidden = await api.inject({
      headers: { cookie: outsider },
      method: "GET",
      url: `/v1/trips/${tripId}/today`,
    });
    const body = today.json() as {
      now: { status?: string; title: string };
      next?: { title: string };
      phase: string;
      restOfDay: Array<{ status: string; title: string }>;
      providersAvailable: { ambla: boolean; location: boolean; maps: boolean };
    };
    const titles = [
      body.now.title,
      body.next?.title,
      ...body.restOfDay.map((entry) => entry.title),
    ];
    expect(today.statusCode).toBe(200);
    expect(forbidden.statusCode).toBe(403);
    expect(body.phase).toBe("ACTIVE");
    expect(titles).toContain("Colosseum");
    expect(titles).toContain("Roscioli");
    expect(body.now.status === undefined || body.now.status === "PLANNED").toBe(true);
    expect(body.restOfDay.every((entry) => entry.status !== "COMPLETED")).toBe(true);
    expect(body.providersAvailable.location).toBe(false);
  });

  it("turns a manual delay into a proposal without persisting coordinates", async () => {
    const { api, mailbox } = await buildTripApi();
    const cookie = await signIn(api, mailbox, "delay@example.com");
    const dates = aroundToday();
    const created = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: {
        destination: "Rome",
        endDate: dates.end,
        name: "Rome",
        startDate: dates.start,
      },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const day = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { date: dates.today, title: "Centro" },
      url: `/v1/trips/${tripId}/days`,
    });
    await api.inject({
      headers: { cookie },
      method: "POST",
      payload: {
        dayId: day.json().day.id,
        endTime: "14:00",
        startTime: "08:00",
        title: "Colosseum",
        type: "PLACE",
      },
      url: `/v1/trips/${tripId}/items`,
    });
    await api.inject({
      headers: { cookie },
      method: "POST",
      payload: {
        dayId: day.json().day.id,
        startTime: "19:30",
        title: "Roscioli",
        type: "RESTAURANT",
      },
      url: `/v1/trips/${tripId}/items`,
    });
    const uniqueLat = 41.654321;
    const context = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { accuracyMeters: 18, latitude: uniqueLat, longitude: 12.654321 },
      url: `/v1/trips/${tripId}/today/context`,
    });
    const delayed = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { delayMinutes: 40 },
      url: `/v1/trips/${tripId}/today/delay`,
    });
    const loaded = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });
    expect(context.statusCode).toBe(200);
    expect(context.json().persisted).toBe(false);
    expect(delayed.statusCode).toBe(201);
    expect(delayed.json().proposal.status).toBe("PRESENTED");
    expect(loaded.json().revision).toBeGreaterThan(0);
    expect(JSON.stringify(loaded.json())).not.toContain(String(uniqueLat));
    expect(
      loaded.json().items.find((item: { title: string }) => item.title === "Roscioli").startTime,
    ).toBe("19:30");
  });
});

describe("road journey", () => {
  it("creates a readable RoutePlan that versions on replan and stays usable without Routes", async () => {
    const { api, mailbox } = await buildTripApi();
    const cookie = await signIn(api, mailbox, "journey@example.com");
    const outsider = await signIn(api, mailbox, "outsider-journey@example.com");
    const created = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { destination: "São Paulo", name: "Road south", startDate: "2026-08-20" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const day = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { date: "2026-08-20", title: "Drive" },
      url: `/v1/trips/${tripId}/days`,
    });
    const origin = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { dayId: day.json().day.id, startTime: "06:00", title: "Uberlândia", type: "PLACE" },
      url: `/v1/trips/${tripId}/items`,
    });
    const pickup = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: {
        dayId: day.json().day.id,
        durationMinutes: 90,
        flexibility: { place: "FIXED", startTime: "FIXED" },
        startTime: "13:00",
        title: "Pick up Ana",
        type: "CUSTOM",
      },
      url: `/v1/trips/${tripId}/items`,
    });
    const destination = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { dayId: day.json().day.id, title: "São Paulo", type: "PLACE" },
      url: `/v1/trips/${tripId}/items`,
    });
    const journey = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: {
        activate: true,
        destinationItemId: destination.json().item.id,
        originItemId: origin.json().item.id,
        plannedDeparture: "06:00",
        profile: { stopPreference: "FEW" },
        stops: [{ itemId: pickup.json().item.id, purposes: ["PICKUP"] }],
      },
      url: `/v1/trips/${tripId}/journey`,
    });
    const forbidden = await api.inject({
      headers: { cookie: outsider },
      method: "GET",
      url: `/v1/trips/${tripId}/journey`,
    });
    const replanned = await api.inject({
      headers: { cookie },
      method: "POST",
      url: `/v1/trips/${tripId}/journey/${journey.json().travelLegId}/replan`,
    });
    expect(journey.statusCode).toBe(201);
    expect(forbidden.statusCode).toBe(403);
    expect(journey.json().state).toBe("ACTIVE");
    expect(journey.json().profile.stopPreference).toBe("FEW");
    expect(journey.json().anchor.title).toBe("Pick up Ana");
    expect(journey.json().drivingTimeLabel).not.toBe(journey.json().journeyTimeLabel);
    expect(replanned.statusCode).toBe(200);
    expect(replanned.json().planVersion).toBe(1);
    expect(replanned.json().degraded).toBe(true);
    expect(replanned.json().anchor.title).toBe("Pick up Ana");
  });
});

describe("LGPD operational paths", () => {
  it("exports, corrects, and records a 30-day deletion purge", async () => {
    const { api, database, mailbox } = await buildTripApi();
    const cookie = await signIn(api, mailbox, "privacy@example.com");
    const soloTrip = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { name: "Lisbon together", destination: "Lisbon" },
      url: "/v1/trips",
    });
    const privacyMe = await api.inject({ headers: { cookie }, method: "GET", url: "/v1/me" });
    const collaboratorCookie = await signIn(api, mailbox, "privacy-collaborator@example.com");
    const collaboratorMe = await api.inject({
      headers: { cookie: collaboratorCookie },
      method: "GET",
      url: "/v1/me",
    });
    const sharedOwnedTrip = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { name: "Shared owner trip" },
      url: "/v1/trips",
    });
    const collaboratorOwnedTrip = await api.inject({
      headers: { cookie: collaboratorCookie },
      method: "POST",
      payload: { name: "Collaborator owner trip" },
      url: "/v1/trips",
    });
    await database.client.tripParticipant.createMany({
      data: [
        {
          accessLevel: "EDIT",
          displayName: "Collaborator",
          id: "privacy-shared-collaborator",
          isOwner: false,
          joinedAt: new Date(),
          state: "ACTIVE",
          tripId: sharedOwnedTrip.json().id,
          userId: collaboratorMe.json().id,
        },
        {
          accessLevel: "EDIT",
          displayName: "Ana",
          id: "privacy-other-owner-participant",
          isOwner: false,
          joinedAt: new Date(),
          state: "ACTIVE",
          tripId: collaboratorOwnedTrip.json().id,
          userId: privacyMe.json().id,
        },
      ],
    });
    const privacySharedOwner = await database.client.tripParticipant.findFirstOrThrow({
      where: { isOwner: true, tripId: sharedOwnedTrip.json().id },
    });
    await database.client.commandIdempotency.create({
      data: {
        createdAt: new Date(),
        id: "privacy-sensitive-idempotency",
        key: "privacy-sensitive-command",
        participantId: privacySharedOwner.id,
        responseJson: JSON.stringify({
          confirmationCode: "SECRET-BOOKING-CODE",
          inbox: "private traveler note",
        }),
        tripId: sharedOwnedTrip.json().id,
      },
    });

    const inventory = await api.inject({ method: "GET", url: "/v1/privacy/inventory" });
    const corrected = await api.inject({
      headers: { cookie },
      method: "PATCH",
      payload: { displayName: "Ana C." },
      url: "/v1/me",
    });
    const exported = await api.inject({
      headers: { cookie },
      method: "GET",
      url: "/v1/me/export",
    });
    const deletion = await api.inject({
      headers: { cookie },
      method: "POST",
      url: "/v1/me/deletion-requests",
    });

    expect(inventory.statusCode).toBe(200);
    expect(inventory.json().categories.length).toBeGreaterThanOrEqual(6);
    expect(exported.statusCode).toBe(200);
    expect(exported.json().user.displayName).toBe("Ana C.");
    expect(exported.json().trips.map((trip: { name: string }) => trip.name)).toEqual(
      expect.arrayContaining(["Lisbon together", "Shared owner trip", "Collaborator owner trip"]),
    );
    expect(JSON.stringify(exported.json())).not.toMatch(/session_token|shareToken|password/i);
    expect(corrected.json().displayName).toBe("Ana C.");
    await database.client.providerSpendEvent.create({
      data: {
        capability: "privacy-test",
        createdAt: new Date(),
        environment: "test",
        estimatedCostUsd: "0.000001",
        id: "privacy-provider-spend",
        provider: "fixture",
        success: true,
        userId: exported.json().user.id,
      },
    });
    expect(deletion.statusCode).toBe(200);
    expect(deletion.json().status).toBe("ACCEPTED");
    const due = new Date(deletion.json().purgeDueAt as string).getTime() - Date.now();
    expect(due).toBeGreaterThan(29 * 24 * 60 * 60 * 1000);
    expect(due).toBeLessThan(31 * 24 * 60 * 60 * 1000);

    const tooEarly = await createApiPrivacyCommands(database.client).completeDuePurges(new Date());
    expect(tooEarly).toEqual([]);
    const purged = await createApiPrivacyCommands(database.client).completeDuePurges(
      new Date(Date.now() + 31 * 24 * 60 * 60 * 1000),
    );
    expect(purged[0]?.displayName).toBe("Deleted traveler");
    const purgedUserId = purged[0]?.id;
    expect(purgedUserId).toBeDefined();
    if (!purgedUserId) {
      throw new Error("Expected the due privacy request to purge one user.");
    }
    const purgedUser = await database.client.user.findUnique({
      include: { authUser: true, privacyRequests: true },
      where: { id: purgedUserId },
    });
    expect(purgedUser).not.toBeNull();
    if (!purgedUser) {
      throw new Error("Expected the anonymized user to remain as legal evidence.");
    }
    expect(purgedUser).toMatchObject({
      authUser: { image: null },
      displayName: "Deleted traveler",
      locale: null,
    });
    expect(purgedUser.authUser.name).not.toBe("Ana C.");
    expect(purgedUser.authUser.email).toMatch(/^purged-.+@purged\.invalid$/);
    expect(purgedUser.privacyRequests).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "CORRECTION", status: "COMPLETED" }),
        expect.objectContaining({ kind: "EXPORT", status: "COMPLETED" }),
        expect.objectContaining({ kind: "DELETION", status: "COMPLETED" }),
      ]),
    );
    expect(
      await database.client.authSession.count({ where: { userId: purgedUser.authUserId } }),
    ).toBe(0);
    expect(
      await database.client.authAccount.count({ where: { userId: purgedUser.authUserId } }),
    ).toBe(0);
    expect(
      await database.client.providerSpendEvent.findUnique({
        select: { userId: true },
        where: { id: "privacy-provider-spend" },
      }),
    ).toEqual({ userId: null });
    expect(await database.client.trip.count({ where: { id: soloTrip.json().id } })).toBe(0);
    expect(await database.client.trip.count({ where: { id: sharedOwnedTrip.json().id } })).toBe(1);
    expect(
      await database.client.trip.count({ where: { id: collaboratorOwnedTrip.json().id } }),
    ).toBe(1);
    const preservedOwner = await database.client.tripParticipant.findFirstOrThrow({
      where: { isOwner: true, tripId: sharedOwnedTrip.json().id },
    });
    expect(preservedOwner).toMatchObject({
      displayName: "Deleted traveler",
      isOwner: true,
      state: "ACTIVE",
      userId: null,
    });
    expect(preservedOwner.guestIdentityId).toMatch(/^purged-guest-/);
    expect(
      await database.client.tripParticipant.findUnique({
        where: { id: "privacy-other-owner-participant" },
      }),
    ).toMatchObject({
      displayName: "Deleted traveler",
      state: "LEFT",
      userId: null,
    });
    expect(await database.client.tripParticipant.count({ where: { userId: purgedUser.id } })).toBe(
      0,
    );
    expect(
      await database.client.commandIdempotency.findUnique({
        where: { id: "privacy-sensitive-idempotency" },
      }),
    ).toBeNull();
    const collaboratorRead = await api.inject({
      headers: { cookie: collaboratorCookie },
      method: "GET",
      url: `/v1/trips/${sharedOwnedTrip.json().id}`,
    });
    expect(collaboratorRead.statusCode).toBe(200);
    await expect(
      createApiPrivacyCommands(database.client).completeDuePurges(
        new Date(Date.now() + 32 * 24 * 60 * 60 * 1000),
      ),
    ).resolves.toEqual([]);
    const after = await api.inject({ headers: { cookie }, method: "GET", url: "/v1/me" });
    expect(after.statusCode).toBe(401);
  });
});

describe("cross-Trip object authorization", () => {
  it("forbids an outsider from every private trip object", async () => {
    const { api, mailbox } = await buildTripApi();
    const owner = await signIn(api, mailbox, "owner-objects@example.com");
    const outsider = await signIn(api, mailbox, "outsider-objects@example.com");
    const created = await api.inject({
      headers: { cookie: owner },
      method: "POST",
      payload: { name: "Private Rome" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const paths: Array<{ method: "GET" | "POST" | "PATCH"; url: string }> = [
      { method: "GET", url: `/v1/trips/${tripId}` },
      { method: "GET", url: `/v1/trips/${tripId}/timeline` },
      { method: "GET", url: `/v1/trips/${tripId}/travelers` },
      { method: "GET", url: `/v1/trips/${tripId}/bookings` },
      { method: "GET", url: `/v1/trips/${tripId}/history` },
      { method: "GET", url: `/v1/trips/${tripId}/overview` },
      { method: "GET", url: `/v1/trips/${tripId}/today` },
      { method: "GET", url: `/v1/trips/${tripId}/ideas` },
      { method: "GET", url: `/v1/trips/${tripId}/inbox` },
      { method: "GET", url: `/v1/trips/${tripId}/proposals` },
      { method: "GET", url: `/v1/trips/${tripId}/journey` },
      { method: "GET", url: `/v1/trips/${tripId}/share-links` },
      { method: "POST", url: `/v1/trips/${tripId}/archive` },
    ];

    const statuses = await Promise.all(
      paths.map(async (path) => {
        const response = await api.inject({
          headers: { cookie: outsider },
          method: path.method,
          payload: {},
          url: path.url,
        });
        return { status: response.statusCode, url: path.url };
      }),
    );

    expect(statuses.filter((entry) => entry.status !== 403)).toEqual([]);
  });
});

describe("core read performance", () => {
  it("reads a saved trip inside the directional core-transaction budget", async () => {
    const { api, mailbox } = await buildTripApi();
    const cookie = await signIn(api, mailbox, "perf@example.com");
    const created = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { destination: "Lisbon", name: "Performance Lisbon" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const day = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { title: "Day 1" },
      url: `/v1/trips/${tripId}/days`,
    });
    const dayId = day.json().day.id as string;
    for (const index of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      await api.inject({
        headers: { cookie },
        method: "POST",
        payload: { dayId, title: `Stop ${index}`, type: "PLACE" },
        url: `/v1/trips/${tripId}/items`,
      });
    }

    const samples: number[] = [];
    for (let index = 0; index < 8; index += 1) {
      const started = performance.now();
      const response = await api.inject({
        headers: { cookie },
        method: "GET",
        url: `/v1/trips/${tripId}`,
      });
      samples.push(performance.now() - started);
      expect(response.statusCode).toBe(200);
      expect(response.json().places).toEqual(expect.any(Array));
    }
    samples.sort((left, right) => left - right);
    expect(samples[6]).toBeLessThan(400);
  });
});
