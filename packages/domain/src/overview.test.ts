import { describe, expect, it } from "vitest";

import { createBooking, createBookingComponent } from "./booking.js";
import { createInboxEntry } from "./inbox.js";
import { dayHasIncompletenessWarning, projectTripOverview } from "./overview.js";
import { createOwnerParticipant } from "./participant.js";
import { createTripDay } from "./trip-day.js";
import { createTripDestination } from "./trip-destination.js";
import { createTripItem } from "./trip-item.js";
import { openPrivateTrip } from "./trip.js";

const at = new Date("2026-08-20T12:00:00.000Z");

describe("trip overview projection", () => {
  it("points at inbox review first and never warns because a day has Free Time", () => {
    const trip = openPrivateTrip({
      createdAt: at,
      defaultCurrency: "EUR",
      id: "trip-1",
      name: "Lisbon together",
      ownerParticipantId: "owner-1",
    });
    const owner = createOwnerParticipant({
      displayName: "Ana",
      id: "owner-1",
      joinedAt: at,
      tripId: trip.id,
      userId: "user-ana",
    });
    const day = createTripDay({ id: "day-1", ordinal: 1, title: "Arrival", tripId: trip.id });
    const free = createTripItem({
      createdAt: at,
      createdByParticipantId: owner.id,
      dayId: day.id,
      durationMinutes: 120,
      id: "free-1",
      position: 0,
      title: "Free afternoon",
      tripId: trip.id,
      type: "FREE_TIME",
    });
    const inbox = createInboxEntry({
      contentType: "TEXT",
      createdAt: at,
      createdByParticipantId: owner.id,
      id: "inbox-1",
      rawContent: "Paste this later",
      tripId: trip.id,
    });
    const overview = projectTripOverview({
      bookings: [],
      days: [day],
      destinations: [
        createTripDestination({ id: "dest-1", name: "Lisbon", order: 1, tripId: trip.id }),
      ],
      inbox: [inbox],
      items: [free],
      participants: [owner],
      trip,
    });
    expect(overview.nextAction.label).toBe("Review inbox");
    expect(overview.signals.some((signal) => signal.kind === "inbox")).toBe(true);
    expect(dayHasIncompletenessWarning({ dayId: day.id, items: [free] })).toBe(false);
    expect(overview.signals.some((signal) => /incomplete/i.test(signal.detail))).toBe(false);
  });

  it("summarizes confirmed booking cost without inventing a productivity score", () => {
    const trip = openPrivateTrip({
      createdAt: at,
      defaultCurrency: "EUR",
      id: "trip-1",
      name: "Rome",
      ownerParticipantId: "owner-1",
    });
    const owner = createOwnerParticipant({
      displayName: "Ana",
      id: "owner-1",
      joinedAt: at,
      tripId: trip.id,
      userId: "user-ana",
    });
    const booking = createBooking({
      components: [createBookingComponent({ id: "comp-1", type: "STAY" })],
      createdAt: at,
      createdByParticipantId: owner.id,
      id: "booking-1",
      provider: "Hotel",
      status: "CONFIRMED",
      totalPrice: { amount: "120.00", currency: "EUR" },
      tripId: trip.id,
      type: "LODGING",
    });
    const overview = projectTripOverview({
      bookings: [booking],
      days: [],
      destinations: [],
      inbox: [],
      items: [],
      participants: [owner],
      trip,
    });
    expect(overview.costLines).toEqual([
      { amount: "120.00", currency: "EUR", label: "Hotel · Confirmed" },
    ]);
    expect(overview.participantNames).toEqual(["Ana"]);
    expect(JSON.stringify(overview)).not.toMatch(/score|complet|efficiency/i);
  });
});
