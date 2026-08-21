import { createPlaceCandidate, type PlaceCandidate } from "@ambla/domain";

import { ProviderUnavailableError } from "./errors.js";
import { fetchProviderJson } from "./http.js";

export const PLACES_SEARCH_FIELD_MASK =
  "places.id,places.displayName,places.formattedAddress,places.location,places.primaryType";

export const PLACES_DETAILS_FIELD_MASK =
  "id,displayName,formattedAddress,location,primaryType,timeZone";

export interface PlaceSearchProvider {
  searchAlongRoute?(query: AlongRouteQuery): Promise<AlongRouteCandidate[]>;
  searchText(query: string): Promise<PlaceCandidate[]>;
}

export interface AlongRouteQuery {
  readonly categories: readonly string[];
  readonly destination: { latitude: number; longitude: number };
  readonly origin: { latitude: number; longitude: number };
}

export interface AlongRouteCandidate extends PlaceCandidate {
  readonly closed?: boolean;
  readonly detourMinutes: number;
  readonly minutesAhead: number;
}

export interface PlaceDetailsProvider {
  lookup(externalId: string): Promise<{ timezone?: string } | undefined>;
}

interface GooglePlacesSearchResponse {
  readonly places?: Array<{
    readonly displayName?: { readonly text?: string };
    readonly formattedAddress?: string;
    readonly id?: string;
    readonly location?: { readonly latitude?: number; readonly longitude?: number };
    readonly primaryType?: string;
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
        method: "GET",
        url: `https://places.googleapis.com/v1/places/${encodeURIComponent(externalId)}`,
      });
      return payload.timeZone?.id ? { timezone: payload.timeZone.id } : undefined;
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

export function createFixturePlacesAdapter(
  candidates: PlaceCandidate[] = [],
): PlaceSearchProvider & PlaceDetailsProvider {
  return {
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
