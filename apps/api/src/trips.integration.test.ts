import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

import { createTripCommands } from "@ambla/application";
import { createDatabase } from "@ambla/database";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { buildApi } from "./app.js";
import { createAuthRuntime, DevelopmentMailbox } from "./auth.js";
import { createPrismaTripWorkspace } from "./trip-repository.js";
import { createPrismaUserRepository } from "./user-repository.js";

const execFileAsync = promisify(execFile);
const workspaceRoot = path.resolve(import.meta.dirname, "../../..");

let container: StartedPostgreSqlContainer | undefined;
let databaseUrl: string;

function assertIsIsolatedDatabase(url: string): void {
  const databaseName = new URL(url).pathname.slice(1);
  if (!databaseName.toLowerCase().includes("test")) {
    throw new Error("TEST_DATABASE_URL must identify an isolated database whose name includes 'test'.");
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

afterEach(async () => {
  await Promise.all(openApis.splice(0).map(async (api) => api.close()));
  await Promise.all(databases.splice(0).map(async (database) => database.disconnect()));
});

async function buildTripApi() {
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
    trips: createTripCommands({ workspace: createPrismaTripWorkspace(database.client) }),
  });
  openApis.push(api);
  return { api, mailbox };
}

async function signIn(api: ReturnType<typeof buildApi>, mailbox: DevelopmentMailbox, email: string) {
  await api.inject({ method: "POST", payload: { email }, url: "/v1/auth/magic-link" });
  const magicUrl = mailbox.latestFor(email)?.url ?? "";
  const verify = await api.inject({
    method: "GET",
    url: new URL(magicUrl).pathname + new URL(magicUrl).search,
  });
  return String(verify.headers["set-cookie"] ?? "").split(";")[0] ?? "";
}

describe("private trip authorization", () => {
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

    const listed = await api.inject({ headers: { cookie: ownerCookie }, method: "GET", url: "/v1/trips" });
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
      headers: { cookie },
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
      headers: { cookie },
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
      headers: { cookie },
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
    expect(detail.json().items.some((item: { title: string }) => item.title === "Tram")).toBe(false);
    expect(detail.json().timeline.rows.some((row: { title?: string }) => row.title === "Free afternoon")).toBe(
      true,
    );
    expect(detail.json().destinations).toHaveLength(2);
  });
});
