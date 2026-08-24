import { execFile } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createDatabase } from "./index.js";
import { planMigrationUpgrade, stagePredecessorMigrations } from "./migration-harness.js";

const execFileAsync = promisify(execFile);
const workspaceRoot = path.resolve(import.meta.dirname, "../../..");
const migrationsDirectory = path.resolve(import.meta.dirname, "../prisma/migrations");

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

async function migrate(url: string, migrationsPath?: string): Promise<void> {
  await execFileAsync("pnpm", ["--filter", "@ambla/api", "db:migrate:deploy"], {
    cwd: workspaceRoot,
    env: {
      ...process.env,
      DATABASE_URL: url,
      ...(migrationsPath ? { AMBLA_MIGRATIONS_PATH: migrationsPath } : {}),
    },
  });
}

async function currentMigrationPlan() {
  const entries = await readdir(migrationsDirectory, { withFileTypes: true });
  return planMigrationUpgrade(
    entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name),
  );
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
  }, 30_000);

  it("encodes the initial no-predecessor case and executes N-1 once a successor exists", async () => {
    const plan = await currentMigrationPlan();
    if (plan.kind === "initial-no-predecessor") {
      expect(plan).toEqual({
        kind: "initial-no-predecessor",
        predecessorMigrations: [],
        targetMigrations: ["20260820000000_initialize_database"],
      });
      return;
    }

    const upgradeContainer = await new PostgreSqlContainer("postgres:18-alpine")
      .withDatabase("ambla_n_minus_one_test")
      .withPassword("ambla-test-only")
      .withUsername("ambla")
      .start();
    const stagingRoot = await mkdtemp(path.join(tmpdir(), "ambla-n-minus-one-"));
    const predecessorDirectory = path.join(stagingRoot, "migrations");
    try {
      await stagePredecessorMigrations({
        destinationDirectory: predecessorDirectory,
        plan,
        sourceDirectory: migrationsDirectory,
      });
      await migrate(upgradeContainer.getConnectionUri(), predecessorDirectory);
      await migrate(upgradeContainer.getConnectionUri());

      const database = createDatabase({ url: upgradeContainer.getConnectionUri() });
      const applied = await database.client.$queryRaw<Array<{ count: bigint }>>`
        SELECT COUNT(*) AS count FROM "_prisma_migrations" WHERE "finished_at" IS NOT NULL
      `;
      expect(applied).toEqual([{ count: BigInt(plan.targetMigrations.length) }]);
      await database.disconnect();
    } finally {
      await rm(stagingRoot, { force: true, recursive: true });
      await upgradeContainer.stop();
    }
  }, 30_000);
});
