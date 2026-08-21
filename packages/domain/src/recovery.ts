export const RECOVERY_RPO_MINUTES = 15;
export const RECOVERY_RTO_HOURS = 4;

export const BACKUP_RETENTION = {
  dailyDays: 14,
  weeklyWeeks: 8,
  monthlyMonths: 6,
} as const;

export const RESTORE_INTEGRITY_ENTITIES = [
  "User",
  "GuestIdentity",
  "TripParticipant",
  "Trip",
  "TripRevision",
  "ChangeRecord",
  "Booking",
  "AmblaProposal",
  "AmblaJob",
  "RoutePlan",
  "RouteStop",
  "authorization",
] as const;

export type RestoreIntegrityEntity = (typeof RESTORE_INTEGRITY_ENTITIES)[number];

const DESTRUCTIVE_SQL =
  /\b(DROP\s+(TABLE|COLUMN|DATABASE|INDEX|SCHEMA)|ALTER\s+TABLE\b[^;]*\bDROP\b|TRUNCATE\b)/i;

export interface VerifiedSiblingRestore {
  readonly artifactId: string;
  readonly at: Date;
  readonly restoredInto: "sibling";
}

export interface BackupArtifact {
  readonly createdAt: Date;
  readonly id: string;
}

export function assertRestoreTargetsSibling(input: {
  readonly sourceDatabase: string;
  readonly targetDatabase: string;
}): void {
  if (input.sourceDatabase === input.targetDatabase) {
    throw new Error("Restore must target a sibling/recovery database, never the only source.");
  }
  if (!/(recovery|restore|sibling)/i.test(input.targetDatabase)) {
    throw new Error("Restore target database name must identify a sibling/recovery database.");
  }
}

export function backupIsVerified(input: { readonly restoreSucceeded: boolean }): boolean {
  return input.restoreSucceeded;
}

function isoWeekKey(date: Date): string {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function selectArtifactsToKeep(
  artifacts: readonly BackupArtifact[],
  now: Date,
): Set<string> {
  const keep = new Set<string>();
  const dailyCutoff = new Date(now.getTime() - BACKUP_RETENTION.dailyDays * 86_400_000);
  const weeklyCutoff = new Date(now.getTime() - BACKUP_RETENTION.weeklyWeeks * 7 * 86_400_000);
  const monthlyCutoff = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() - BACKUP_RETENTION.monthlyMonths,
      now.getUTCDate(),
    ),
  );

  const newestByWeek = new Map<string, BackupArtifact>();
  const newestByMonth = new Map<string, BackupArtifact>();

  for (const artifact of artifacts) {
    if (artifact.createdAt >= dailyCutoff) {
      keep.add(artifact.id);
    }
    if (artifact.createdAt >= weeklyCutoff) {
      const week = isoWeekKey(artifact.createdAt);
      const current = newestByWeek.get(week);
      if (!current || artifact.createdAt > current.createdAt) {
        newestByWeek.set(week, artifact);
      }
    }
    if (artifact.createdAt >= monthlyCutoff) {
      const month = monthKey(artifact.createdAt);
      const current = newestByMonth.get(month);
      if (!current || artifact.createdAt > current.createdAt) {
        newestByMonth.set(month, artifact);
      }
    }
  }

  for (const artifact of newestByWeek.values()) {
    keep.add(artifact.id);
  }
  for (const artifact of newestByMonth.values()) {
    keep.add(artifact.id);
  }
  return keep;
}

export function assertDestructiveMigrationRecoveryPoint(input: {
  readonly sql: string;
  readonly verifiedRestore: VerifiedSiblingRestore | null;
}): void {
  if (!DESTRUCTIVE_SQL.test(input.sql)) {
    return;
  }
  if (input.verifiedRestore?.restoredInto !== "sibling") {
    throw new Error(
      "Destructive migration requires a sibling-verified recovery point before deploy.",
    );
  }
}

export function productionDurabilityReady(input: {
  readonly externalEncryptedDump: boolean;
  readonly firstRestoreDrillCompleted: boolean;
  readonly railwayPitr: boolean;
  readonly railwayVolumeBackups: boolean;
}): boolean {
  return (
    input.railwayVolumeBackups &&
    input.railwayPitr &&
    input.externalEncryptedDump &&
    input.firstRestoreDrillCompleted
  );
}
