import { describe, expect, it } from "vitest";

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
});
