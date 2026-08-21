import type { RouteEstimate } from "@ambla/domain";

import { ProviderUnavailableError } from "./errors.js";
import { fetchProviderJson } from "./http.js";

export interface RouteQuery {
  readonly destination: { latitude: number; longitude: number };
  readonly origin: { latitude: number; longitude: number };
}

export interface RoutingProvider {
  compute(query: RouteQuery): Promise<RouteEstimate>;
}

interface GoogleRoutesResponse {
  readonly routes?: Array<{
    readonly distanceMeters?: number;
    readonly duration?: string;
    readonly polyline?: { readonly encodedPolyline?: string };
  }>;
}

export function createGoogleRoutesAdapter(options: {
  apiKey?: string;
  clock?: { now(): Date };
  fetchJson?: typeof fetchProviderJson;
}): RoutingProvider {
  const fetchJson = options.fetchJson ?? fetchProviderJson;
  const clock = options.clock ?? { now: () => new Date() };

  return {
    async compute(query) {
      if (!options.apiKey) {
        throw new ProviderUnavailableError("Routes", "Live route estimates are unavailable.");
      }
      const payload = await fetchJson<GoogleRoutesResponse>({
        body: {
          destination: { location: { latLng: query.destination } },
          origin: { location: { latLng: query.origin } },
          routingPreference: "TRAFFIC_UNAWARE",
          travelMode: "DRIVE",
        },
        capability: "Routes",
        headers: {
          "X-Goog-Api-Key": options.apiKey,
          "X-Goog-FieldMask":
            "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline",
        },
        idempotent: true,
        url: "https://routes.googleapis.com/directions/v2:computeRoutes",
      });
      const route = payload.routes?.[0];
      if (!route?.distanceMeters || !route.duration) {
        throw new ProviderUnavailableError("Routes");
      }
      return {
        confidence: "ESTIMATED",
        distanceMeters: route.distanceMeters,
        durationSeconds: Number.parseInt(route.duration, 10),
        live: true,
        ...(route.polyline?.encodedPolyline
          ? { routeGeometryReference: route.polyline.encodedPolyline }
          : {}),
        source: {
          isOfficial: true,
          observedAt: clock.now(),
          provider: "GOOGLE_ROUTES",
          sourceType: "OFFICIAL_PROVIDER",
        },
      };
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
