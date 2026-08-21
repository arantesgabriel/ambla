import type { TripDay } from "./trip-day.js";
import type { TripDestination } from "./trip-destination.js";
import { isActivePlanItem, type TripItem } from "./trip-item.js";
import { travelEstimateCopy, type TravelLeg } from "./travel-leg.js";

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
      readonly dayId?: string;
      readonly distanceLabel?: string;
      readonly durationLabel?: string;
      readonly fromItemId: string;
      readonly id: string;
      readonly kind: "travel";
      readonly provenanceLabel: string;
      readonly title: "Travel";
      readonly toItemId: string;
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
  travelLegs?: readonly TravelLeg[];
}): TimelineProjection {
  const destinationsById = new Map(
    input.destinations.map((destination) => [destination.id, destination]),
  );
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
    const dayItems = activeItems.filter((item) => item.dayId === day.id).sort(compareItems);
    for (const [index, item] of dayItems.entries()) {
      rows.push(toItemRow(item));
      const next = dayItems[index + 1];
      if (!next) {
        continue;
      }
      const leg = (input.travelLegs ?? []).find(
        (entry) =>
          entry.state !== "CANCELLED" &&
          entry.originItemId === item.id &&
          entry.destinationItemId === next.id,
      );
      if (leg) {
        const copy = travelEstimateCopy(leg);
        rows.push({
          fromItemId: item.id,
          id: leg.id,
          kind: "travel",
          provenanceLabel: copy.provenanceLabel,
          title: "Travel",
          toItemId: next.id,
          ...(item.dayId === undefined ? {} : { dayId: item.dayId }),
          ...(copy.distanceLabel === undefined ? {} : { distanceLabel: copy.distanceLabel }),
          ...(copy.durationLabel === undefined ? {} : { durationLabel: copy.durationLabel }),
        });
      }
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
