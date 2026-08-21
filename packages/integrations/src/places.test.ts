import { describe, expect, it, vi } from "vitest";

import { ProviderUnavailableError } from "./errors.js";
import {
  PLACES_DETAILS_FIELD_MASK,
  PLACES_ENRICHMENT_FIELD_MASK,
  PLACES_SEARCH_FIELD_MASK,
  createFixturePlacesAdapter,
  createGooglePlacesAdapter,
  PLACES_ALONG_ROUTE_FIELD_MASK,
} from "./places.js";

describe("Google Places adapter", () => {
  it("normalizes search results with a minimal field mask and skips deep enrichment", async () => {
    const fetchJson = vi.fn().mockResolvedValue({
      places: [
        {
          displayName: { text: "Colosseum" },
          formattedAddress: "Piazza del Colosseo, Rome",
          id: "ChIJcolosseum",
          location: { latitude: 41.8902, longitude: 12.4922 },
          primaryType: "tourist_attraction",
        },
      ],
    });
    const adapter = createGooglePlacesAdapter({
      apiKey: "test-places-key-not-for-production",
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      fetchJson,
    });

    const results = await adapter.searchText("Colosseum Rome");

    expect(fetchJson).toHaveBeenCalledWith(
      expect.objectContaining({
        headers: expect.objectContaining({ "X-Goog-FieldMask": PLACES_SEARCH_FIELD_MASK }),
      }),
    );
    expect(PLACES_SEARCH_FIELD_MASK).not.toMatch(/openingHours|priceLevel|rating|restroom/);
    expect(PLACES_DETAILS_FIELD_MASK).not.toMatch(/openingHours|priceLevel|rating/);
    expect(PLACES_ENRICHMENT_FIELD_MASK).toMatch(/priceLevel|rating/);
    expect(results[0]).toMatchObject({
      externalId: "ChIJcolosseum",
      name: "Colosseum",
      provider: "GOOGLE",
    });
  });

  it("fails closed to the manual path when Places is unconfigured or times out", async () => {
    const missing = createGooglePlacesAdapter({});
    await expect(missing.searchText("Rome")).rejects.toBeInstanceOf(ProviderUnavailableError);

    const fixture = createFixturePlacesAdapter([
      {
        confidence: "TRUSTED_SOURCE",
        externalId: "ChIJalfama",
        name: "Alfama",
        provider: "GOOGLE",
        source: {
          observedAt: new Date("2026-08-20T12:00:00.000Z"),
          provider: "GOOGLE",
          sourceType: "OFFICIAL_PROVIDER",
        },
      },
    ]);
    expect(await fixture.searchText("alf")).toHaveLength(1);
  });

  it("searches with the Routes polyline and derives ahead/detour timing from routing summaries", async () => {
    const fetchJson = vi.fn().mockResolvedValue({
      places: [
        {
          displayName: { text: "Coffee ahead" },
          id: "coffee-1",
          location: { latitude: 38.8, longitude: -9.2 },
          primaryType: "cafe",
        },
      ],
      routingSummaries: [{ legs: [{ duration: "1800s" }, { duration: "2400s" }] }],
    });
    const adapter = createGooglePlacesAdapter({
      apiKey: "test-places-key-not-for-production",
      fetchJson,
    });

    const results = await adapter.searchAlongRoute?.({
      categories: ["COFFEE"],
      destination: { latitude: 39, longitude: -9.3 },
      encodedPolyline: "encoded-route",
      origin: { latitude: 38.7, longitude: -9.1 },
      routeDurationMinutes: 60,
    });

    expect(fetchJson).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          searchAlongRouteParameters: { polyline: { encodedPolyline: "encoded-route" } },
          textQuery: "coffee",
        }),
        headers: expect.objectContaining({ "X-Goog-FieldMask": PLACES_ALONG_ROUTE_FIELD_MASK }),
      }),
    );
    expect(results?.[0]).toMatchObject({
      detourMinutes: 10,
      externalId: "coffee-1",
      minutesAhead: 30,
      name: "Coffee ahead",
    });
  });
});
