import { DomainError } from "./errors.js";
import { isCivilDate } from "./civil-date.js";

export interface TripDay {
  readonly date?: string;
  readonly id: string;
  readonly notes?: string;
  readonly ordinal: number;
  readonly primaryDestinationId?: string;
  readonly title?: string;
  readonly tripId: string;
}

export function createTripDay(input: {
  date?: string;
  id: string;
  notes?: string;
  ordinal: number;
  primaryDestinationId?: string;
  title?: string;
  tripId: string;
}): TripDay {
  if (!Number.isInteger(input.ordinal) || input.ordinal < 1) {
    throw new DomainError("Day order must be a positive integer.");
  }
  const date = normalizeOptional(input.date);
  if (date && !isCivilDate(date)) {
    throw new DomainError("A day date must be a calendar date.");
  }
  const title = normalizeOptional(input.title);
  const notes = normalizeOptional(input.notes);
  return {
    id: input.id,
    ordinal: input.ordinal,
    tripId: input.tripId,
    ...(date === undefined ? {} : { date }),
    ...(notes === undefined ? {} : { notes }),
    ...(input.primaryDestinationId === undefined
      ? {}
      : { primaryDestinationId: input.primaryDestinationId }),
    ...(title === undefined ? {} : { title }),
  };
}

function normalizeOptional(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}
