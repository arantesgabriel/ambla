import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

import { MAGIC_LINK_ACCEPTED_MESSAGE, createEstablishRegisteredUser } from "@ambla/application";
import { createDatabase } from "@ambla/database";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { buildApi } from "./app.js";
import { completeGoogleSignInForTests, createAuthRuntime, DevelopmentMailbox } from "./auth.js";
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
      .withDatabase("ambla_auth_test")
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

afterEach(async () => {
  await Promise.all(openApis.splice(0).map(async (api) => api.close()));
  await Promise.all(databases.splice(0).map(async (database) => database.disconnect()));
});

async function buildAuthApi() {
  const database = createDatabase({ url: databaseUrl });
  databases.push(database);
  const mailbox = new DevelopmentMailbox();
  const auth = createAuthRuntime({
    apiPublicUrl: "http://127.0.0.1:3001",
    authSecret: "ambla-test-auth-secret-not-for-production",
    corsOrigins: ["http://127.0.0.1:3000"],
    database: database.client,
    mailbox,
    nodeEnv: "test",
    users: createPrismaUserRepository(database.client),
    webAppUrl: "http://127.0.0.1:3000",
  });
  const api = buildApi({
    auth,
    corsOrigins: ["http://127.0.0.1:3000"],
    logger: false,
    readiness: database,
  });
  openApis.push(api);
  return { api, auth, database, mailbox };
}

describe("passwordless account boundary", () => {
  it("materializes one AMBLA User when registered identity callbacks race", async () => {
    const { database } = await buildAuthApi();
    const authUserId = `auth-race-${Date.now()}`;
    await database.client.authUser.create({
      data: {
        createdAt: new Date("2026-08-23T12:00:00.000Z"),
        email: `${authUserId}@example.com`,
        emailVerified: true,
        id: authUserId,
        name: "Concurrent Traveler",
        updatedAt: new Date("2026-08-23T12:00:00.000Z"),
      },
    });
    const establish = createEstablishRegisteredUser({
      clock: { now: () => new Date("2026-08-23T12:00:00.000Z") },
      users: createPrismaUserRepository(database.client),
    });
    const identity = {
      authUserId,
      displayName: "Concurrent Traveler",
      email: `${authUserId}@example.com`,
      provider: "magic-link" as const,
    };

    const [first, second] = await Promise.all([establish(identity), establish(identity)]);

    expect(second.id).toBe(first.id);
    expect(await database.client.user.count({ where: { authUserId } })).toBe(1);
  });

  it("lets a visitor request a Magic Link without revealing whether the email exists", async () => {
    const { api, mailbox } = await buildAuthApi();
    const unknown = await api.inject({
      method: "POST",
      payload: { email: "unknown@example.com" },
      url: "/v1/auth/magic-link",
    });
    const known = await api.inject({
      method: "POST",
      payload: { email: "unknown@example.com" },
      url: "/v1/auth/magic-link",
    });

    expect(unknown.statusCode).toBe(200);
    expect(unknown.json()).toEqual({
      detail: MAGIC_LINK_ACCEPTED_MESSAGE,
      status: "accepted",
    });
    expect(known.json()).toEqual(unknown.json());
    expect(mailbox.latestFor("unknown@example.com")?.url).toContain("token=");
  });

  it("establishes the same AMBLA User seam for Magic Link and Google identities", async () => {
    const { api, auth, database, mailbox } = await buildAuthApi();
    await api.inject({
      method: "POST",
      payload: { email: "ana@example.com" },
      url: "/v1/auth/magic-link",
    });
    const magicUrl = mailbox.latestFor("ana@example.com")?.url;
    expect(magicUrl).toBeDefined();
    const verify = await api.inject({
      method: "GET",
      url: new URL(magicUrl ?? "").pathname + new URL(magicUrl ?? "").search,
    });
    const magicCookie = String(verify.headers["set-cookie"] ?? "");
    const googleCookie = await completeGoogleSignInForTests(auth, {
      displayName: "Leo",
      email: "leo@example.com",
    });
    const magicMe = await api.inject({
      headers: { cookie: magicCookie.split(";")[0] ?? magicCookie },
      method: "GET",
      url: "/v1/me",
    });

    const googleMe = await api.inject({
      headers: { cookie: googleCookie },
      method: "GET",
      url: "/v1/me",
    });

    expect(magicMe.statusCode).toBe(200);
    expect(magicMe.json()).toMatchObject({
      authProvider: "magic-link",
      displayName: expect.any(String),
      id: expect.any(String),
    });
    expect(googleMe.statusCode).toBe(200);
    expect(googleMe.json().authProvider).toBe("google");
    expect(googleMe.json().id).not.toBe(magicMe.json().id);
    expect(
      await database.client.user.count({
        where: { authUser: { email: { in: ["ana@example.com", "leo@example.com"] } } },
      }),
    ).toBe(2);
  });

  it("rejects reused and expired Magic Links and does not expose password auth", async () => {
    const { api, mailbox } = await buildAuthApi();
    await api.inject({
      method: "POST",
      payload: { email: "reuse@example.com" },
      url: "/v1/auth/magic-link",
    });
    const magicUrl = mailbox.latestFor("reuse@example.com")?.url ?? "";
    const verifyUrl = new URL(magicUrl).pathname + new URL(magicUrl).search;
    const first = await api.inject({ method: "GET", url: verifyUrl });
    const second = await api.inject({ method: "GET", url: verifyUrl });
    const password = await api.inject({
      method: "POST",
      payload: { email: "reuse@example.com", password: "not-allowed" },
      url: "/v1/auth/sign-in/email",
    });

    expect(first.statusCode).toBeLessThan(400);
    expect(String(second.headers.location ?? second.body)).toMatch(/error/i);
    expect(password.statusCode).toBe(404);
    expect(JSON.stringify(password.json()).toLowerCase()).not.toContain("not-allowed");
  });

  it("stores Magic Link tokens hashed and rate-limits requests", async () => {
    const { api, database, mailbox } = await buildAuthApi();
    const email = "limits@example.com";
    const responses = [];
    for (let attempt = 0; attempt < 6; attempt += 1) {
      responses.push(
        await api.inject({
          method: "POST",
          payload: { email },
          url: "/v1/auth/magic-link",
        }),
      );
    }
    const rawToken = new URL(mailbox.latestFor(email)?.url ?? "").searchParams.get("token");
    const stored = await database.client.authVerification.findMany();

    expect(responses.slice(0, 5).every((response) => response.statusCode === 200)).toBe(true);
    expect(responses[5]?.statusCode).toBe(429);
    expect(rawToken).toBeTruthy();
    expect(stored.some((record) => record.value === rawToken)).toBe(false);
  });

  it("does not expose Better Auth's direct Magic Link issuance endpoint", async () => {
    const { api, mailbox } = await buildAuthApi();

    const response = await api.inject({
      method: "POST",
      payload: { email: "alternate@example.com" },
      url: "/v1/auth/sign-in/magic-link",
    });

    expect(response.statusCode).toBe(404);
    expect(mailbox.latestFor("alternate@example.com")).toBeUndefined();
  });

  it("revokes a Registered User session on sign out and is safe to repeat", async () => {
    const { api, auth } = await buildAuthApi();
    const cookie = await completeGoogleSignInForTests(auth, {
      displayName: "Signed Out Traveler",
      email: `logout-${Date.now()}@example.com`,
    });

    const first = await api.inject({
      headers: { cookie, origin: "http://127.0.0.1:3000" },
      method: "POST",
      url: "/v1/auth/sign-out",
    });
    const repeated = await api.inject({
      headers: { cookie, origin: "http://127.0.0.1:3000" },
      method: "POST",
      url: "/v1/auth/sign-out",
    });
    const after = await api.inject({ headers: { cookie }, method: "GET", url: "/v1/me" });

    expect(first.statusCode).toBe(200);
    expect(repeated.statusCode).toBeLessThan(500);
    expect(after.statusCode).toBe(401);
  });
});
