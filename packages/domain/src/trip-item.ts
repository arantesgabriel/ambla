import { InvalidTripItemError } from "./errors.js";
import { isCivilDate, isClockTime } from "./civil-date.js";
import {
  assertDimensionMayChange,
  createFlexibilityProfile,
  type FlexibilityProfile,
} from "./flexibility.js";

export const TRIP_ITEM_TYPES = [
  "PLACE",
  "RESTAURANT",
  "LODGING",
  "ACTIVITY",
  "EVENT",
  "TRANSPORT",
  "CUSTOM",
  "FREE_TIME",
] as const;
export type TripItemType = (typeof TRIP_ITEM_TYPES)[number];

export const TRIP_ITEM_STATUSES = ["IDEA", "PLANNED", "CONFIRMED", "COMPLETED", "SKIPPED"] as const;
export type TripItemStatus = (typeof TRIP_ITEM_STATUSES)[number];

const allowedTransitions: Record<TripItemStatus, readonly TripItemStatus[]> = {
  COMPLETED: [],
  CONFIRMED: ["COMPLETED", "SKIPPED"],
  IDEA: ["PLANNED"],
  PLANNED: ["IDEA", "CONFIRMED", "COMPLETED", "SKIPPED"],
  SKIPPED: [],
};

export interface TripItem {
  readonly createdAt: Date;
  readonly assignedParticipantIds?: readonly string[];
  readonly createdByParticipantId: string;
  readonly dayId?: string;
  readonly deletedAt?: Date;
  readonly destinationId?: string;
  readonly durationMinutes?: number;
  readonly endTime?: string;
  readonly flexibility: FlexibilityProfile;
  readonly id: string;
  readonly notes?: string;
  readonly placeId?: string;
  readonly position: number;
  readonly scheduledDate?: string;
  readonly startTime?: string;
  readonly status: TripItemStatus;
  readonly title: string;
  readonly tripId: string;
  readonly type: TripItemType;
  readonly updatedAt: Date;
}

export function createTripItem(input: {
  createdAt: Date;
  assignedParticipantIds?: readonly string[];
  createdByParticipantId: string;
  dayId?: string;
  destinationId?: string;
  durationMinutes?: number;
  endTime?: string;
  flexibility?: Partial<FlexibilityProfile>;
  id: string;
  notes?: string;
  placeId?: string;
  position: number;
  scheduledDate?: string;
  startTime?: string;
  status?: TripItemStatus;
  title: string;
  tripId: string;
  type: TripItemType;
}): TripItem {
  const title = input.title.trim();
  if (title.length === 0) {
    throw new InvalidTripItemError("An itinerary item needs a title.");
  }
  if (!Number.isInteger(input.position) || input.position < 0) {
    throw new InvalidTripItemError("Item order must be a non-negative integer.");
  }
  const status = input.status ?? (input.dayId ? "PLANNED" : "IDEA");
  if (status === "IDEA" && input.dayId) {
    throw new InvalidTripItemError("An idea is unplaced and cannot belong to a day.");
  }
  const item: TripItem = {
    createdAt: input.createdAt,
    createdByParticipantId: input.createdByParticipantId,
    flexibility: createFlexibilityProfile(input.flexibility),
    id: input.id,
    position: input.position,
    status,
    title,
    tripId: input.tripId,
    type: input.type,
    updatedAt: input.createdAt,
    ...(input.assignedParticipantIds
      ? { assignedParticipantIds: [...input.assignedParticipantIds] }
      : {}),
    ...(input.dayId === undefined ? {} : { dayId: input.dayId }),
    ...(input.destinationId === undefined ? {} : { destinationId: input.destinationId }),
    ...(input.durationMinutes === undefined ? {} : { durationMinutes: input.durationMinutes }),
    ...(input.endTime === undefined ? {} : { endTime: input.endTime }),
    ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
    ...(input.placeId === undefined ? {} : { placeId: input.placeId }),
    ...(input.scheduledDate === undefined ? {} : { scheduledDate: input.scheduledDate }),
    ...(input.startTime === undefined ? {} : { startTime: input.startTime }),
  };
  assertPartialSchedule(item);
  return item;
}

export function assertPartialSchedule(
  item: Pick<TripItem, "durationMinutes" | "endTime" | "scheduledDate" | "startTime">,
): void {
  if (item.scheduledDate && !isCivilDate(item.scheduledDate)) {
    throw new InvalidTripItemError("A scheduled date must be a calendar date.");
  }
  if (item.startTime && !isClockTime(item.startTime)) {
    throw new InvalidTripItemError("Start time must be HH:MM.");
  }
  if (item.endTime && !isClockTime(item.endTime)) {
    throw new InvalidTripItemError("End time must be HH:MM.");
  }
  if (item.startTime && item.endTime && item.endTime < item.startTime) {
    throw new InvalidTripItemError("End time cannot be before start time.");
  }
  if (
    item.durationMinutes !== undefined &&
    (!Number.isInteger(item.durationMinutes) || item.durationMinutes <= 0)
  ) {
    throw new InvalidTripItemError("Duration must be a positive number of minutes.");
  }
}

export function transitionTripItemStatus(
  item: TripItem,
  status: TripItemStatus,
  at: Date,
): TripItem {
  if (item.status === status) {
    return item;
  }
  if (!allowedTransitions[item.status].includes(status)) {
    throw new InvalidTripItemError(`Cannot move an item from ${item.status} to ${status}.`);
  }
  return { ...item, status, updatedAt: at };
}

export function sendTripItemToIdeas(item: TripItem, at: Date): TripItem {
  const next = transitionTripItemStatus(item, "IDEA", at);
  return {
    ...copyStableItem(next),
    status: "IDEA",
    updatedAt: at,
  };
}

export function skipTripItem(item: TripItem, at: Date): TripItem {
  return transitionTripItemStatus(item, "SKIPPED", at);
}

export function deleteTripItem(item: TripItem, at: Date): TripItem {
  if (item.deletedAt) {
    return item;
  }
  return { ...item, deletedAt: at, updatedAt: at };
}

export function isActivePlanItem(item: TripItem): boolean {
  return item.deletedAt === undefined;
}

export function moveTripItem(
  item: TripItem,
  input: { dayId?: string; position: number; updatedAt: Date },
): TripItem {
  if (!Number.isInteger(input.position) || input.position < 0) {
    throw new InvalidTripItemError("Item order must be a non-negative integer.");
  }
  const status = input.dayId ? (item.status === "IDEA" ? "PLANNED" : item.status) : item.status;
  return {
    ...copyStableItem(item),
    position: input.position,
    status,
    updatedAt: input.updatedAt,
    ...(input.dayId === undefined ? {} : { dayId: input.dayId }),
    ...(item.deletedAt === undefined ? {} : { deletedAt: item.deletedAt }),
    ...(item.durationMinutes === undefined ? {} : { durationMinutes: item.durationMinutes }),
    ...(item.endTime === undefined ? {} : { endTime: item.endTime }),
    ...(item.scheduledDate === undefined ? {} : { scheduledDate: item.scheduledDate }),
    ...(item.startTime === undefined ? {} : { startTime: item.startTime }),
  };
}

export interface TripItemDetailsPatch {
  readonly assignedParticipantIds?: readonly string[] | null;
  readonly dayId?: string | null;
  readonly destinationId?: string | null;
  readonly durationMinutes?: number | null;
  readonly endTime?: string | null;
  readonly flexibility?: Partial<FlexibilityProfile>;
  readonly notes?: string | null;
  readonly placeId?: string | null;
  readonly scheduledDate?: string | null;
  readonly startTime?: string | null;
  readonly title?: string;
  readonly type?: TripItemType;
}

export function updateTripItemDetails(
  item: TripItem,
  patch: TripItemDetailsPatch,
  at: Date,
): TripItem {
  const title = patch.title === undefined ? item.title : patch.title.trim();
  if (title.length === 0) {
    throw new InvalidTripItemError("An itinerary item needs a title.");
  }
  const dayId = optionalOrKeep(patch.dayId, item.dayId);
  const destinationId = optionalOrKeep(patch.destinationId, item.destinationId);
  const durationMinutes = optionalOrKeep(patch.durationMinutes, item.durationMinutes);
  const endTime = optionalOrKeep(patch.endTime, item.endTime);
  const notes = optionalOrKeep(patch.notes, item.notes);
  const placeId = optionalOrKeep(patch.placeId, item.placeId);
  const scheduledDate = optionalOrKeep(patch.scheduledDate, item.scheduledDate);
  const startTime = optionalOrKeep(patch.startTime, item.startTime);
  const assignedParticipantIds = optionalOrKeep(
    patch.assignedParticipantIds === null ? null : patch.assignedParticipantIds,
    item.assignedParticipantIds,
  );
  if (destinationId !== item.destinationId || placeId !== item.placeId) {
    assertDimensionMayChange(item.flexibility, "place", "place");
  }
  if (scheduledDate !== item.scheduledDate) {
    assertDimensionMayChange(item.flexibility, "date", "date");
  }
  if (startTime !== item.startTime) {
    assertDimensionMayChange(item.flexibility, "startTime", "start time");
  }
  if (endTime !== item.endTime) {
    assertDimensionMayChange(item.flexibility, "endTime", "end time");
  }
  if (durationMinutes !== item.durationMinutes) {
    assertDimensionMayChange(item.flexibility, "duration", "duration");
  }
  if (
    JSON.stringify(assignedParticipantIds ?? []) !==
    JSON.stringify(item.assignedParticipantIds ?? [])
  ) {
    assertDimensionMayChange(item.flexibility, "participants", "participant set");
  }
  const next: TripItem = {
    ...copyStableItem(item),
    flexibility: patch.flexibility
      ? createFlexibilityProfile({ ...item.flexibility, ...patch.flexibility })
      : item.flexibility,
    status: item.status,
    title,
    type: patch.type ?? item.type,
    updatedAt: at,
    ...(item.deletedAt === undefined ? {} : { deletedAt: item.deletedAt }),
    ...(assignedParticipantIds === undefined
      ? {}
      : { assignedParticipantIds: [...assignedParticipantIds] }),
    ...(dayId === undefined ? {} : { dayId }),
    ...(destinationId === undefined ? {} : { destinationId }),
    ...(durationMinutes === undefined ? {} : { durationMinutes }),
    ...(endTime === undefined ? {} : { endTime }),
    ...(notes === undefined ? {} : { notes }),
    ...(placeId === undefined ? {} : { placeId }),
    ...(scheduledDate === undefined ? {} : { scheduledDate }),
    ...(startTime === undefined ? {} : { startTime }),
  };
  if (next.status === "IDEA" && next.dayId) {
    throw new InvalidTripItemError("An idea is unplaced and cannot belong to a day.");
  }
  assertPartialSchedule(next);
  return next;
}

function copyStableItem(
  item: TripItem,
): Pick<
  TripItem,
  | "createdAt"
  | "createdByParticipantId"
  | "destinationId"
  | "flexibility"
  | "id"
  | "notes"
  | "placeId"
  | "position"
  | "title"
  | "tripId"
  | "type"
> &
  Partial<Pick<TripItem, "assignedParticipantIds">> {
  return {
    createdAt: item.createdAt,
    createdByParticipantId: item.createdByParticipantId,
    flexibility: item.flexibility,
    id: item.id,
    position: item.position,
    title: item.title,
    tripId: item.tripId,
    type: item.type,
    ...(item.assignedParticipantIds === undefined
      ? {}
      : { assignedParticipantIds: [...item.assignedParticipantIds] }),
    ...(item.destinationId === undefined ? {} : { destinationId: item.destinationId }),
    ...(item.notes === undefined ? {} : { notes: item.notes }),
    ...(item.placeId === undefined ? {} : { placeId: item.placeId }),
  };
}

function optionalOrKeep<T>(patch: T | null | undefined, current: T | undefined): T | undefined {
  if (patch === undefined) {
    return current;
  }
  if (patch === null) {
    return undefined;
  }
  return patch;
}
