import { describe, expect, expectTypeOf, it, vi } from "vitest";

import { createAmblaApiClient } from "./client.js";
import type { TripSummary } from "./index.js";

describe("generated AMBLA API client", () => {
  it("derives the request and response types from the route contract", async () => {
    const response: TripSummary = {
      administrativeState: "OPEN",
      defaultCurrency: "USD",
      id: "trip-1",
      name: "Rome",
      phase: "PLANNING",
      revision: 1,
      travelerCount: 1,
    };
    const fetchImplementation = vi.fn<typeof fetch>(async () => Response.json(response));
    const client = createAmblaApiClient({
      baseUrl: "https://api.ambla.test",
      fetchImplementation,
    });

    const created = await client.request("POST", "/v1/trips", {
      body: { name: "Rome" },
    });

    expectTypeOf(created).toEqualTypeOf<TripSummary>();
    expect(created).toEqual(response);
    const [url, init] = fetchImplementation.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://api.ambla.test/v1/trips");
    expect(init).toMatchObject({
      body: JSON.stringify({ name: "Rome" }),
      headers: { "content-type": "application/json" },
      method: "POST",
    });
  });

  it("substitutes encoded route parameters without exposing them as a request body", async () => {
    const fetchImplementation = vi.fn<typeof fetch>(async () => Response.json({ trips: [] }));
    const client = createAmblaApiClient({
      baseUrl: "https://api.ambla.test",
      fetchImplementation,
    });

    await client.request("GET", "/v1/trips/:tripId", {
      params: { tripId: "trip/with space" },
    });

    expect(String(fetchImplementation.mock.calls[0]?.[0])).toBe(
      "https://api.ambla.test/v1/trips/trip%2Fwith%20space",
    );
  });
});
