import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { planMigrationUpgrade, stagePredecessorMigrations } from "./migration-harness.js";

describe("migration N-1 planning", () => {
  it("explicitly records that the initial migration has no predecessor", () => {
    expect(planMigrationUpgrade(["20260820000000_initialize_database"])).toEqual({
      kind: "initial-no-predecessor",
      predecessorMigrations: [],
      targetMigrations: ["20260820000000_initialize_database"],
    });
  });

  it("prepares a real N-1 prefix when later migrations exist", () => {
    expect(
      planMigrationUpgrade([
        "20260822000000_add_trip",
        "20260820000000_initialize_database",
        "20260823000000_add_trip_item",
      ]),
    ).toEqual({
      kind: "upgrade-from-predecessor",
      predecessorMigrations: ["20260820000000_initialize_database", "20260822000000_add_trip"],
      targetMigrations: [
        "20260820000000_initialize_database",
        "20260822000000_add_trip",
        "20260823000000_add_trip_item",
      ],
    });
  });

  it("stages an executable predecessor migration directory", async () => {
    const fixtureRoot = await mkdtemp(path.join(tmpdir(), "ambla-migrations-"));
    const sourceDirectory = path.join(fixtureRoot, "source");
    const destinationDirectory = path.join(fixtureRoot, "predecessor");
    await mkdir(path.join(sourceDirectory, "001_initial"), { recursive: true });
    await mkdir(path.join(sourceDirectory, "002_latest"));
    await writeFile(path.join(sourceDirectory, "migration_lock.toml"), 'provider = "postgresql"\n');
    await writeFile(path.join(sourceDirectory, "001_initial", "migration.sql"), "SELECT 1;\n");
    await writeFile(path.join(sourceDirectory, "002_latest", "migration.sql"), "SELECT 2;\n");

    try {
      await stagePredecessorMigrations({
        destinationDirectory,
        plan: planMigrationUpgrade(["001_initial", "002_latest"]),
        sourceDirectory,
      });

      expect(await readdir(destinationDirectory)).toEqual(["001_initial", "migration_lock.toml"]);
      expect(
        await readFile(path.join(destinationDirectory, "001_initial", "migration.sql"), "utf8"),
      ).toBe("SELECT 1;\n");
    } finally {
      await rm(fixtureRoot, { force: true, recursive: true });
    }
  });
});
