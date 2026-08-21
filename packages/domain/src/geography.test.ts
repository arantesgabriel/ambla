import { describe, expect, it } from "vitest";

import { InvalidPlaceError, InvalidTravelLegError } from "./errors.js";
import { createPlace, createPlaceCandidate, placeFromCandidate } from "./place.js";
import { evidenceLabel } from "./provenance.js";
import { createTripItem } from "./trip-item.js";
import {
  applyRouteEstimate,
  attachFxQuote,
  attachOriginalCost,
  createTravelLeg,
  dropLivePrecision,
  transitionTravelLegState,
  travelEstimateCopy,
} from "./travel-leg.js";
import { projectTimeline } from "./timeline.js";
import { createTripDay } from "./trip-day.js";

const now = new Date("2026-08-20T12:00:00.000Z");

describe("places", () => {
  it("keeps Place identity separate from a TripItem schedule", () => {
    const candidate = createPlaceCandidate({
      category: "tourist_attraction",
      externalId: "ChIJcolosseum",
      latitude: 41.8902,
      longitude: 12.4922,
      name: "Colosseum",
      observedAt: now,
    });
    const place = placeFromCandidate("place-1", candidate, "Europe/Rome");
    const item = createTripItem({
      createdAt: now,
      createdByParticipantId: "p-1",
      dayId: "day-1",
      id: "item-1",
      placeId: place.id,
      position: 0,
      startTime: "10:30",
      title: "Visit Colosseum Tuesday 10:30",
      tripId: "trip-1",
      type: "PLACE",
    });

    expect(place.name).toBe("Colosseum");
    expect(place.externalReferences[0]).toMatchObject({
      externalId: "ChIJcolosseum",
      provider: "GOOGLE",
    });
    expect(item.title).not.toBe(place.name);
    expect(item.placeId).toBe(place.id);
    expect(candidate.source.sourceType).toBe("OFFICIAL_PROVIDER");
  });

  it("rejects provider coordinates that are not a point", () => {
    expect(() => createPlace({ id: "p", latitude: 91, longitude: 12, name: "Bad" })).toThrow(
      InvalidPlaceError,
    );
  });
});

describe("travel legs", () => {
  it("moves PLANNING → READY when a route estimate arrives and never treats FX as original money", () => {
    const leg = createTravelLeg({
      createdByParticipantId: "p-1",
      destinationItemId: "item-2",
      id: "leg-1",
      originItemId: "item-1",
      tripId: "trip-1",
    });
    const estimated = applyRouteEstimate(leg, {
      confidence: "ESTIMATED",
      distanceMeters: 4200,
      durationSeconds: 720,
      live: true,
      source: {
        observedAt: now,
        provider: "GOOGLE_ROUTES",
        sourceType: "OFFICIAL_PROVIDER",
      },
    });
    const withCost = attachOriginalCost(estimated, { amount: "12.50", currency: "EUR" });
    const withFx = attachFxQuote(withCost, {
      amount: "13.80",
      currency: "USD",
      observedAt: now,
      source: "ECB",
    });
    const stale = dropLivePrecision(withFx);

    expect(estimated.state).toBe("READY");
    expect(transitionTravelLegState(estimated, "ACTIVE").state).toBe("ACTIVE");
    expect(() => transitionTravelLegState(estimated, "ARRIVED")).toThrow(InvalidTravelLegError);
    expect(withFx.originalCost).toEqual({ amount: "12.50", currency: "EUR" });
    expect(withFx.fxQuote?.source).toBe("ECB");
    expect(travelEstimateCopy(stale).provenanceLabel).toBe("Saved estimate");
    expect(evidenceLabel("ESTIMATED")).toBe("Estimated");
  });

  it("projects a travel row between consecutive stops without becoming a TripItem", () => {
    const day = createTripDay({ id: "day-1", ordinal: 1, tripId: "trip-1" });
    const first = createTripItem({
      createdAt: now,
      createdByParticipantId: "p-1",
      dayId: "day-1",
      id: "item-1",
      position: 0,
      title: "Alfama",
      tripId: "trip-1",
      type: "PLACE",
    });
    const second = createTripItem({
      createdAt: now,
      createdByParticipantId: "p-1",
      dayId: "day-1",
      id: "item-2",
      position: 1,
      title: "Belém",
      tripId: "trip-1",
      type: "PLACE",
    });
    const leg = applyRouteEstimate(
      createTravelLeg({
        createdByParticipantId: "p-1",
        destinationItemId: second.id,
        id: "leg-1",
        originItemId: first.id,
        startDayId: day.id,
        tripId: "trip-1",
      }),
      {
        confidence: "ESTIMATED",
        distanceMeters: 8000,
        durationSeconds: 1200,
        live: true,
        source: { observedAt: now, provider: "GOOGLE_ROUTES", sourceType: "OFFICIAL_PROVIDER" },
      },
    );
    const timeline = projectTimeline({
      days: [day],
      destinations: [],
      items: [first, second],
      travelLegs: [leg],
    });

    expect(timeline.rows.map((row) => row.kind)).toEqual(["day", "item", "travel", "item"]);
    expect(timeline.rows[2]).toMatchObject({
      kind: "travel",
      provenanceLabel: "Estimated",
      title: "Travel",
    });
  });
});
