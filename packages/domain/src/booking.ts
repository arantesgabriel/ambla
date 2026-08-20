import { DomainError } from "./errors.js";
import { isCivilDate, isClockTime } from "./civil-date.js";
import type { FlexibilityProfile } from "./flexibility.js";
import { createMoney, type Money } from "./money.js";

export const BOOKING_TYPES = [
  "FLIGHT",
  "LODGING",
  "TRAIN",
  "RESTAURANT",
  "ACTIVITY",
  "RENTAL_CAR",
  "OTHER",
] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

export const BOOKING_STATUSES = ["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_COMPONENT_TYPES = ["SEGMENT", "STAY", "SEAT", "TRANSFER", "OTHER"] as const;
export type BookingComponentType = (typeof BOOKING_COMPONENT_TYPES)[number];

export const EVIDENCE_LEVELS = [
  "USER_CONFIRMED",
  "TRUSTED_SOURCE",
  "ESTIMATED",
  "UNVERIFIED",
] as const;
export type EvidenceLevel = (typeof EVIDENCE_LEVELS)[number];

export interface BookingComponent {
  readonly destinationPlaceId?: string;
  readonly endLocalDate?: string;
  readonly endLocalTime?: string;
  readonly id: string;
  readonly originPlaceId?: string;
  readonly participantIds: readonly string[];
  readonly placeId?: string;
  readonly startLocalDate?: string;
  readonly startLocalTime?: string;
  readonly status: BookingStatus;
  readonly timezone?: string;
  readonly tripItemId?: string;
  readonly type: BookingComponentType;
}

export interface Booking {
  readonly components: readonly BookingComponent[];
  readonly confirmationCode?: string;
  readonly createdAt: Date;
  readonly createdByParticipantId: string;
  readonly id: string;
  readonly provider?: string;
  readonly sourceReferenceId?: string;
  readonly status: BookingStatus;
  readonly totalPrice?: Money;
  readonly tripId: string;
  readonly type: BookingType;
  readonly updatedAt: Date;
}

export interface BookingMismatch {
  readonly bookingId: string;
  readonly detail: string;
  readonly tripItemId: string;
}

export function createBooking(input: {
  components: readonly BookingComponent[];
  confirmationCode?: string;
  createdAt: Date;
  createdByParticipantId: string;
  id: string;
  provider?: string;
  sourceReferenceId?: string;
  status?: BookingStatus;
  totalPrice?: Money;
  tripId: string;
  type: BookingType;
}): Booking {
  if (input.components.length === 0) {
    throw new DomainError("A booking needs at least one component.");
  }
  const confirmationCode = input.confirmationCode?.trim();
  return {
    components: input.components,
    createdAt: input.createdAt,
    createdByParticipantId: input.createdByParticipantId,
    id: input.id,
    status: input.status ?? "PENDING",
    tripId: input.tripId,
    type: input.type,
    updatedAt: input.createdAt,
    ...(confirmationCode ? { confirmationCode } : {}),
    ...(input.provider?.trim() ? { provider: input.provider.trim() } : {}),
    ...(input.sourceReferenceId === undefined
      ? {}
      : { sourceReferenceId: input.sourceReferenceId }),
    ...(input.totalPrice === undefined ? {} : { totalPrice: createMoney(input.totalPrice) }),
  };
}

export function createBookingComponent(input: {
  destinationPlaceId?: string;
  endLocalDate?: string;
  endLocalTime?: string;
  id: string;
  originPlaceId?: string;
  participantIds?: readonly string[];
  placeId?: string;
  startLocalDate?: string;
  startLocalTime?: string;
  status?: BookingStatus;
  timezone?: string;
  tripItemId?: string;
  type?: BookingComponentType;
}): BookingComponent {
  assertOptionalCivil(input.startLocalDate, "component start date");
  assertOptionalCivil(input.endLocalDate, "component end date");
  assertOptionalClock(input.startLocalTime, "component start time");
  assertOptionalClock(input.endLocalTime, "component end time");
  return {
    id: input.id,
    participantIds: [...(input.participantIds ?? [])],
    status: input.status ?? "PENDING",
    type: input.type ?? "SEGMENT",
    ...(input.destinationPlaceId === undefined
      ? {}
      : { destinationPlaceId: input.destinationPlaceId }),
    ...(input.endLocalDate === undefined ? {} : { endLocalDate: input.endLocalDate }),
    ...(input.endLocalTime === undefined ? {} : { endLocalTime: input.endLocalTime }),
    ...(input.originPlaceId === undefined ? {} : { originPlaceId: input.originPlaceId }),
    ...(input.placeId === undefined ? {} : { placeId: input.placeId }),
    ...(input.startLocalDate === undefined ? {} : { startLocalDate: input.startLocalDate }),
    ...(input.startLocalTime === undefined ? {} : { startLocalTime: input.startLocalTime }),
    ...(input.timezone === undefined ? {} : { timezone: input.timezone }),
    ...(input.tripItemId === undefined ? {} : { tripItemId: input.tripItemId }),
  };
}

export function bookingConfirmedButFlexible(
  booking: Booking,
  flexibility: FlexibilityProfile,
): boolean {
  if (booking.status !== "CONFIRMED") {
    return false;
  }
  return (
    flexibility.place === "FLEXIBLE" ||
    flexibility.date === "FLEXIBLE" ||
    flexibility.startTime === "FLEXIBLE" ||
    flexibility.endTime === "FLEXIBLE" ||
    flexibility.duration === "FLEXIBLE" ||
    flexibility.participants === "FLEXIBLE"
  );
}

export function detectBookingMismatch(input: {
  booking: Booking;
  item: {
    id: string;
    scheduledDate?: string;
    startTime?: string;
  };
}): BookingMismatch | undefined {
  const linked = input.booking.components.find(
    (component) => component.tripItemId === input.item.id,
  );
  if (!linked) {
    return undefined;
  }
  const dateMismatch =
    linked.startLocalDate &&
    input.item.scheduledDate &&
    linked.startLocalDate !== input.item.scheduledDate;
  const timeMismatch =
    linked.startLocalTime && input.item.startTime && linked.startLocalTime !== input.item.startTime;
  if (!dateMismatch && !timeMismatch) {
    return undefined;
  }
  return {
    bookingId: input.booking.id,
    detail: "The itinerary no longer matches this booking. The reservation itself did not change.",
    tripItemId: input.item.id,
  };
}

function assertOptionalCivil(value: string | undefined, label: string): void {
  if (value && !isCivilDate(value)) {
    throw new DomainError(`The ${label} must be a calendar date.`);
  }
}

function assertOptionalClock(value: string | undefined, label: string): void {
  if (value && !isClockTime(value)) {
    throw new DomainError(`The ${label} must be HH:MM.`);
  }
}
