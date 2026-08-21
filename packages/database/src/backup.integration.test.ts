import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createDatabase } from "./index.js";
import {
  createEncryptedDump,
  evaluateIntegrity,
  restoreEncryptedDump,
} from "../../../tooling/ops/backup.mjs";

const execFileAsync = promisify(execFile);
const workspaceRoot = path.resolve(import.meta.dirname, "../../..");

let container: StartedPostgreSqlContainer | undefined;
let sourceUrl: string;

async function migrate(url: string): Promise<void> {
  await execFileAsync("pnpm", ["--filter", "@ambla/api", "db:migrate:deploy"], {
    cwd: workspaceRoot,
    env: { ...process.env, DATABASE_URL: url },
  });
}

async function execInPostgres(args: string[]) {
  if (!container) {
    throw new Error("PostgreSQL container is required for dump/restore rehearsal.");
  }
  const result = await container.exec(args);
  const exitCode = "exitCode" in result ? result.exitCode : 0;
  if (exitCode !== 0) {
    throw new Error(`${args.join(" ")} failed: ${JSON.stringify(result)}`);
  }
  return result;
}

beforeAll(async () => {
  container = await new PostgreSqlContainer("postgres:18-alpine")
    .withDatabase("ambla_backup_source_test")
    .withPassword("ambla-test-only")
    .withUsername("ambla")
    .start();
  sourceUrl = container.getConnectionUri();
  await migrate(sourceUrl);
}, 120_000);

afterAll(async () => {
  await container?.stop();
});

describe("encrypted pg_dump restore rehearsal", () => {
  it("restores users, participants, trips, bookings, and revision history into a sibling database", async () => {
    const now = new Date("2026-08-21T12:00:00.000Z");
    const database = createDatabase({ url: sourceUrl });
    await database.client.authUser.create({
      data: {
        createdAt: now,
        email: "ana@example.test",
        emailVerified: true,
        id: "auth-1",
        name: "Ana",
        updatedAt: now,
      },
    });
    await database.client.user.create({
      data: {
        authUserId: "auth-1",
        createdAt: now,
        displayName: "Ana",
        id: "user-1",
        updatedAt: now,
      },
    });
    await database.client.trip.create({
      data: {
        administrativeState: "OPEN",
        createdAt: now,
        defaultCurrency: "EUR",
        id: "trip-1",
        name: "Rome",
        ownerParticipantId: "participant-1",
        revision: 3,
        updatedAt: now,
      },
    });
    await database.client.tripParticipant.create({
      data: {
        accessLevel: "EDIT",
        displayName: "Ana",
        id: "participant-1",
        isOwner: true,
        joinedAt: now,
        state: "ACTIVE",
        tripId: "trip-1",
        userId: "user-1",
      },
    });
    await database.client.booking.create({
      data: {
        createdAt: now,
        createdByParticipantId: "participant-1",
        id: "booking-1",
        status: "CONFIRMED",
        tripId: "trip-1",
        type: "LODGING",
        updatedAt: now,
      },
    });
    await database.client.changeRecord.create({
      data: {
        actorParticipantId: "participant-1",
        createdAt: now,
        executionSource: "MANUAL",
        id: "change-1",
        revision: 3,
        summary: "Added hotel",
        tripId: "trip-1",
      },
    });
    await database.disconnect();

    const encryptionKey = randomBytes(32).toString("hex");
    const backupDir = await mkdtemp(path.join(tmpdir(), "ambla-backup-"));
    const recoveryName = "ambla_recovery_test";
    try {
      const dump = await createEncryptedDump({
        backupDir,
        connectionUrl: sourceUrl,
        createdAt: now,
        encryptionKey,
        run: async () => {
          const result = await execInPostgres([
            "pg_dump",
            "-U",
            "ambla",
            "-d",
            "ambla_backup_source_test",
            "--format=plain",
            "--no-acl",
            "--no-owner",
          ]);
          const output = "output" in result ? String(result.output) : "";
          return { code: 0, stderr: Buffer.from(""), stdout: Buffer.from(output, "utf8") };
        },
      });

      await execInPostgres([
        "psql",
        "-U",
        "ambla",
        "-d",
        "postgres",
        "-c",
        `CREATE DATABASE ${recoveryName}`,
      ]);
      const recoveryUrl = new URL(sourceUrl);
      recoveryUrl.pathname = `/${recoveryName}`;

      await restoreEncryptedDump({
        artifactPath: dump.artifactPath,
        encryptionKey,
        sourceUrl,
        targetUrl: recoveryUrl.toString(),
        run: async (_file, args) => {
          const dumpPath = args.at(-1);
          if (!dumpPath) {
            throw new Error("Restore rehearsal expected a dump file path.");
          }
          const encoded = (await readFile(dumpPath)).toString("base64");
          await execInPostgres([
            "sh",
            "-c",
            `printf '%s' '${encoded}' | base64 -d > /tmp/ambla-restore.sql`,
          ]);
          await execInPostgres([
            "psql",
            "-U",
            "ambla",
            "-d",
            recoveryName,
            "-v",
            "ON_ERROR_STOP=1",
            "-f",
            "/tmp/ambla-restore.sql",
          ]);
          return { code: 0, stderr: Buffer.from(""), stdout: Buffer.from("") };
        },
      });

      const recovered = new pg.Pool({ connectionString: recoveryUrl.toString() });
      try {
        const tables = await recovered.query<{ table_name: string }>(`
          SELECT c.relname AS table_name
          FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE n.nspname = 'public' AND c.relkind = 'r'
        `);
        expect(evaluateIntegrity(tables.rows.map((row) => row.table_name)).ok).toBe(true);
        const trip = await recovered.query("SELECT name, revision FROM trips WHERE id = 'trip-1'");
        const booking = await recovered.query("SELECT type FROM bookings WHERE id = 'booking-1'");
        const participant = await recovered.query(
          "SELECT id FROM trip_participants WHERE id = 'participant-1'",
        );
        const history = await recovered.query(
          "SELECT revision FROM change_records WHERE id = 'change-1'",
        );
        expect(trip.rows[0]).toEqual({ name: "Rome", revision: 3 });
        expect(booking.rows[0]).toEqual({ type: "LODGING" });
        expect(participant.rows).toHaveLength(1);
        expect(history.rows[0]).toEqual({ revision: 3 });
      } finally {
        await recovered.end();
      }
    } finally {
      await rm(backupDir, { force: true, recursive: true });
    }
  }, 120_000);
});
