import { describe, expect, it, vi } from "vitest";

import { ProviderUnavailableError } from "./errors.js";
import { createGoogleWeatherAdapter } from "./weather.js";
import { createFuelPriceAdapter, unavailableFuelPrice } from "./fuel.js";

describe("optional weather and fuel adapters", () => {
  it("omits weather and reports fuel as unavailable without live providers", async () => {
    await expect(
      createGoogleWeatherAdapter({}).observe({ latitude: 41.9, longitude: 12.5 }),
    ).rejects.toBeInstanceOf(ProviderUnavailableError);
    await expect(
      createFuelPriceAdapter({}).observe({ latitude: -18.9, longitude: -48.2 }),
    ).rejects.toBeInstanceOf(ProviderUnavailableError);
    expect(unavailableFuelPrice()).toEqual({ available: false, label: "Price unavailable" });
  });

  it("reads the nearest Google fuel price with amount, type, timestamp, and source", async () => {
    const fetchJson = vi.fn().mockResolvedValue({
      places: [
        {
          fuelPrices: [
            {
              price: { currencyCode: "BRL", nanos: 490_000_000, units: "5" },
              type: "REGULAR_UNLEADED",
              updateTime: "2026-08-20T12:00:00Z",
            },
          ],
        },
      ],
    });
    const observation = await createFuelPriceAdapter({ apiKey: "maps-test", fetchJson }).observe({
      latitude: -18.9,
      longitude: -48.2,
    });

    expect(fetchJson).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ includedTypes: ["gas_station"], maxResultCount: 1 }),
        headers: expect.objectContaining({
          "x-goog-fieldmask": "places.fuelPrices",
        }),
      }),
    );
    expect(observation).toMatchObject({
      available: true,
      label: "BRL 5.49 · Regular unleaded",
      observedAt: new Date("2026-08-20T12:00:00.000Z"),
      source: { provider: "GOOGLE_PLACES" },
    });
  });
});
