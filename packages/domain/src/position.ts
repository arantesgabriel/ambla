import { addClockMinutes } from "./today.js";
import type { ChangeSet } from "./ambla.js";
import { isActivePlanItem, type TripItem } from "./trip-item.js";

export interface CurrentPositionContext {
  readonly accuracyMeters: number;
  readonly heading?: number;
  readonly latitude: number;
  readonly longitude: number;
  readonly observedAt: Date;
  readonly speed?: number;
}

export type PositionUsability = "usable" | "coarse" | "stale" | "unusable";

export interface PositionAssessment {
  readonly derivedLabel?: string;
  readonly mayInferDelay: boolean;
  readonly usability: PositionUsability;
}

export function createCurrentPositionContext(input: {
  accuracyMeters: number;
  heading?: number;
  latitude: number;
  longitude: number;
  observedAt: Date;
  speed?: number;
}): CurrentPositionContext {
  return {
    accuracyMeters: input.accuracyMeters,
    latitude: input.latitude,
    longitude: input.longitude,
    observedAt: input.observedAt,
    ...(input.heading === undefined ? {} : { heading: input.heading }),
    ...(input.speed === undefined ? {} : { speed: input.speed }),
  };
}

export function assessCurrentPosition(
  context: CurrentPositionContext,
  now: Date,
  options?: {
    next?: { latitude: number; longitude: number; name: string };
  },
): PositionAssessment {
  const ageMs = now.getTime() - context.observedAt.getTime();
  if (ageMs > 15 * 60 * 1000) {
    return { mayInferDelay: false, usability: "unusable" };
  }
  if (ageMs > 2 * 60 * 1000) {
    return { mayInferDelay: false, usability: "stale" };
  }
  if (context.accuracyMeters > 2000) {
    return { mayInferDelay: false, usability: "unusable" };
  }
  if (context.accuracyMeters > 150) {
    return { mayInferDelay: false, usability: "coarse" };
  }
  const next = options?.next;
  if (!next) {
    return { mayInferDelay: true, usability: "usable" };
  }
  const meters = haversineMeters(context, next);
  const minutes = Math.max(1, Math.round(meters / 80));
  return {
    derivedLabel: `~${minutes} min from next stop`,
    mayInferDelay: true,
    usability: "usable",
  };
}

export function buildDelayChangeSet(input: {
  delayMinutes: number;
  items: readonly TripItem[];
}): ChangeSet {
  const delayMinutes = Math.max(1, Math.round(input.delayMinutes));
  const operations = input.items
    .filter(isActivePlanItem)
    .filter((item) => item.status !== "COMPLETED" && item.status !== "SKIPPED" && item.startTime)
    .map((item) => ({
      itemId: item.id,
      payload: { startTime: addClockMinutes(item.startTime ?? "00:00", delayMinutes) },
      summary: `Move ${item.title} later by ${delayMinutes} min.`,
      type: "UPDATE_SCHEDULE" as const,
    }));
  return {
    impact: "Keeps the official plan readable after a delay.",
    operations,
    summary: `Shift later plans after a ${delayMinutes} min delay.`,
  };
}

function haversineMeters(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number },
): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earth = 6371000;
  const dLat = toRad(to.latitude - from.latitude);
  const dLng = toRad(to.longitude - from.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.latitude)) * Math.cos(toRad(to.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * earth * Math.asin(Math.sqrt(a));
}
