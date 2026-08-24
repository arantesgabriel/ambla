import { DomainError, InvalidTripStateError } from "./errors.js";
import { isCivilDate } from "./civil-date.js";

export const TRIP_ADMINISTRATIVE_STATES = ["OPEN", "ARCHIVED", "CANCELLED"] as const;
export type TripAdministrativeState = (typeof TRIP_ADMINISTRATIVE_STATES)[number];

export const TRIP_PHASES = ["PLANNING", "UPCOMING", "ACTIVE", "PAST"] as const;
export type TripPhase = (typeof TRIP_PHASES)[number];

export interface Trip {
  readonly administrativeState: TripAdministrativeState;
  readonly archivedAt?: Date;
  readonly cancelledAt?: Date;
  readonly createdAt: Date;
  readonly creationOrigin?: "GUEST" | "REGISTERED";
  readonly defaultCurrency: string;
  readonly endDate?: string;
  readonly id: string;
  readonly guestCreatedByIdentityId?: string;
  readonly guestClaimable?: boolean;
  readonly name: string;
  readonly ownerParticipantId: string;
  readonly revision: number;
  readonly startDate?: string;
  readonly updatedAt: Date;
}

export interface OpenPrivateTripInput {
  readonly createdAt: Date;
  readonly defaultCurrency: string;
  readonly endDate?: string;
  readonly id: string;
  readonly name: string;
  readonly ownerParticipantId: string;
  readonly startDate?: string;
}

export function openPrivateTrip(input: OpenPrivateTripInput): Trip {
  const name = input.name.trim();
  if (name.length === 0) {
    throw new DomainError("A trip needs a name.");
  }
  const defaultCurrency = input.defaultCurrency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(defaultCurrency)) {
    throw new DomainError("Default currency must be a 3-letter ISO code.");
  }
  const startDate = normalizeOptionalDate(input.startDate, "start date");
  const endDate = normalizeOptionalDate(input.endDate, "end date");
  if (startDate && endDate && endDate < startDate) {
    throw new DomainError("End date cannot be before start date.");
  }

  return {
    administrativeState: "OPEN",
    createdAt: input.createdAt,
    defaultCurrency,
    id: input.id,
    name,
    ownerParticipantId: input.ownerParticipantId,
    revision: 1,
    updatedAt: input.createdAt,
    ...(endDate === undefined ? {} : { endDate }),
    ...(startDate === undefined ? {} : { startDate }),
  };
}

export function deriveTripPhase(
  trip: Pick<Trip, "endDate" | "startDate">,
  today: string,
): TripPhase {
  if (!trip.startDate && !trip.endDate) {
    return "PLANNING";
  }
  const start = trip.startDate;
  const end = trip.endDate;
  if (start && today < start) {
    return "UPCOMING";
  }
  if (end && today > end) {
    return "PAST";
  }
  if (start && today >= start && (!end || today <= end)) {
    return "ACTIVE";
  }
  if (!start && end) {
    if (today > end) {
      return "PAST";
    }
    if (today === end) {
      return "ACTIVE";
    }
    return "UPCOMING";
  }
  return "PLANNING";
}

export function archiveTrip(trip: Trip, at: Date): Trip {
  assertOpen(trip, "archived");
  return {
    ...trip,
    administrativeState: "ARCHIVED",
    archivedAt: at,
    updatedAt: at,
  };
}

export function cancelTrip(trip: Trip, at: Date): Trip {
  assertOpen(trip, "cancelled");
  return {
    ...trip,
    administrativeState: "CANCELLED",
    cancelledAt: at,
    updatedAt: at,
  };
}

export function bumpTripRevision(trip: Trip, at: Date): Trip {
  return {
    ...trip,
    revision: trip.revision + 1,
    updatedAt: at,
  };
}

function assertOpen(trip: Trip, action: string): void {
  if (trip.administrativeState !== "OPEN") {
    throw new InvalidTripStateError(`Only an open trip can be ${action}.`);
  }
}

function normalizeOptionalDate(value: string | undefined, label: string): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }
  if (!isCivilDate(trimmed)) {
    throw new DomainError(`The ${label} must be a calendar date.`);
  }
  return trimmed;
}
