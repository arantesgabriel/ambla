import { describe, expect, it } from "vitest";

import { FEATURE_GATES, type ProviderCapability, type User } from "@ambla/domain";

import { MemoryProviderSpendStore, createProviderBudgetGate } from "./provider-budget.js";
import { MemoryTripWorkspace } from "./memory-trip-workspace.js";
import {
  createFixtureAlongRouteAdapter,
  createFixturePlacesAdapter,
  createFixtureRoutingAdapter,
} from "./provider-fixtures.test-support.js";
import { createTripCommands } from "./trips.js";

const ana: User = {
  authUserId: "auth-ana",
  createdAt: new Date("2026-08-20T12:00:00.000Z"),
  displayName: "Ana",
  id: "user-ana",
};

const august = new Date("2026-08-21T12:00:00.000Z");

describe("provider budget gate", () => {
  it("attributes spend by environment and month, then emits 70/85/95/100 actions", async () => {
    const store = new MemoryProviderSpendStore();
    const actions: string[] = [];
    const production = createProviderBudgetGate({
      clock: { now: () => august },
      environment: "production",
      limitUsd: "100.00",
      onAction: (event) => actions.push(event.action),
      store,
    });
    const development = createProviderBudgetGate({
      clock: { now: () => august },
      environment: "development",
      limitUsd: "100.00",
      store,
    });

    await development.record({
      capability: "places_search",
      estimatedCostUsd: "80.00",
      provider: "GOOGLE_PLACES",
      success: true,
    });
    expect((await production.snapshot()).action).toBe("none");

    await production.record({
      capability: "ambla_quick",
      estimatedCostUsd: "70.00",
      provider: "OPENROUTER",
      success: true,
    });
    expect((await production.snapshot()).action).toBe("alert");
    await production.record({
      capability: "routes",
      estimatedCostUsd: "15.00",
      provider: "GOOGLE_ROUTES",
      success: true,
    });
    expect((await production.snapshot()).action).toBe("review");
    await production.record({
      capability: "weather",
      estimatedCostUsd: "10.00",
      provider: "GOOGLE_WEATHER",
      success: true,
    });
    expect((await production.snapshot()).action).toBe("degrade");
    expect((await production.authorize("weather")).allowed).toBe(false);
    expect((await production.authorize("places_search")).allowed).toBe(true);
    await production.record({
      capability: "ambla_complex",
      estimatedCostUsd: "5.00",
      provider: "OPENROUTER",
      success: true,
    });
    expect((await production.snapshot()).action).toBe("block");
    expect((await production.authorize("places_search")).allowed).toBe(false);
    expect((await production.authorize("timeline")).allowed).toBe(true);
    expect(actions).toEqual(["alert", "review", "degrade", "block"]);
  });
});

describe("kill switches and provider degradation", () => {
  it("keeps saved Trip, Timeline, and collaboration usable when expensive gates are off", async () => {
    const workspace = new MemoryTripWorkspace();
    const trips = createTripCommands({
      clock: { now: () => august },
      enableAmblaComplex: false,
      enableFuelPriceEnrichment: false,
      enableSmartStopEnrichment: false,
      enableWeatherEnrichment: false,
      places: createFixturePlacesAdapter(),
      workspace,
    });
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "EUR", name: "Lisbon" },
      user: ana,
    });
    const { day } = await trips.createDay({ title: "Day 1", tripId: trip.id, user: ana });
    await trips.createItem({
      dayId: day.id,
      title: "Alfama",
      tripId: trip.id,
      type: "PLACE",
      user: ana,
    });
    const share = await trips.createShareLink({ tripId: trip.id, user: ana });
    const joined = await trips.joinTrip({ code: share.code, displayName: "Mia", ip: "10.0.0.1" });
    const loaded = await trips.getTrip({ tripId: trip.id, user: ana });
    const timeline = await trips.getTimeline({ tripId: trip.id, user: ana });
    const today = await trips.getToday({ tripId: trip.id, user: ana });
    const job = await trips.enqueueAmblaJob({ kind: "REVIEW", tripId: trip.id, user: ana });

    expect(joined.participant.state).toBe("ACTIVE");
    expect(loaded.timeline.rows.some((row) => row.kind === "item")).toBe(true);
    expect(timeline.rows.some((row) => row.title === "Alfama")).toBe(true);
    expect(today.weather).toBeUndefined();
    expect(job.status).toBe("FAILED");
    expect(job.retryGuidance).toMatch(/turned off/i);
  });

  it("omits weather, shows fuel as unavailable, and skips Smart Stop enrichment when gated", async () => {
    const trips = createTripCommands({
      clock: { now: () => august },
      enableFuelPriceEnrichment: true,
      enableSmartStopEnrichment: false,
      enableWeatherEnrichment: true,
      fuel: {
        async observe() {
          throw new Error("fuel boom");
        },
      },
      places: createFixtureAlongRouteAdapter([
        {
          category: "gas_station",
          confidence: "TRUSTED_SOURCE",
          detourMinutes: 4,
          externalId: "ChIJfuel",
          minutesAhead: 22,
          name: "Galp",
          provider: "GOOGLE",
          source: {
            observedAt: august,
            provider: "GOOGLE",
            sourceType: "OFFICIAL_PROVIDER",
          },
        },
      ]),
      routes: createFixtureRoutingAdapter({
        confidence: "ESTIMATED",
        distanceMeters: 12_000,
        durationSeconds: 900,
        live: true,
        source: {
          observedAt: august,
          provider: "GOOGLE_ROUTES",
          sourceType: "OFFICIAL_PROVIDER",
        },
      }),
      weather: {
        async observe() {
          throw new Error("weather boom");
        },
      },
      workspace: new MemoryTripWorkspace(),
    });
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "EUR", name: "Road" },
      user: ana,
    });
    const origin = await trips.createItem({
      placeCandidate: {
        confidence: "TRUSTED_SOURCE",
        externalId: "ChIJudi",
        latitude: -18.91,
        longitude: -48.27,
        name: "Uberlândia",
        provider: "GOOGLE",
        source: {
          observedAt: august,
          provider: "GOOGLE",
          sourceType: "OFFICIAL_PROVIDER",
        },
      },
      title: "Uberlândia",
      tripId: trip.id,
      type: "PLACE",
      user: ana,
    });
    const destination = await trips.createItem({
      placeCandidate: {
        confidence: "TRUSTED_SOURCE",
        externalId: "ChIJsp",
        latitude: -23.55,
        longitude: -46.63,
        name: "São Paulo",
        provider: "GOOGLE",
        source: {
          observedAt: august,
          provider: "GOOGLE",
          sourceType: "OFFICIAL_PROVIDER",
        },
      },
      title: "São Paulo",
      tripId: trip.id,
      type: "PLACE",
      user: ana,
    });
    const journey = await trips.createRoadJourney({
      activate: true,
      destinationItemId: destination.item.id,
      originItemId: origin.item.id,
      tripId: trip.id,
      user: ana,
    });
    const today = await trips.getToday({ tripId: trip.id, user: ana });
    const loaded = await trips.getJourney({ tripId: trip.id, user: ana });
    const stops = await trips.listSmartStops({
      travelLegId: journey.travelLegId,
      tripId: trip.id,
      user: ana,
    });

    expect(today.weather).toBeUndefined();
    expect(loaded.weather).toBeUndefined();
    expect(loaded.fuel).toEqual({ available: false, label: "Price unavailable" });
    expect(stops.candidates[0]?.rating).toBeUndefined();
    expect(stops.candidates[0]?.priceLevel).toBeUndefined();
  });

  it("blocks new expensive calls at 100% while Timeline refresh still works", async () => {
    const store = new MemoryProviderSpendStore();
    const budget = createProviderBudgetGate({
      clock: { now: () => august },
      environment: "production",
      gates: { [FEATURE_GATES.amblaComplex]: true },
      limitUsd: "10.00",
      store,
    });
    await budget.record({
      capability: "ambla_quick" satisfies ProviderCapability,
      estimatedCostUsd: "10.00",
      provider: "OPENROUTER",
      success: true,
    });
    const trips = createTripCommands({
      budget,
      clock: { now: () => august },
      places: createFixturePlacesAdapter([
        {
          confidence: "TRUSTED_SOURCE",
          externalId: "ChIJalfama",
          name: "Alfama",
          provider: "GOOGLE",
          source: {
            observedAt: august,
            provider: "GOOGLE",
            sourceType: "OFFICIAL_PROVIDER",
          },
        },
      ]),
      workspace: new MemoryTripWorkspace(),
    });
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "EUR", name: "Lisbon" },
      user: ana,
    });
    await trips.createItem({ title: "Miradouro", tripId: trip.id, type: "PLACE", user: ana });
    const search = await trips.searchPlaces({ query: "Alfama", tripId: trip.id, user: ana });
    const timeline = await trips.getTimeline({ tripId: trip.id, user: ana });

    expect(search.degraded).toBe(true);
    expect(search.detail).toMatch(/unavailable/i);
    expect(timeline.rows.some((row) => row.title === "Miradouro")).toBe(true);
  });
});
