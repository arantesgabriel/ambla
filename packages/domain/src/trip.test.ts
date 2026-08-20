import { describe, expect, it } from "vitest";

import { OwnerInvariantError } from "./errors.js";
import { projectHome } from "./home.js";
import {
  activeOwners,
  assertExactlyOneActiveOwner,
  createOwnerParticipant,
  leaveTrip,
  removeParticipant,
} from "./participant.js";
import { createTripDay } from "./trip-day.js";
import { createTripDestination } from "./trip-destination.js";
import {
  createTripItem,
  deleteTripItem,
  moveTripItem,
  sendTripItemToIdeas,
  skipTripItem,
} from "./trip-item.js";
import { projectTimeline } from "./timeline.js";
import { archiveTrip, cancelTrip, deriveTripPhase, openPrivateTrip } from "./trip.js";

const createdAt = new Date("2026-08-20T12:00:00.000Z");

function trip(overrides: Partial<Parameters<typeof openPrivateTrip>[0]> = {}) {
  return openPrivateTrip({
    createdAt,
    defaultCurrency: "USD",
    id: "trip-1",
    name: "Lisbon together",
    ownerParticipantId: "owner-1",
    ...overrides,
  });
}

describe("private trip", () => {
  it("treats an undated open trip as Planning, not Archived or Cancelled", () => {
    const undated = trip();
    expect(undated.administrativeState).toBe("OPEN");
    expect(undated.startDate).toBeUndefined();
    expect(deriveTripPhase(undated, "2026-08-20")).toBe("PLANNING");
  });

  it("derives Upcoming, Active and Past from dates without storing phase", () => {
    expect(
      deriveTripPhase(trip({ startDate: "2026-09-01", endDate: "2026-09-10" }), "2026-08-20"),
    ).toBe("UPCOMING");
    expect(
      deriveTripPhase(trip({ startDate: "2026-08-18", endDate: "2026-08-25" }), "2026-08-20"),
    ).toBe("ACTIVE");
    expect(
      deriveTripPhase(trip({ startDate: "2026-07-01", endDate: "2026-07-08" }), "2026-08-20"),
    ).toBe("PAST");
    expect(trip()).not.toHaveProperty("phase");
  });

  it("archives without cancelling", () => {
    const archived = archiveTrip(trip(), createdAt);
    expect(archived.administrativeState).toBe("ARCHIVED");
    expect(archived.archivedAt).toEqual(createdAt);
    expect(archived).not.toHaveProperty("cancelledAt");
    expect(cancelTrip(trip(), createdAt).administrativeState).toBe("CANCELLED");
  });
});

describe("trip owner", () => {
  it("creates exactly one active owner and refuses leaving that owner", () => {
    const owner = createOwnerParticipant({
      displayName: "Ana",
      id: "owner-1",
      joinedAt: createdAt,
      tripId: "trip-1",
      userId: "user-1",
    });
    expect(activeOwners([owner])).toHaveLength(1);
    expect(() => leaveTrip([owner], owner.id, createdAt)).toThrow(OwnerInvariantError);
    expect(() => removeParticipant([owner], owner.id, createdAt)).toThrow(OwnerInvariantError);
  });

  it("refuses a second active owner", () => {
    const first = createOwnerParticipant({
      displayName: "Ana",
      id: "owner-1",
      joinedAt: createdAt,
      tripId: "trip-1",
      userId: "user-1",
    });
    const second = createOwnerParticipant({
      displayName: "Leo",
      id: "owner-2",
      joinedAt: createdAt,
      tripId: "trip-1",
      userId: "user-2",
    });
    expect(() => assertExactlyOneActiveOwner([first, second])).toThrow(OwnerInvariantError);
  });
});

describe("home context", () => {
  it("prioritizes an active trip over planning without becoming a dashboard", () => {
    const planning = trip({ id: "planning" });
    const active = trip({ id: "active", startDate: "2026-08-18", endDate: "2026-08-25" });
    const home = projectHome([planning, active], "2026-08-20");
    expect(home.phase).toBe("ACTIVE");
    expect(home.trip?.id).toBe("active");
  });
});

describe("manual itinerary", () => {
  it("allows partially scheduled items and explicit Free Time", () => {
    const freeTime = createTripItem({
      createdAt,
      createdByParticipantId: "owner-1",
      dayId: "day-1",
      durationMinutes: 120,
      id: "item-free",
      position: 1,
      title: "Afternoon to wander",
      tripId: "trip-1",
      type: "FREE_TIME",
    });
    const idea = createTripItem({
      createdAt,
      createdByParticipantId: "owner-1",
      id: "item-idea",
      position: 0,
      title: "Miradouro",
      tripId: "trip-1",
      type: "PLACE",
    });

    expect(freeTime.type).toBe("FREE_TIME");
    expect(freeTime.startTime).toBeUndefined();
    expect(idea.status).toBe("IDEA");
    expect(idea.dayId).toBeUndefined();
  });

  it("keeps skipped items as history and removes deleted items from the active plan", () => {
    const item = createTripItem({
      createdAt,
      createdByParticipantId: "owner-1",
      dayId: "day-1",
      id: "item-1",
      position: 0,
      title: "Pastéis",
      tripId: "trip-1",
      type: "RESTAURANT",
    });
    const skipped = skipTripItem(item, createdAt);
    const deleted = deleteTripItem(item, createdAt);
    expect(skipped.status).toBe("SKIPPED");
    expect(skipped.deletedAt).toBeUndefined();
    expect(deleted.deletedAt).toEqual(createdAt);
    expect(deleted.status).toBe("PLANNED");
  });

  it("sends an item to Ideas and can move it onto a day without inventing times", () => {
    const planned = createTripItem({
      createdAt,
      createdByParticipantId: "owner-1",
      dayId: "day-1",
      id: "item-1",
      position: 0,
      startTime: "10:00",
      title: "Tram 28",
      tripId: "trip-1",
      type: "ACTIVITY",
    });
    const idea = sendTripItemToIdeas(planned, createdAt);
    expect(idea.status).toBe("IDEA");
    expect(idea.dayId).toBeUndefined();
    expect(idea.startTime).toBeUndefined();
    const moved = moveTripItem(idea, { dayId: "day-2", position: 2, updatedAt: createdAt });
    expect(moved.status).toBe("PLANNED");
    expect(moved.dayId).toBe("day-2");
    expect(moved.startTime).toBeUndefined();
  });
});

describe("timeline projection", () => {
  it("projects repeated destinations and undated days from current truth", () => {
    const saoPaulo = createTripDestination({
      id: "dest-1",
      name: "São Paulo",
      order: 1,
      tripId: "trip-1",
    });
    const paraty = createTripDestination({
      id: "dest-2",
      name: "Paraty",
      order: 2,
      tripId: "trip-1",
    });
    const saoPauloAgain = createTripDestination({
      id: "dest-3",
      name: "São Paulo",
      order: 3,
      tripId: "trip-1",
    });
    const days = [
      createTripDay({
        id: "day-1",
        ordinal: 1,
        primaryDestinationId: saoPaulo.id,
        tripId: "trip-1",
      }),
      createTripDay({ id: "day-2", ordinal: 2, primaryDestinationId: paraty.id, tripId: "trip-1" }),
      createTripDay({
        id: "day-3",
        ordinal: 3,
        primaryDestinationId: saoPauloAgain.id,
        tripId: "trip-1",
      }),
    ];
    const items = [
      createTripItem({
        createdAt,
        createdByParticipantId: "owner-1",
        dayId: "day-2",
        id: "item-1",
        position: 0,
        title: "Boat",
        tripId: "trip-1",
        type: "ACTIVITY",
      }),
      deleteTripItem(
        createTripItem({
          createdAt,
          createdByParticipantId: "owner-1",
          dayId: "day-2",
          id: "gone",
          position: 1,
          title: "Deleted lunch",
          tripId: "trip-1",
          type: "RESTAURANT",
        }),
        createdAt,
      ),
    ];

    const timeline = projectTimeline({
      days,
      destinations: [saoPaulo, paraty, saoPauloAgain],
      items,
    });
    expect(
      timeline.rows.filter((row) => row.kind === "day").map((row) => row.destinationName),
    ).toEqual(["São Paulo", "Paraty", "São Paulo"]);
    expect(timeline.rows.some((row) => row.kind === "item" && row.title === "Boat")).toBe(true);
    expect(timeline.rows.some((row) => row.kind === "item" && row.title === "Deleted lunch")).toBe(
      false,
    );
  });
});
