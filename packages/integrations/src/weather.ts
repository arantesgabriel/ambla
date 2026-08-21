import { createSourceReference, type EvidenceLevel, type SourceReference } from "@ambla/domain";

import { ProviderUnavailableError } from "./errors.js";
import { fetchProviderJson } from "./http.js";

export interface WeatherObservation {
  readonly confidence: EvidenceLevel;
  readonly observedAt: Date;
  readonly source: SourceReference;
  readonly summary: string;
}

export interface WeatherProvider {
  observe(input: { latitude: number; longitude: number }): Promise<WeatherObservation>;
}

export function createGoogleWeatherAdapter(options: {
  apiKey?: string;
  clock?: { now(): Date };
  fetchJson?: typeof fetchProviderJson;
}): WeatherProvider {
  const fetchJson = options.fetchJson ?? fetchProviderJson;
  const clock = options.clock ?? { now: () => new Date() };

  return {
    async observe(input) {
      if (!options.apiKey) {
        throw new ProviderUnavailableError("Weather");
      }
      const payload = await fetchJson<{
        weatherCondition?: { description?: { text?: string } };
      }>({
        capability: "Weather",
        headers: { "X-Goog-Api-Key": options.apiKey },
        idempotent: true,
        method: "GET",
        url: `https://weather.googleapis.com/v1/currentConditions:lookup?location.latitude=${encodeURIComponent(String(input.latitude))}&location.longitude=${encodeURIComponent(String(input.longitude))}`,
      });
      const summary = payload.weatherCondition?.description?.text?.trim();
      if (!summary) {
        throw new ProviderUnavailableError("Weather");
      }
      const observedAt = clock.now();
      return {
        confidence: "ESTIMATED",
        observedAt,
        source: createSourceReference({
          observedAt,
          provider: "GOOGLE_WEATHER",
          sourceType: "OFFICIAL_PROVIDER",
        }),
        summary,
      };
    },
  };
}

export function createFixtureWeatherAdapter(observation: WeatherObservation): WeatherProvider {
  return {
    async observe() {
      return observation;
    },
  };
}
