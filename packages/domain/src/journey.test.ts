import { describe, expect, it } from "vitest";

import { createFlexibilityProfile } from "./flexibility.js";
import {
  createRoadJourneyProfile,
  createRoutePlan,
  createRouteStop,
  isRouteAnchor,
  projectJourney,
  replanRoutePlan,
  selectActiveRoutePlan,
} from "./journey.js";
import { createTravelLeg } from "./travel-leg.js";

const at = new Date("2026-08-20T12:00:00.000Z");

function leg() {
  return createTravelLeg({
    createdByParticipantId: "owner-1",
    destinationItemId: "item-sp",
    id: "leg-1",
    originItemId: "item-udi",
    plannedDeparture: "06:00",
    tripId: "trip-1",
  });
}

function stop(
  input: Partial<Parameters<typeof createRouteStop>[0]> &
    Pick<Parameters<typeof createRouteStop>[0], "id" | "title">,
) {
  return createRouteStop({
    position: 0,
    purposes: ["CUSTOM"],
    travelLegId: "leg-1",
    ...input,
  });
}

describe("road journey plan", () => {
  it("keeps driving time, journey time and arrival as distinct values", () => {
    const origin = stop({ id: "stop-udi", position: 0, title: "Uberlândia" });
    const pickup = stop({
      flexibilityProfile: createFlexibilityProfile({ place: "FIXED", startTime: "FIXED" }),
      id: "stop-pickup",
      plannedDurationMinutes: 15,
      plannedWindow: "13:00",
      position: 1,
      purposes: ["PICKUP"],
      title: "Pick up Ana",
    });
    const destination = stop({ id: "stop-sp", position: 2, title: "São Paulo" });
    const plan = createRoutePlan({
      createdAt: at,
      distanceMeters: 590_000,
      drivingDurationSeconds: 27_000,
      estimatedDeparture: "06:00",
      estimatedJourneyDurationSeconds: 32_400,
      id: "plan-1",
      source: "GOOGLE_ROUTES",
      travelLegId: "leg-1",
      version: 1,
    });
    const journey = projectJourney({
      destinationTitle: "São Paulo",
      originTitle: "Uberlândia",
      plan,
      profile: createRoadJourneyProfile({ travelLegId: "leg-1" }),
      stops: [origin, pickup, destination],
      travelLeg: { ...leg(), state: "ACTIVE" },
    });
    expect(journey.drivingTimeLabel).toBe("~7h30 driving");
    expect(journey.journeyTimeLabel).toBe("~9h journey");
    expect(journey.arrivalLabel).toBe("Arrive ~15:00");
    expect(journey.drivingTimeLabel).not.toBe(journey.journeyTimeLabel);
    expect(journey.anchor?.title).toBe("Pick up Ana");
    expect(journey.anchor?.protected).toBe(true);
    expect(journey.nextStop?.title).toBe("Pick up Ana");
  });

  it("uses safe defaults for stop, detour, night driving and interesting-stop preferences", () => {
    const profile = createRoadJourneyProfile({ travelLegId: "leg-1" });
    expect(profile.stopPreference).toBe("BALANCED");
    expect(profile.detourTolerance).toBe("MODERATE");
    expect(profile.nightDrivingPreference).toBe("AVOID");
    expect(profile.interestingStopsPreference).toBe("OCCASIONAL");
    expect(profile.vehicleContext.energyType).toBe("UNKNOWN");
  });

  it("treats a fixed pickup as a protected anchor", () => {
    const pickup = stop({
      flexibilityProfile: createFlexibilityProfile({ place: "FIXED", startTime: "FIXED" }),
      id: "stop-pickup",
      plannedWindow: "13:00",
      position: 1,
      purposes: ["PICKUP"],
      title: "Pick up Ana",
    });
    expect(isRouteAnchor(pickup)).toBe(true);
    expect(isRouteAnchor(stop({ id: "stop-fuel", purposes: ["FUEL"], title: "Fuel" }))).toBe(false);
  });

  it("creates a new RoutePlan version on replan without overwriting the previous", () => {
    const first = createRoutePlan({
      createdAt: at,
      distanceMeters: 590_000,
      drivingDurationSeconds: 27_000,
      estimatedArrival: "15:00",
      estimatedDeparture: "06:00",
      estimatedJourneyDurationSeconds: 32_400,
      id: "plan-1",
      source: "GOOGLE_ROUTES",
      travelLegId: "leg-1",
      version: 1,
    });
    const { next, previous } = replanRoutePlan({
      createdAt: new Date("2026-08-20T13:00:00.000Z"),
      current: first,
      drivingDurationSeconds: 28_800,
      estimatedArrival: "16:00",
      estimatedJourneyDurationSeconds: 34_200,
      id: "plan-2",
    });
    expect(previous.id).toBe("plan-1");
    expect(previous.active).toBe(false);
    expect(previous.version).toBe(1);
    expect(previous.drivingDurationSeconds).toBe(27_000);
    expect(next.active).toBe(true);
    expect(next.version).toBe(2);
    expect(next.drivingDurationSeconds).toBe(28_800);
    expect(selectActiveRoutePlan([previous, next])?.id).toBe("plan-2");
  });

  it("still projects current route essentials when live routing is unavailable", () => {
    const plan = createRoutePlan({
      createdAt: at,
      distanceMeters: 590_000,
      drivingDurationSeconds: 27_000,
      estimatedArrival: "15:00",
      estimatedDeparture: "06:00",
      estimatedJourneyDurationSeconds: 32_400,
      id: "plan-1",
      source: "SAVED",
      travelLegId: "leg-1",
      version: 1,
    });
    const journey = projectJourney({
      destinationTitle: "São Paulo",
      originTitle: "Uberlândia",
      plan,
      profile: createRoadJourneyProfile({ travelLegId: "leg-1" }),
      providersAvailable: { routes: false },
      stops: [
        stop({ id: "stop-udi", title: "Uberlândia" }),
        stop({ id: "stop-sp", position: 1, title: "São Paulo" }),
      ],
      travelLeg: leg(),
    });
    expect(journey.degraded).toBe(true);
    expect(journey.drivingTimeLabel).toBe("~7h30 driving");
    expect(journey.distanceLabel).toBe("590 km");
    expect(journey.nextStop?.title).toBe("São Paulo");
  });
});
