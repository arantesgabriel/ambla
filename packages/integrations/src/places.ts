import { createPlaceCandidate, type PlaceCandidate } from "@ambla/domain";

import { ProviderUnavailableError } from "./errors.js";
import { fetchProviderJson } from "./http.js";

export const PLACES_SEARCH_FIELD_MASK =
  "places.id,places.displayName,places.formattedAddress,places.location,places.primaryType";

export const PLACES_DETAILS_FIELD_MASK =
  "id,displayName,formattedAddress,location,primaryType,timeZone";

export const PLACES_ENRICHMENT_FIELD_MASK = "id,rating,priceLevel,currentOpeningHours.openNow";
export const PLACES_ALONG_ROUTE_FIELD_MASK = `${PLACES_SEARCH_FIELD_MASK},routingSummaries.legs.duration`;

export interface PlaceSearchProvider {
  searchAlongRoute?(query: AlongRouteQuery): Promise<AlongRouteCandidate[]>;
  searchText(query: string): Promise<PlaceCandidate[]>;
}

export interface AlongRouteQuery {
  readonly categories: readonly string[];
  readonly destination: { latitude: number; longitude: number };
  readonly encodedPolyline: string;
  readonly origin: { latitude: number; longitude: number };
  readonly routeDurationMinutes: number;
}

export interface AlongRouteCandidate extends PlaceCandidate {
  readonly closed?: boolean;
  readonly detourMinutes: number;
  readonly minutesAhead: number;
}

export interface PlaceDetailsProvider {
  enrich?(externalId: string): Promise<PlaceEnrichment | undefined>;
  lookup(externalId: string): Promise<{ timezone?: string } | undefined>;
}

export interface PlaceEnrichment {
  readonly closed?: boolean;
  readonly priceLevel?: number;
  readonly rating?: number;
}

interface GooglePlacesSearchResponse {
  readonly places?: Array<{
    readonly displayName?: { readonly text?: string };
    readonly formattedAddress?: string;
    readonly id?: string;
    readonly location?: { readonly latitude?: number; readonly longitude?: number };
    readonly primaryType?: string;
  }>;
  readonly routingSummaries?: Array<{
    readonly legs?: Array<{ readonly duration?: string }>;
  }>;
}

interface GooglePlaceDetailsResponse {
  readonly timeZone?: { readonly id?: string };
}

export function createGooglePlacesAdapter(options: {
  apiKey?: string;
  clock?: { now(): Date };
  fetchJson?: typeof fetchProviderJson;
}): PlaceSearchProvider & PlaceDetailsProvider {
  const fetchJson = options.fetchJson ?? fetchProviderJson;
  const clock = options.clock ?? { now: () => new Date() };

  return {
    async searchAlongRoute(query) {
      if (!options.apiKey) {
        throw new ProviderUnavailableError(
          "Places",
          "Stop search along the route is unavailable. Add a stop by name.",
        );
      }
      const payload = await fetchJson<GooglePlacesSearchResponse>({
        body: {
          routingParameters: { origin: query.origin },
          searchAlongRouteParameters: {
            polyline: { encodedPolyline: query.encodedPolyline },
          },
          textQuery: query.categories.map((category) => category.toLowerCase()).join(" "),
        },
        capability: "Places",
        headers: {
          "X-Goog-Api-Key": options.apiKey,
          "X-Goog-FieldMask": PLACES_ALONG_ROUTE_FIELD_MASK,
        },
        idempotent: true,
        url: "https://places.googleapis.com/v1/places:searchText",
      });
      return (payload.places ?? []).flatMap((place, index) => {
        const legs = payload.routingSummaries?.[index]?.legs ?? [];
        const durations = legs.map((leg) => parseDurationMinutes(leg.duration));
        if (
          !place.id ||
          !place.displayName?.text ||
          durations.some((value) => value === undefined)
        ) {
          return [];
        }
        const minutesAhead = durations[0] ?? 0;
        const totalMinutes = durations.reduce<number>((total, value) => total + (value ?? 0), 0);
        return [
          {
            ...createPlaceCandidate({
              externalId: place.id,
              name: place.displayName.text,
              observedAt: clock.now(),
              ...(place.formattedAddress === undefined ? {} : { address: place.formattedAddress }),
              ...(place.primaryType === undefined ? {} : { category: place.primaryType }),
              ...(place.location?.latitude === undefined
                ? {}
                : { latitude: place.location.latitude }),
              ...(place.location?.longitude === undefined
                ? {}
                : { longitude: place.location.longitude }),
            }),
            detourMinutes: Math.max(0, totalMinutes - query.routeDurationMinutes),
            minutesAhead,
          },
        ];
      });
    },

    async lookup(externalId) {
      if (!options.apiKey) {
        return undefined;
      }
      const payload = await fetchJson<GooglePlaceDetailsResponse>({
        capability: "Places",
        headers: {
          "X-Goog-Api-Key": options.apiKey,
          "X-Goog-FieldMask": PLACES_DETAILS_FIELD_MASK,
        },
        idempotent: true,
        method: "GET",
        url: `https://places.googleapis.com/v1/places/${encodeURIComponent(externalId)}`,
      });
      return payload.timeZone?.id ? { timezone: payload.timeZone.id } : undefined;
    },

    async enrich(externalId) {
      if (!options.apiKey) {
        return undefined;
      }
      const payload = await fetchJson<{
        currentOpeningHours?: { openNow?: boolean };
        priceLevel?: string;
        rating?: number;
      }>({
        capability: "Places",
        headers: {
          "X-Goog-Api-Key": options.apiKey,
          "X-Goog-FieldMask": PLACES_ENRICHMENT_FIELD_MASK,
        },
        idempotent: true,
        method: "GET",
        url: `https://places.googleapis.com/v1/places/${encodeURIComponent(externalId)}`,
      });
      return {
        ...(payload.currentOpeningHours?.openNow === false ? { closed: true } : {}),
        ...(payload.rating === undefined ? {} : { rating: payload.rating }),
        ...(payload.priceLevel === undefined
          ? {}
          : { priceLevel: priceLevelRank(payload.priceLevel) }),
      };
    },

    async searchText(query) {
      const trimmed = query.trim();
      if (trimmed.length === 0) {
        return [];
      }
      if (!options.apiKey) {
        throw new ProviderUnavailableError(
          "Places",
          "Places search is unavailable. Add the stop by name.",
        );
      }
      const payload = await fetchJson<GooglePlacesSearchResponse>({
        body: { textQuery: trimmed },
        capability: "Places",
        headers: {
          "X-Goog-Api-Key": options.apiKey,
          "X-Goog-FieldMask": PLACES_SEARCH_FIELD_MASK,
        },
        idempotent: true,
        url: "https://places.googleapis.com/v1/places:searchText",
      });
      return (payload.places ?? []).flatMap((place) => {
        if (!place.id || !place.displayName?.text) {
          return [];
        }
        return [
          createPlaceCandidate({
            externalId: place.id,
            name: place.displayName.text,
            observedAt: clock.now(),
            ...(place.formattedAddress === undefined ? {} : { address: place.formattedAddress }),
            ...(place.primaryType === undefined ? {} : { category: place.primaryType }),
            ...(place.location?.latitude === undefined
              ? {}
              : { latitude: place.location.latitude }),
            ...(place.location?.longitude === undefined
              ? {}
              : { longitude: place.location.longitude }),
          }),
        ];
      });
    },
  };
}

function parseDurationMinutes(value: string | undefined): number | undefined {
  if (!value?.endsWith("s")) {
    return undefined;
  }
  const seconds = Number.parseInt(value, 10);
  return Number.isFinite(seconds) ? Math.round(seconds / 60) : undefined;
}

function priceLevelRank(value: string): number {
  if (value.includes("FREE")) {
    return 0;
  }
  if (value.includes("INEXPENSIVE")) {
    return 1;
  }
  if (value.includes("MODERATE")) {
    return 2;
  }
  if (value.includes("EXPENSIVE") && !value.includes("VERY")) {
    return 3;
  }
  return 4;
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
    async searchText(query) {
      const needle = query.trim().toLowerCase();
      return candidates.filter((candidate) => candidate.name.toLowerCase().includes(needle));
    },
    async searchAlongRoute() {
      return [];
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
