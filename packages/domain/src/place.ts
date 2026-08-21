import { InvalidPlaceError } from "./errors.js";
import { createSourceReference, type EvidenceLevel, type SourceReference } from "./provenance.js";

export const PLACE_PROVIDERS = ["GOOGLE"] as const;
export type PlaceProvider = (typeof PLACE_PROVIDERS)[number];

export interface ExternalPlaceReference {
  readonly externalId: string;
  readonly provider: PlaceProvider;
  readonly url?: string;
}

export interface Place {
  readonly address?: string;
  readonly category?: string;
  readonly externalReferences: readonly ExternalPlaceReference[];
  readonly id: string;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly name: string;
  readonly timezone?: string;
}

export interface PlaceCandidate {
  readonly address?: string;
  readonly category?: string;
  readonly confidence: EvidenceLevel;
  readonly externalId: string;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly name: string;
  readonly provider: PlaceProvider;
  readonly source: SourceReference;
}

export function createPlaceCandidate(input: {
  address?: string;
  category?: string;
  confidence?: EvidenceLevel;
  externalId: string;
  latitude?: number;
  longitude?: number;
  name: string;
  observedAt: Date;
  provider?: PlaceProvider;
}): PlaceCandidate {
  const name = input.name.trim();
  const externalId = input.externalId.trim();
  if (name.length === 0) {
    throw new InvalidPlaceError("A place needs a name.");
  }
  if (externalId.length === 0) {
    throw new InvalidPlaceError("A provider place id is required.");
  }
  assertCoordinates(input.latitude, input.longitude);
  const provider = input.provider ?? "GOOGLE";
  return {
    confidence: input.confidence ?? "TRUSTED_SOURCE",
    externalId,
    name,
    provider,
    source: createSourceReference({
      isOfficial: true,
      observedAt: input.observedAt,
      provider,
      sourceType: "OFFICIAL_PROVIDER",
      externalId,
    }),
    ...(input.address?.trim() ? { address: input.address.trim() } : {}),
    ...(input.category?.trim() ? { category: input.category.trim() } : {}),
    ...(input.latitude === undefined ? {} : { latitude: input.latitude }),
    ...(input.longitude === undefined ? {} : { longitude: input.longitude }),
  };
}

export function createPlace(input: {
  address?: string;
  category?: string;
  externalReferences?: readonly ExternalPlaceReference[];
  id: string;
  latitude?: number;
  longitude?: number;
  name: string;
  timezone?: string;
}): Place {
  const name = input.name.trim();
  if (name.length === 0) {
    throw new InvalidPlaceError("A place needs a name.");
  }
  assertCoordinates(input.latitude, input.longitude);
  const references = input.externalReferences ?? [];
  return {
    externalReferences: references.map((reference) => ({
      externalId: reference.externalId,
      provider: reference.provider,
      ...(reference.url === undefined ? {} : { url: reference.url }),
    })),
    id: input.id,
    name,
    ...(input.address?.trim() ? { address: input.address.trim() } : {}),
    ...(input.category?.trim() ? { category: input.category.trim() } : {}),
    ...(input.latitude === undefined ? {} : { latitude: input.latitude }),
    ...(input.longitude === undefined ? {} : { longitude: input.longitude }),
    ...(input.timezone?.trim() ? { timezone: input.timezone.trim() } : {}),
  };
}

export function placeFromCandidate(
  id: string,
  candidate: PlaceCandidate,
  timezone?: string,
): Place {
  return createPlace({
    id,
    name: candidate.name,
    externalReferences: [
      {
        externalId: candidate.externalId,
        provider: candidate.provider,
      },
    ],
    ...(candidate.address === undefined ? {} : { address: candidate.address }),
    ...(candidate.category === undefined ? {} : { category: candidate.category }),
    ...(candidate.latitude === undefined ? {} : { latitude: candidate.latitude }),
    ...(candidate.longitude === undefined ? {} : { longitude: candidate.longitude }),
    ...(timezone === undefined ? {} : { timezone }),
  });
}

export function mergePlaceDetails(
  place: Place,
  details: { address?: string; category?: string; timezone?: string },
): Place {
  return createPlace({
    ...place,
    ...(details.address === undefined ? {} : { address: details.address }),
    ...(details.category === undefined ? {} : { category: details.category }),
    ...(details.timezone === undefined ? {} : { timezone: details.timezone }),
  });
}

function assertCoordinates(latitude?: number, longitude?: number): void {
  if (latitude === undefined && longitude === undefined) {
    return;
  }
  if (latitude === undefined || longitude === undefined) {
    throw new InvalidPlaceError("Latitude and longitude must be provided together.");
  }
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new InvalidPlaceError("Latitude must be between -90 and 90.");
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new InvalidPlaceError("Longitude must be between -180 and 180.");
  }
}
