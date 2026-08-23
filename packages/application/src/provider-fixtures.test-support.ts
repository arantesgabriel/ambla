import type { PlaceCandidate, RouteEstimate } from "@ambla/domain";

import type {
  AlongRouteCandidate,
  AmblaModelProvider,
  PlaceDetailsProvider,
  PlaceSearchProvider,
  RoutingProvider,
} from "./provider-ports.js";

export class FixtureProviderUnavailableError extends Error {
  override readonly name = "ProviderUnavailableError";
}

export function createFixtureAmblaAdapter(output: unknown): AmblaModelProvider {
  return {
    async complete(request) {
      return {
        output,
        telemetry: {
          capability: request.capability,
          inputTokens: 40,
          latencyMs: 12,
          model: "fixture-model",
          outputTokens: 20,
          provider: "fixture-provider",
        },
      };
    },
  };
}

export function createFixturePlacesAdapter(
  candidates: PlaceCandidate[] = [],
): PlaceSearchProvider & PlaceDetailsProvider {
  return {
    async enrich() {
      return undefined;
    },
    async lookup() {
      return undefined;
    },
    async searchAlongRoute() {
      return [];
    },
    async searchText(query) {
      const needle = query.trim().toLowerCase();
      return candidates.filter((candidate) => candidate.name.toLowerCase().includes(needle));
    },
  };
}

export function createFixtureAlongRouteAdapter(
  candidates: AlongRouteCandidate[],
): PlaceSearchProvider & PlaceDetailsProvider {
  return {
    ...createFixturePlacesAdapter(candidates),
    async searchAlongRoute() {
      return candidates;
    },
  };
}

export function createFixtureRoutingAdapter(estimate: RouteEstimate): RoutingProvider {
  return {
    async compute() {
      return estimate;
    },
  };
}
