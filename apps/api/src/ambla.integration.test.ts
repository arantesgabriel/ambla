import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

import { createTripCommands } from "@ambla/application";
import { AMBLA_COMPLEX_QUEUE, createDatabase, startAmblaJobBoss } from "@ambla/database";
import { createFixtureAmblaAdapter } from "@ambla/integrations";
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
      .withDatabase("ambla_ambla_test")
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

function addMutationContracts(api: ReturnType<typeof buildApi>): void {
  const inject = api.inject.bind(api);
  api.inject = (async (
    input:
      | string
      | (Record<string, unknown> & {
          headers?: Record<string, string>;
          method?: string;
          url?: string;
        }),
  ) => {
    if (typeof input === "string") return inject(input);
    const headers = { ...input.headers };
    const method = String(input.method ?? "GET").toUpperCase();
    if (["DELETE", "PATCH", "POST", "PUT"].includes(method) && headers.cookie) {
      headers.origin ??= "http://127.0.0.1:3000";
    }
    const match = /^\/v1\/trips\/([^/?]+)/.exec(input.url ?? "");
    const exempt =
      /\/(?:ambla\/(?:ask|review|suggest|jobs)|proposals(?:\/[^/]+\/(?:dismiss|adjust))?|today\/(?:context|delay)|stops\/preview)(?:\?|$)/.test(
        input.url ?? "",
      );
    if (match?.[1] && headers.cookie && method !== "GET" && !headers["if-match"] && !exempt) {
      const current = await inject({
        headers: { cookie: headers.cookie },
        method: "GET",
        url: `/v1/trips/${match[1]}`,
      });
      if (current.statusCode === 200) headers["if-match"] = `"${current.json().revision}"`;
    }
    return inject({ ...input, headers } as never);
  }) as typeof api.inject;
}

afterEach(async () => {
  await Promise.all(openApis.splice(0).map(async (api) => api.close()));
  await Promise.all(databases.splice(0).map(async (database) => database.disconnect()));
});

async function buildAmblaApi(options?: {
  ambla?: ReturnType<typeof createFixtureAmblaAdapter>;
  enableAmblaComplex?: boolean;
  jobs?: { publish(jobId: string): Promise<void> };
}) {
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
    trips: createTripCommands({
      workspace: createPrismaTripWorkspace(database.client),
      ...(options?.ambla ? { ambla: options.ambla } : {}),
      ...(options?.enableAmblaComplex === undefined
        ? {}
        : { enableAmblaComplex: options.enableAmblaComplex }),
      ...(options?.jobs ? { jobs: options.jobs } : {}),
    }),
  });
  addMutationContracts(api);
  openApis.push(api);
  return { api, mailbox };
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

describe("Ambla privacy, proposals and jobs", () => {
  it("answers without mutating and fails closed without a provider", async () => {
    const { api, mailbox } = await buildAmblaApi({
      ambla: createFixtureAmblaAdapter({
        evidence: [{ detail: "Thursday still has open lunch." }],
        kind: "ANSWER",
        summary: "Thursday is lighter after lunch.",
      }),
    });
    const cookie = await signIn(api, mailbox, "ana-ambla@example.com");
    const created = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { name: "Rome" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const before = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });
    const asked = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { question: "What is still open?" },
      url: `/v1/trips/${tripId}/ambla/ask`,
    });
    const after = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });
    expect(asked.statusCode).toBe(200);
    expect(asked.json().status).toBe("ready");
    expect(asked.json().output.summary).toMatch(/Thursday/);
    expect(JSON.stringify(asked.json())).not.toMatch(/prompt|inputTokens/);
    expect(after.json().revision).toBe(before.json().revision);

    const { api: closed, mailbox: closedMailbox } = await buildAmblaApi();
    const closedCookie = await signIn(closed, closedMailbox, "closed-ambla@example.com");
    const closedTrip = await closed.inject({
      headers: { cookie: closedCookie },
      method: "POST",
      payload: { name: "Lisbon" },
      url: "/v1/trips",
    });
    const unavailable = await closed.inject({
      headers: { cookie: closedCookie },
      method: "POST",
      payload: { question: "Is Friday packed?" },
      url: `/v1/trips/${closedTrip.json().id}/ambla/ask`,
    });
    expect(unavailable.statusCode).toBe(200);
    expect(unavailable.json().status).toBe("unavailable");
  });

  it("understands intent before an account exists and forbids outsiders", async () => {
    const { api, mailbox } = await buildAmblaApi();
    const planned = await api.inject({
      method: "POST",
      payload: { intent: "Long weekend in Lisbon 2026-09-18 to 2026-09-21" },
      url: "/v1/ambla/plan",
    });
    expect(planned.statusCode).toBe(200);
    expect(planned.json().understanding.destination).toBe("Lisbon");

    const cookie = await signIn(api, mailbox, "owner-ambla@example.com");
    const outsider = await signIn(api, mailbox, "outsider-ambla@example.com");
    const created = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { name: "Lisbon" },
      url: "/v1/trips",
    });
    const forbidden = await api.inject({
      headers: { cookie: outsider },
      method: "POST",
      payload: { question: "Summarize Friday" },
      url: `/v1/trips/${created.json().id}/ambla/ask`,
    });
    expect(forbidden.statusCode).toBe(403);
  });

  it("presents, applies, retries and undoes a proposal without duplicating history", async () => {
    const { api, mailbox } = await buildAmblaApi();
    const cookie = await signIn(api, mailbox, "apply-ambla@example.com");
    const created = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { name: "Rome" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const day = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { title: "Day 1" },
      url: `/v1/trips/${tripId}/days`,
    });
    const trevi = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { dayId: day.json().day.id, startTime: "15:00", title: "Trevi", type: "PLACE" },
      url: `/v1/trips/${tripId}/items`,
    });
    const before = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });
    const presented = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: {
        changeSet: {
          impact: "Later fountain visit.",
          operations: [
            {
              itemId: trevi.json().item.id,
              payload: { startTime: "16:00" },
              summary: "Trevi 15:00 → 16:00",
              type: "UPDATE_SCHEDULE",
            },
          ],
          summary: "Move Trevi later",
        },
      },
      url: `/v1/trips/${tripId}/proposals`,
    });
    const afterPresent = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });
    expect(presented.statusCode).toBe(201);
    expect(afterPresent.json().revision).toBe(before.json().revision);
    const proposalId = presented.json().proposal.id as string;
    const applied = await api.inject({
      headers: { cookie, "idempotency-key": "apply-trevi" },
      method: "POST",
      url: `/v1/trips/${tripId}/proposals/${proposalId}/apply`,
    });
    const retry = await api.inject({
      headers: { cookie, "idempotency-key": "apply-trevi" },
      method: "POST",
      url: `/v1/trips/${tripId}/proposals/${proposalId}/apply`,
    });
    const loaded = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });
    expect(applied.statusCode).toBe(200);
    expect(retry.json().proposal.id).toBe(applied.json().proposal.id);
    expect(
      loaded.json().items.find((item: { id: string }) => item.id === trevi.json().item.id)
        .startTime,
    ).toBe("16:00");
    const undone = await api.inject({
      headers: { cookie },
      method: "POST",
      url: `/v1/trips/${tripId}/proposals/${proposalId}/undo`,
    });
    const restored = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });
    expect(undone.json().proposal.status).toBe("UNDONE");
    expect(
      restored.json().items.find((item: { id: string }) => item.id === trevi.json().item.id)
        .startTime,
    ).toBe("15:00");
  });

  it("refuses a stale apply and keeps dismiss from mutating", async () => {
    const { api, mailbox } = await buildAmblaApi();
    const cookie = await signIn(api, mailbox, "stale-ambla@example.com");
    const created = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { name: "Rome" },
      url: "/v1/trips",
    });
    const tripId = created.json().id as string;
    const day = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { title: "Day 1" },
      url: `/v1/trips/${tripId}/days`,
    });
    const trevi = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { dayId: day.json().day.id, startTime: "15:00", title: "Trevi", type: "PLACE" },
      url: `/v1/trips/${tripId}/items`,
    });
    const presented = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: {
        changeSet: {
          impact: "Later visit",
          operations: [
            {
              itemId: trevi.json().item.id,
              payload: { startTime: "16:00" },
              summary: "Trevi later",
              type: "UPDATE_SCHEDULE",
            },
          ],
          summary: "Move Trevi",
        },
      },
      url: `/v1/trips/${tripId}/proposals`,
    });
    await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { dayId: day.json().day.id, title: "Gelato", type: "CUSTOM" },
      url: `/v1/trips/${tripId}/items`,
    });
    const stale = await api.inject({
      headers: { cookie },
      method: "POST",
      url: `/v1/trips/${tripId}/proposals/${presented.json().proposal.id}/apply`,
    });
    const dismissed = await api.inject({
      headers: { cookie },
      method: "POST",
      url: `/v1/trips/${tripId}/proposals/${presented.json().proposal.id}/dismiss`,
    });
    const loaded = await api.inject({
      headers: { cookie },
      method: "GET",
      url: `/v1/trips/${tripId}`,
    });
    expect(stale.statusCode).toBe(409);
    expect(dismissed.json().proposal.status).toBe("DISMISSED");
    expect(
      loaded.json().items.find((item: { id: string }) => item.id === trevi.json().item.id)
        .startTime,
    ).toBe("15:00");
  });

  it("records a failed complex job and treats duplicate delivery as one result", async () => {
    const { api, mailbox } = await buildAmblaApi();
    const cookie = await signIn(api, mailbox, "jobs-off@example.com");
    const created = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { name: "Lisbon" },
      url: "/v1/trips",
    });
    const failed = await api.inject({
      headers: { cookie },
      method: "POST",
      payload: { kind: "BUILD" },
      url: `/v1/trips/${created.json().id}/ambla/jobs`,
    });
    expect(failed.statusCode).toBe(202);
    expect(failed.json().status).toBe("FAILED");
    expect(failed.json().retryGuidance).toMatch(/turned off/i);

    const database = createDatabase({ url: databaseUrl });
    databases.push(database);
    const boss = await startAmblaJobBoss(databaseUrl);
    const commands = createTripCommands({
      ambla: createFixtureAmblaAdapter({
        kind: "INSIGHT",
        reasons: [{ category: "LOGISTICS", summary: "Keep the transfer buffer." }],
        summary: "The itinerary has one tight transfer.",
      }),
      enableAmblaComplex: true,
      workspace: createPrismaTripWorkspace(database.client),
    });
    const { api: live, mailbox: liveMailbox } = await buildAmblaApi({
      ambla: createFixtureAmblaAdapter({
        kind: "INSIGHT",
        reasons: [{ category: "LOGISTICS", summary: "Keep the transfer buffer." }],
        summary: "The itinerary has one tight transfer.",
      }),
      enableAmblaComplex: true,
      jobs: {
        publish: async (jobId) => {
          await boss.send(AMBLA_COMPLEX_QUEUE, { jobId }, { singletonKey: jobId });
        },
      },
    });
    const liveCookie = await signIn(live, liveMailbox, "jobs-on@example.com");
    const liveTrip = await live.inject({
      headers: { cookie: liveCookie },
      method: "POST",
      payload: { name: "Rome" },
      url: "/v1/trips",
    });
    const queued = await live.inject({
      headers: { cookie: liveCookie },
      method: "POST",
      payload: { kind: "REVIEW" },
      url: `/v1/trips/${liveTrip.json().id}/ambla/jobs`,
    });
    const first = await commands.processAmblaJob(queued.json().id as string);
    const second = await commands.processAmblaJob(queued.json().id as string);
    const loaded = await live.inject({
      headers: { cookie: liveCookie },
      method: "GET",
      url: `/v1/trips/${liveTrip.json().id}/ambla/jobs/${queued.json().id}`,
    });
    expect(queued.statusCode).toBe(202);
    expect(first.status).toBe("SUCCEEDED");
    expect(second.resultJson).toBe(first.resultJson);
    expect(loaded.json().status).toBe("SUCCEEDED");
    await boss.stop({ graceful: true, timeout: 5 });
  });
});
