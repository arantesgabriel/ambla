import { PROVIDER_FALLBACKS, createSourceReference, type SourceReference } from "@ambla/domain";

import { ProviderUnavailableError } from "./errors.js";
import { fetchProviderJson } from "./http.js";

export const GOOGLE_FUEL_SEARCH_URL = "https://places.googleapis.com/v1/places:searchNearby";

export interface FuelPriceObservation {
  readonly amount?: string;
  readonly available: boolean;
  readonly currency?: string;
  readonly fuelType?: string;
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

interface GoogleFuelResponse {
  places?: Array<{
    fuelPrices?: Array<{
      price?: { currencyCode?: string; nanos?: number; units?: string };
      type?: string;
      updateTime?: string;
    }>;
  }>;
}

function fuelTypeLabel(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((part, index) => (index === 0 ? `${part[0]?.toUpperCase() ?? ""}${part.slice(1)}` : part))
    .join(" ");
}

export function createFuelPriceAdapter(
  options: {
    apiKey?: string;
    enabled?: boolean;
    fetchJson?: typeof fetchProviderJson;
  } = {},
): FuelPriceProvider {
  const fetchJson = options.fetchJson ?? fetchProviderJson;
  return {
    async observe(input) {
      if ((!options.enabled && !options.apiKey) || !options.apiKey) {
        throw new ProviderUnavailableError("Fuel", PROVIDER_FALLBACKS.fuel);
      }
      const response = await fetchJson<GoogleFuelResponse>({
        body: {
          includedTypes: ["gas_station"],
          locationRestriction: {
            circle: { center: input, radius: 10_000 },
          },
          maxResultCount: 1,
          rankPreference: "DISTANCE",
        },
        capability: "Fuel",
        headers: {
          "x-goog-api-key": options.apiKey,
          "x-goog-fieldmask": "places.fuelPrices",
        },
        url: GOOGLE_FUEL_SEARCH_URL,
      });
      const price = response.places?.[0]?.fuelPrices?.[0];
      const currency = price?.price?.currencyCode;
      const units = Number.parseInt(price?.price?.units ?? "", 10);
      const nanos = price?.price?.nanos ?? 0;
      const observedAt = price?.updateTime ? new Date(price.updateTime) : undefined;
      if (!currency || !Number.isFinite(units) || !price?.type || !observedAt) {
        return unavailableFuelPrice();
      }
      const amount = (units + nanos / 1_000_000_000).toFixed(2);
      const fuelType = fuelTypeLabel(price.type);
      return {
        amount,
        available: true,
        currency,
        fuelType: price.type,
        label: `${currency} ${amount} · ${fuelType}`,
        observedAt,
        source: createSourceReference({
          observedAt,
          provider: "GOOGLE_PLACES",
          sourceType: "OFFICIAL_PROVIDER",
        }),
      };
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
