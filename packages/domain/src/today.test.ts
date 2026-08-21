import { describe, expect, it } from "vitest";

import { createBooking, createBookingComponent } from "./booking.js";
import { createPlace } from "./place.js";
import { createTripDay } from "./trip-day.js";
import { createTripItem, transitionTripItemStatus } from "./trip-item.js";
import { applyRouteEstimate, createTravelLeg } from "./travel-leg.js";
import { openPrivateTrip } from "./trip.js";
import { isSafeDirectionsUrl, projectToday } from "./today.js";

const at = new Date("2026-08-20T12:00:00.000Z");
const ownerId = "owner-1";

function romeTrip() {
  return openPrivateTrip({
    createdAt: at,
    defaultCurrency: "EUR",
    endDate: "2026-08-22",
    id: "trip-1",
    name: "Rome",
    ownerParticipantId: ownerId,
    startDate: "2026-08-20",
  });
}

function day() {
  return createTripDay({
    date: "2026-08-20",
    id: "day-1",
    ordinal: 1,
    title: "Centro",
    tripId: "trip-1",
  });
}

function item(
  input: Omit<
    Parameters<typeof createTripItem>[0],
    "createdAt" | "createdByParticipantId" | "tripId"
  >,
) {
  return createTripItem({
    createdAt: at,
    createdByParticipantId: ownerId,
    tripId: "trip-1",
    ...input,
  });
}

describe("today projection", () => {
  it("orders Now, Next, important change and rest without completing from the clock", () => {
    const colosseum = item({
      dayId: "day-1",
      endTime: "12:00",
      id: "item-colosseum",
      placeId: "place-colosseum",
      position: 0,
      startTime: "10:00",
      title: "Colosseum",
      type: "PLACE",
    });
    const pantheon = item({
      dayId: "day-1",
      id: "item-pantheon",
      position: 1,
      startTime: "15:30",
      title: "Pantheon",
      type: "PLACE",
    });
    const dinner = item({
      dayId: "day-1",
      id: "item-dinner",
      placeId: "place-roscioli",
      position: 2,
      startTime: "19:30",
      title: "Roscioli",
      type: "RESTAURANT",
    });
    const skipped = transitionTripItemStatus(
      item({
        dayId: "day-1",
        id: "item-skipped",
        position: 3,
        startTime: "21:30",
        title: "Night walk",
        type: "CUSTOM",
      }),
      "SKIPPED",
      at,
    );
    const places = [
      createPlace({
        address: "Piazza del Colosseo, Rome",
        id: "place-colosseum",
        latitude: 41.8902,
        longitude: 12.4922,
        name: "Colosseum",
        timezone: "Europe/Rome",
      }),
      createPlace({
        address: "Via dei Giubbonari, Rome",
        id: "place-roscioli",
        latitude: 41.8942,
        longitude: 12.4746,
        name: "Roscioli",
        timezone: "Europe/Rome",
      }),
    ];
    const booking = createBooking({
      components: [
        createBookingComponent({
          id: "comp-1",
          tripItemId: dinner.id,
          type: "OTHER",
        }),
      ],
      createdAt: at,
      createdByParticipantId: ownerId,
      id: "booking-1",
      status: "CONFIRMED",
      tripId: "trip-1",
      type: "RESTAURANT",
    });
    const travel = applyRouteEstimate(
      createTravelLeg({
        createdByParticipantId: ownerId,
        destinationItemId: dinner.id,
        id: "leg-1",
        originItemId: pantheon.id,
        tripId: "trip-1",
      }),
      {
        confidence: "ESTIMATED",
        distanceMeters: 1800,
        durationSeconds: 22 * 60,
        live: false,
        source: {
          isOfficial: false,
          observedAt: at,
          provider: "MANUAL",
          sourceType: "USER",
        },
      },
    );

    const duringVisit = projectToday({
      bookings: [booking],
      days: [day()],
      items: [colosseum, pantheon, dinner, skipped],
      now: new Date("2026-08-20T09:15:00.000Z"),
      places,
      presentedProposals: [
        {
          detail: "2 later plans may be affected.",
          href: "/trips/trip-1/itinerary",
          title: "Your train is delayed by 45 min.",
        },
      ],
      travelLegs: [travel],
      trip: romeTrip(),
    });

    expect(duringVisit.phase).toBe("ACTIVE");
    expect(duringVisit.civilDate).toBe("2026-08-20");
    expect(duringVisit.now.kind).toBe("item");
    expect(duringVisit.now.title).toBe("Colosseum");
    expect(duringVisit.now.timeLabel).toBe("10:00–12:00");
    expect(duringVisit.now.directions?.googleMapsUrl).toMatch(
      /^https:\/\/www\.google\.com\/maps\//,
    );
    expect(duringVisit.next?.title).toBe("Pantheon");
    expect(duringVisit.importantChange?.title).toContain("delayed");
    expect(duringVisit.restOfDay.map((entry) => entry.title)).toEqual(["Roscioli", "Night walk"]);
    expect(duringVisit.restOfDay[1]?.skipped).toBe(true);
    expect(duringVisit.now.status).toBe("PLANNED");

    const afterWindow = projectToday({
      bookings: [booking],
      days: [day()],
      items: [colosseum, pantheon, dinner, skipped],
      now: new Date("2026-08-20T11:30:00.000Z"),
      places,
      travelLegs: [travel],
      trip: romeTrip(),
    });
    expect(afterWindow.now.kind).toBe("free_time");
    expect(afterWindow.now.title).toBe("Free time");
    expect(afterWindow.now.timeLabel).toBe("until 15:30");
    expect(afterWindow.next?.title).toBe("Pantheon");
    expect(afterWindow.restOfDay.some((entry) => entry.title === "Colosseum")).toBe(true);
    expect(afterWindow.restOfDay.find((entry) => entry.title === "Colosseum")?.status).toBe(
      "PLANNED",
    );

    const beforeDinner = projectToday({
      bookings: [booking],
      days: [day()],
      items: [colosseum, pantheon, dinner, skipped],
      now: new Date("2026-08-20T16:00:00.000Z"),
      places,
      travelLegs: [travel],
      trip: romeTrip(),
    });
    expect(beforeDinner.next?.title).toBe("Roscioli");
    expect(beforeDinner.next?.bookingLabel).toBe("Booking confirmed");
    expect(beforeDinner.next?.travelLabel).toBe("~22 min travel");
    expect(beforeDinner.next?.leaveAroundLabel).toBe("Leave around 18:53");
    expect(isSafeDirectionsUrl(beforeDinner.next?.directions?.googleMapsUrl ?? "")).toBe(true);
    expect(isSafeDirectionsUrl(beforeDinner.next?.directions?.appleMapsUrl ?? "")).toBe(true);
  });

  it("keeps Today useful without Ambla, Maps keys or location, and never infers completed", () => {
    const completed = transitionTripItemStatus(
      item({
        dayId: "day-1",
        endTime: "11:00",
        id: "item-done",
        position: 0,
        startTime: "09:00",
        title: "Coffee",
        type: "ACTIVITY",
      }),
      "COMPLETED",
      at,
    );
    const later = item({
      dayId: "day-1",
      id: "item-later",
      position: 1,
      startTime: "18:00",
      title: "Evening walk",
      type: "CUSTOM",
    });
    const projection = projectToday({
      bookings: [],
      days: [day()],
      items: [completed, later],
      now: new Date("2026-08-20T09:30:00.000Z"),
      places: [],
      trip: romeTrip(),
    });
    expect(projection.now.kind).toBe("free_time");
    expect(projection.now.directions).toBeUndefined();
    expect(projection.next?.title).toBe("Evening walk");
    expect(projection.restOfDay.find((entry) => entry.title === "Coffee")?.reduced).toBe(true);
    expect(projection.providersAvailable).toEqual({ ambla: false, location: false, maps: false });
  });

  it("uses destination timezone so Now follows local civil time, not UTC", () => {
    const lateUtc = new Date("2026-08-20T22:30:00.000Z");
    const projection = projectToday({
      bookings: [],
      days: [
        createTripDay({
          date: "2026-08-21",
          id: "day-2",
          ordinal: 2,
          title: "Friday",
          tripId: "trip-1",
        }),
      ],
      items: [
        item({
          dayId: "day-2",
          id: "item-breakfast",
          position: 0,
          startTime: "08:00",
          title: "Breakfast",
          type: "RESTAURANT",
        }),
      ],
      now: lateUtc,
      places: [
        createPlace({
          id: "place-rome",
          name: "Rome",
          timezone: "Europe/Rome",
        }),
      ],
      timeZone: "Europe/Rome",
      trip: romeTrip(),
    });
    expect(projection.civilDate).toBe("2026-08-21");
    expect(projection.clockTime).toBe("00:30");
    expect(projection.now.kind).toBe("free_time");
    expect(projection.next?.title).toBe("Breakfast");
  });

  it("rejects Directions URLs that are not https maps destinations", () => {
    expect(isSafeDirectionsUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeDirectionsUrl("http://www.google.com/maps/dir/?api=1&destination=Rome")).toBe(
      false,
    );
    expect(isSafeDirectionsUrl("https://evil.example/maps/dir/?api=1&destination=Rome")).toBe(
      false,
    );
    expect(
      isSafeDirectionsUrl("https://user:pass@www.google.com/maps/dir/?api=1&destination=Rome"),
    ).toBe(false);
    expect(isSafeDirectionsUrl("https://www.google.com/maps/dir/?api=1&destination=Rome")).toBe(
      true,
    );
    expect(isSafeDirectionsUrl("https://maps.apple.com/?daddr=Rome")).toBe(true);
  });
});
