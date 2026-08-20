import type { TripDay } from "./trip-day.js";
import type { TripDestination } from "./trip-destination.js";
import { isActivePlanItem, type TripItem } from "./trip-item.js";

export type TimelineRow =
  | {
      readonly date?: string;
      readonly destinationName?: string;
      readonly id: string;
      readonly kind: "day";
      readonly ordinal: number;
      readonly title: string;
    }
  | {
      readonly dayId?: string;
      readonly durationMinutes?: number;
      readonly endTime?: string;
      readonly id: string;
      readonly kind: "item";
      readonly position: number;
      readonly startTime?: string;
      readonly status: TripItem["status"];
      readonly title: string;
      readonly type: TripItem["type"];
    }
  | {
      readonly id: "unplaced";
      readonly kind: "unplaced";
      readonly title: "Unplaced";
    };

export interface TimelineProjection {
  readonly rows: readonly TimelineRow[];
}

export function projectTimeline(input: {
  days: readonly TripDay[];
  destinations: readonly TripDestination[];
  items: readonly TripItem[];
}): TimelineProjection {
  const destinationsById = new Map(input.destinations.map((destination) => [destination.id, destination]));
  const activeItems = input.items.filter(isActivePlanItem);
  const days = [...input.days].sort((left, right) => left.ordinal - right.ordinal);
  const rows: TimelineRow[] = [];

  for (const day of days) {
    const destination = day.primaryDestinationId
      ? destinationsById.get(day.primaryDestinationId)
      : undefined;
    rows.push({
      id: day.id,
      kind: "day",
      ordinal: day.ordinal,
      title: day.title ?? `Day ${day.ordinal}`,
      ...(day.date === undefined ? {} : { date: day.date }),
      ...(destination ? { destinationName: destination.name } : {}),
    });
    const dayItems = activeItems
      .filter((item) => item.dayId === day.id)
      .sort(compareItems);
    for (const item of dayItems) {
      rows.push(toItemRow(item));
    }
  }

  const unplaced = activeItems.filter((item) => item.dayId === undefined).sort(compareItems);
  if (unplaced.length > 0) {
    rows.push({ id: "unplaced", kind: "unplaced", title: "Unplaced" });
    for (const item of unplaced) {
      rows.push(toItemRow(item));
    }
  }

  return { rows };
}

function compareItems(left: TripItem, right: TripItem): number {
  if (left.position !== right.position) {
    return left.position - right.position;
  }
  return (left.startTime ?? "").localeCompare(right.startTime ?? "");
}

function toItemRow(item: TripItem): TimelineRow {
  return {
    id: item.id,
    kind: "item",
    position: item.position,
    status: item.status,
    title: item.title,
    type: item.type,
    ...(item.dayId === undefined ? {} : { dayId: item.dayId }),
    ...(item.durationMinutes === undefined ? {} : { durationMinutes: item.durationMinutes }),
    ...(item.endTime === undefined ? {} : { endTime: item.endTime }),
    ...(item.startTime === undefined ? {} : { startTime: item.startTime }),
  };
}
