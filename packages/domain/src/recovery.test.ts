import { describe, expect, it } from "vitest";

import {
  BACKUP_RETENTION,
  RECOVERY_RPO_MINUTES,
  RECOVERY_RTO_HOURS,
  RESTORE_INTEGRITY_ENTITIES,
  assertDestructiveMigrationRecoveryPoint,
  assertRestoreTargetsSibling,
  backupIsVerified,
  productionDurabilityReady,
  selectArtifactsToKeep,
} from "./recovery.js";

describe("Closed Alpha recovery objectives", () => {
  it("encodes RPO, RTO, and logical retention", () => {
    expect(RECOVERY_RPO_MINUTES).toBe(15);
    expect(RECOVERY_RTO_HOURS).toBe(4);
    expect(BACKUP_RETENTION).toEqual({ dailyDays: 14, weeklyWeeks: 8, monthlyMonths: 6 });
  });

  it("requires Users, guests, participants, trips, history, bookings, proposals, jobs, routes, and authorization to survive restore", () => {
    expect(RESTORE_INTEGRITY_ENTITIES).toEqual([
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
    ]);
  });

  it("refuses restore onto the only source database", () => {
    expect(() =>
      assertRestoreTargetsSibling({ sourceDatabase: "ambla", targetDatabase: "ambla" }),
    ).toThrow(/sibling/i);
    expect(() =>
      assertRestoreTargetsSibling({ sourceDatabase: "ambla", targetDatabase: "ambla_recovery" }),
    ).not.toThrow();
  });

  it("does not treat a dump as verified until restore succeeds", () => {
    expect(backupIsVerified({ restoreSucceeded: false })).toBe(false);
    expect(backupIsVerified({ restoreSucceeded: true })).toBe(true);
  });

  it("keeps daily 14 / weekly 8 / monthly 6 artifacts", () => {
    const now = new Date("2026-08-21T12:00:00.000Z");
    const artifacts = [
      { createdAt: new Date("2026-08-20T12:00:00.000Z"), id: "d1" },
      { createdAt: new Date("2026-08-07T12:00:00.000Z"), id: "w1" },
      { createdAt: new Date("2026-07-01T12:00:00.000Z"), id: "m1" },
      { createdAt: new Date("2025-01-01T12:00:00.000Z"), id: "expired" },
    ];
    expect([...selectArtifactsToKeep(artifacts, now)].sort()).toEqual(["d1", "m1", "w1"]);
  });

  it("blocks destructive migrations without a sibling-verified recovery point", () => {
    expect(() =>
      assertDestructiveMigrationRecoveryPoint({
        sql: "ALTER TABLE trips DROP COLUMN name;",
        verifiedRestore: null,
      }),
    ).toThrow(/recovery point/i);
    expect(() =>
      assertDestructiveMigrationRecoveryPoint({
        sql: "ALTER TABLE trips DROP COLUMN name;",
        verifiedRestore: {
          artifactId: "dump-1",
          at: new Date("2026-08-21T10:00:00.000Z"),
          restoredInto: "sibling",
        },
      }),
    ).not.toThrow();
    expect(() =>
      assertDestructiveMigrationRecoveryPoint({
        sql: "CREATE INDEX trips_name_idx ON trips (name);",
        verifiedRestore: null,
      }),
    ).not.toThrow();
  });

  it("keeps production durability unready until the human restore drill is evidenced", () => {
    expect(
      productionDurabilityReady({
        externalEncryptedDump: false,
        firstRestoreDrillCompleted: false,
        railwayPitr: false,
        railwayVolumeBackups: false,
      }),
    ).toBe(false);
    expect(
      productionDurabilityReady({
        externalEncryptedDump: true,
        firstRestoreDrillCompleted: true,
        railwayPitr: true,
        railwayVolumeBackups: true,
      }),
    ).toBe(true);
  });
});
