import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createDatabase } from "./index.js";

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
      .withDatabase("ambla_integration_test")
      .withPassword("ambla-test-only")
      .withUsername("ambla")
      .start();
    databaseUrl = container.getConnectionUri();
  }
  assertIsIsolatedDatabase(databaseUrl);
}, 120_000);

afterAll(async () => {
  await container?.stop();
});

describe("PostgreSQL migration and readiness", () => {
  it("reconstructs an empty PostgreSQL 18 database from migrations", async () => {
    await migrate(databaseUrl);
    const database = createDatabase({ url: databaseUrl });

    await expect(database.check()).resolves.toBeUndefined();
    await expect(database.client.schemaMetadata.findUnique({ where: { id: 1 } })).resolves.toEqual(
      expect.objectContaining({ id: 1 }),
    );

    const version = await database.client.$queryRaw<Array<{ version: string }>>`
      SELECT current_setting('server_version') AS version
    `;
    expect(Number.parseInt(version[0]?.version ?? "0", 10)).toBe(18);
    await database.disconnect();
  });

  it("keeps the previous-schema upgrade path deployable", async () => {
    await migrate(databaseUrl);
    const database = createDatabase({ url: databaseUrl });

    const applied = await database.client.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(*) AS count FROM "_prisma_migrations" WHERE "finished_at" IS NOT NULL
    `;
    expect(applied).toEqual([{ count: 1n }]);
    await database.disconnect();
  });
});
