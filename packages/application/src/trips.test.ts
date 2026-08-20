import { OwnerInvariantError, type User } from "@ambla/domain";
import { describe, expect, it } from "vitest";

import { ForbiddenError } from "./errors.js";
import { MemoryTripWorkspace } from "./memory-trip-workspace.js";
import { createTripCommands } from "./trips.js";

const ana: User = {
  authUserId: "auth-ana",
  createdAt: new Date("2026-08-20T12:00:00.000Z"),
  displayName: "Ana",
  id: "user-ana",
};

const leo: User = {
  ...ana,
  authUserId: "auth-leo",
  displayName: "Leo",
  id: "user-leo",
};

function commands(workspace = new MemoryTripWorkspace()) {
  return {
    commands: createTripCommands({
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      workspace,
    }),
    workspace,
  };
}

describe("private trip workspace", () => {
  it("saves a draft as a private trip with exactly one active owner", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", destination: "Lisbon", name: "Lisbon together" },
      user: ana,
    });

    expect(trip.administrativeState).toBe("OPEN");
    expect(trip.startDate).toBeUndefined();
    const loaded = await trips.getTrip({ tripId: trip.id, user: ana });
    expect(loaded.participants).toHaveLength(1);
    expect(loaded.participants[0]).toMatchObject({ isOwner: true, state: "ACTIVE", userId: ana.id });
    expect(loaded.phase).toBe("PLANNING");
    expect(loaded.destinations[0]?.name).toBe("Lisbon");
  });

  it("lets the owner reopen the trip and forbids an outsider", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Kyoto" },
      user: ana,
    });
    const listed = await trips.listTrips({ user: ana });
    expect(listed[0]?.id).toBe(trip.id);
    await expect(trips.getTrip({ tripId: trip.id, user: leo })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("refuses leaving the only active owner", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Kyoto" },
      user: ana,
    });
    await expect(trips.leave({ tripId: trip.id, user: ana })).rejects.toBeInstanceOf(OwnerInvariantError);
  });
});

describe("manual itinerary commands", () => {
  it("creates Free Time, reorders without drag, skips history, and deletes from the plan", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Lisbon together" },
      user: ana,
    });
    const { day } = await trips.createDay({ title: "Day 1", tripId: trip.id, user: ana });
    const first = await trips.createItem({
      dayId: day.id,
      title: "Tram 28",
      tripId: trip.id,
      type: "ACTIVITY",
      user: ana,
    });
    const free = await trips.createItem({
      dayId: day.id,
      durationMinutes: 90,
      title: "Free afternoon",
      tripId: trip.id,
      type: "FREE_TIME",
      user: ana,
    });
    await trips.moveItem({ direction: "up", itemId: free.item.id, tripId: trip.id, user: ana });
    const skipped = await trips.skipItem({ itemId: first.item.id, tripId: trip.id, user: ana });
    const deleted = await trips.deleteItem({ itemId: free.item.id, tripId: trip.id, user: ana });
    const loaded = await trips.getTrip({ tripId: trip.id, user: ana });

    expect(skipped.item.status).toBe("SKIPPED");
    expect(loaded.items.find((item) => item.id === first.item.id)?.status).toBe("SKIPPED");
    expect(loaded.items.find((item) => item.id === free.item.id)?.deletedAt).toBeDefined();
    expect(loaded.timeline.rows.some((row) => row.kind === "item" && row.title === "Free afternoon")).toBe(
      false,
    );
    expect(loaded.timeline.rows.some((row) => row.kind === "item" && row.title === "Tram 28")).toBe(true);
    expect(deleted.trip.revision).toBeGreaterThan(trip.revision);
  });

  it("rejects a stale revision", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Lisbon together" },
      user: ana,
    });
    await trips.createDay({ tripId: trip.id, user: ana });
    await expect(trips.createDay({ expectedRevision: trip.revision, tripId: trip.id, user: ana })).rejects.toMatchObject(
      { name: "ConflictError" },
    );
  });
});
