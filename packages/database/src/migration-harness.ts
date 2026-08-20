import { copyFile, cp, mkdir } from "node:fs/promises";
import path from "node:path";

export type MigrationUpgradePlan =
  | {
      readonly kind: "initial-no-predecessor";
      readonly predecessorMigrations: readonly [];
      readonly targetMigrations: readonly string[];
    }
  | {
      readonly kind: "upgrade-from-predecessor";
      readonly predecessorMigrations: readonly string[];
      readonly targetMigrations: readonly string[];
    };

export function planMigrationUpgrade(migrations: readonly string[]): MigrationUpgradePlan {
  const targetMigrations = [...new Set(migrations)].sort();
  if (targetMigrations.length === 0) {
    throw new Error("Migration upgrade planning requires at least one migration.");
  }
  if (targetMigrations.length === 1) {
    return {
      kind: "initial-no-predecessor",
      predecessorMigrations: [],
      targetMigrations,
    };
  }
  return {
    kind: "upgrade-from-predecessor",
    predecessorMigrations: targetMigrations.slice(0, -1),
    targetMigrations,
  };
}

export interface StagePredecessorMigrationsOptions {
  readonly destinationDirectory: string;
  readonly plan: MigrationUpgradePlan;
  readonly sourceDirectory: string;
}

export async function stagePredecessorMigrations(
  options: StagePredecessorMigrationsOptions,
): Promise<void> {
  if (options.plan.kind !== "upgrade-from-predecessor") {
    throw new Error("The initial migration has no N-1 predecessor to stage.");
  }
  await mkdir(options.destinationDirectory, { recursive: true });
  await copyFile(
    path.join(options.sourceDirectory, "migration_lock.toml"),
    path.join(options.destinationDirectory, "migration_lock.toml"),
  );
  await Promise.all(
    options.plan.predecessorMigrations.map(async (migration) =>
      cp(
        path.join(options.sourceDirectory, migration),
        path.join(options.destinationDirectory, migration),
        { recursive: true },
      ),
    ),
  );
}
