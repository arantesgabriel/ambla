import { DomainError } from "./errors.js";

export interface TripDestination {
  readonly arrivalDate?: string;
  readonly departureDate?: string;
  readonly id: string;
  readonly name: string;
  readonly notes?: string;
  readonly order: number;
  readonly placeId?: string;
  readonly tripId: string;
}

export function createTripDestination(input: {
  arrivalDate?: string;
  departureDate?: string;
  id: string;
  name: string;
  notes?: string;
  order: number;
  placeId?: string;
  tripId: string;
}): TripDestination {
  const name = input.name.trim();
  if (name.length === 0) {
    throw new DomainError("A destination needs a name.");
  }
  if (!Number.isInteger(input.order) || input.order < 1) {
    throw new DomainError("Destination order must be a positive integer.");
  }
  return {
    id: input.id,
    name,
    order: input.order,
    tripId: input.tripId,
    ...(input.arrivalDate === undefined ? {} : { arrivalDate: input.arrivalDate }),
    ...(input.departureDate === undefined ? {} : { departureDate: input.departureDate }),
    ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
    ...(input.placeId === undefined ? {} : { placeId: input.placeId }),
  };
}
