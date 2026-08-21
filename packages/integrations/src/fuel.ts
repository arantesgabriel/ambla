import { PROVIDER_FALLBACKS, createSourceReference, type SourceReference } from "@ambla/domain";

import { ProviderUnavailableError } from "./errors.js";

export interface FuelPriceObservation {
  readonly available: boolean;
  readonly label: string;
  readonly observedAt?: Date;
  readonly source?: SourceReference;
}

export interface FuelPriceProvider {
  observe(input: { latitude: number; longitude: number }): Promise<FuelPriceObservation>;
}

export function unavailableFuelPrice(): FuelPriceObservation {
  return { available: false, label: PROVIDER_FALLBACKS.fuel };
}

export function createFuelPriceAdapter(options: { enabled?: boolean } = {}): FuelPriceProvider {
  return {
    async observe() {
      if (!options.enabled) {
        throw new ProviderUnavailableError("Fuel", PROVIDER_FALLBACKS.fuel);
      }
      throw new ProviderUnavailableError("Fuel", PROVIDER_FALLBACKS.fuel);
    },
  };
}

export function createFixtureFuelAdapter(observation: FuelPriceObservation): FuelPriceProvider {
  return {
    async observe() {
      return observation;
    },
  };
}

export function observedFuelPrice(input: {
  label: string;
  observedAt: Date;
  provider?: string;
}): FuelPriceObservation {
  return {
    available: true,
    label: input.label,
    observedAt: input.observedAt,
    source: createSourceReference({
      observedAt: input.observedAt,
      provider: input.provider ?? "FUEL",
      sourceType: "THIRD_PARTY",
    }),
  };
}
