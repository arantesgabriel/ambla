import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createDatabase } from "./index.js";
import { createPrismaEntryIntentStore } from "./entry-intent.js";

const execFileAsync = promisify(execFile);
const workspaceRoot = path.resolve(import.meta.dirname, "../../..");
let container: StartedPostgreSqlContainer | undefined;
let database: ReturnType<typeof createDatabase>;
const guestId = `guest-entry-intent-${process.pid}`;

beforeAll(async () => {
  const configuredUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!configuredUrl) {
    container = await new PostgreSqlContainer("postgres:18-alpine")
      .withDatabase("ambla_entry_intent_test")
      .withPassword("ambla-test-only")
      .withUsername("ambla")
      .start();
  }
  const url = configuredUrl ?? container!.getConnectionUri();
  await execFileAsync("pnpm", ["--filter", "@ambla/api", "db:migrate:deploy"], {
    cwd: workspaceRoot,
    env: { ...process.env, DATABASE_URL: url },
  });
  database = createDatabase({ url });
  await database.client.guestIdentity.create({
    data: {
      createdAt: new Date("2026-08-24T10:00:00.000Z"),
      displayName: "Mia",
      id: guestId,
    },
  });
}, 120_000);

afterAll(async () => {
  await database?.client.guestIdentity.deleteMany({ where: { id: guestId } });
  await database?.disconnect();
  await container?.stop();
});

describe("Prisma EntryIntent store", () => {
  it("upserts one stable resumable intent per browser and cancels it", async () => {
    const store = createPrismaEntryIntentStore(database.client);
    const base = {
      action: "CREATE_TRIP" as const,
      browserBindingHash: `binding-hash-${process.pid}`,
      createdAt: new Date("2026-08-24T12:00:00.000Z"),
      destination: "/trips/new" as const,
      draft: { defaultCurrency: "USD", destination: "Kyoto", name: "Japan" },
      expiresAt: new Date("2026-08-25T12:00:00.000Z"),
      guestIdentityId: guestId,
      id: "intent-original",
      kind: "plan-trip" as const,
      updatedAt: new Date("2026-08-24T12:00:00.000Z"),
    };

    const first = await store.save(base);
    const retry = await store.save({
      ...base,
      draft: { ...base.draft, name: "Japan in spring" },
      id: "intent-retry",
      updatedAt: new Date("2026-08-24T12:05:00.000Z"),
    });

    expect(retry).toMatchObject({ id: first.id, draft: { name: "Japan in spring" } });
    await store.cancel(`binding-hash-${process.pid}`, new Date("2026-08-24T12:06:00.000Z"));
    await expect(store.find(`binding-hash-${process.pid}`)).resolves.toMatchObject({
      cancelledAt: new Date("2026-08-24T12:06:00.000Z"),
      id: "intent-original",
    });
  });
});
