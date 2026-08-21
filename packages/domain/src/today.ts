import type { AmblaProposal } from "./ambla.js";
import type { Booking } from "./booking.js";
import { civilDateInTimeZone, clockTimeInTimeZone } from "./civil-date.js";
import type { Place } from "./place.js";
import type { EvidenceLevel } from "./provenance.js";
import type { TripDay } from "./trip-day.js";
import { isActivePlanItem, type TripItem, type TripItemStatus } from "./trip-item.js";
import type { TravelLeg } from "./travel-leg.js";
import { deriveTripPhase, type Trip, type TripPhase } from "./trip.js";

const SAFE_DIRECTIONS_HOSTS = new Set(["www.google.com", "maps.google.com", "maps.apple.com"]);

export interface ExternalDirections {
  readonly appleMapsUrl: string;
  readonly googleMapsUrl: string;
}

export interface TodayNow {
  readonly address?: string;
  readonly askAmblaHref: string;
  readonly detailsHref?: string;
  readonly directions?: ExternalDirections;
  readonly itemId?: string;
  readonly kind: "free_time" | "item";
  readonly status?: TripItemStatus;
  readonly timeLabel: string;
  readonly title: string;
}

export interface TodayNext {
  readonly address?: string;
  readonly bookingHref?: string;
  readonly bookingLabel?: string;
  readonly directions?: ExternalDirections;
  readonly itemId: string;
  readonly latitude?: number;
  readonly leaveAroundLabel?: string;
  readonly longitude?: number;
  readonly timeLabel: string;
  readonly title: string;
  readonly travelLabel?: string;
  readonly whenLabel: string;
}

export interface TodayImportantChange {
  readonly detail: string;
  readonly href: string;
  readonly title: string;
}

export interface TodayRestEntry {
  readonly bookingConfirmed: boolean;
  readonly id: string;
  readonly reduced: boolean;
  readonly skipped: boolean;
  readonly status: TripItemStatus;
  readonly timeLabel: string;
  readonly title: string;
  readonly type: TripItem["type"];
}

export interface WeatherContext {
  readonly confidence: EvidenceLevel;
  readonly observedAt: Date;
  readonly source: string;
  readonly summary: string;
}

export interface FuelContext {
  readonly available: boolean;
  readonly label: string;
  readonly observedAt?: Date;
  readonly source?: string;
}

export interface TodayProjection {
  readonly civilDate: string;
  readonly clockTime: string;
  readonly dayId?: string;
  readonly importantChange?: TodayImportantChange;
  readonly next?: TodayNext;
  readonly now: TodayNow;
  readonly phase: TripPhase;
  readonly providersAvailable: {
    readonly ambla: boolean;
    readonly location: boolean;
    readonly maps: boolean;
  };
  readonly restOfDay: readonly TodayRestEntry[];
  readonly timeZone: string;
  readonly tripId: string;
  readonly tripName: string;
  readonly weather?: WeatherContext;
}

export interface TodayImportantChangeInput {
  readonly detail: string;
  readonly href: string;
  readonly title: string;
}

export function isSafeDirectionsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:") {
      return false;
    }
    if (parsed.username || parsed.password) {
      return false;
    }
    if (!SAFE_DIRECTIONS_HOSTS.has(parsed.hostname.toLowerCase())) {
      return false;
    }
    if (parsed.hostname === "maps.apple.com") {
      return parsed.pathname === "/" || parsed.pathname === "";
    }
    return parsed.pathname.startsWith("/maps/");
  } catch {
    return false;
  }
}

export function externalDirectionsFor(destination: {
  address?: string;
  latitude?: number;
  longitude?: number;
  name: string;
}): ExternalDirections | undefined {
  const query =
    destination.latitude !== undefined && destination.longitude !== undefined
      ? `${destination.latitude},${destination.longitude}`
      : destination.address?.trim() || destination.name.trim();
  if (query.length === 0) {
    return undefined;
  }
  const encoded = encodeURIComponent(query);
  const directions = {
    appleMapsUrl: `https://maps.apple.com/?daddr=${encoded}`,
    googleMapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${encoded}`,
  };
  if (
    !isSafeDirectionsUrl(directions.googleMapsUrl) ||
    !isSafeDirectionsUrl(directions.appleMapsUrl)
  ) {
    return undefined;
  }
  return directions;
}

export function projectToday(input: {
  bookings: readonly Booking[];
  days: readonly TripDay[];
  items: readonly TripItem[];
  now: Date;
  places: readonly Place[];
  presentedProposals?: readonly TodayImportantChangeInput[] | readonly AmblaProposal[];
  providersAvailable?: Partial<TodayProjection["providersAvailable"]>;
  timeZone?: string;
  travelLegs?: readonly TravelLeg[];
  trip: Trip;
}): TodayProjection {
  const timeZone = input.timeZone ?? inferTimeZone(input.places) ?? "UTC";
  const civilDate = civilDateInTimeZone(input.now, timeZone);
  const clockTime = clockTimeInTimeZone(input.now, timeZone);
  const phase = deriveTripPhase(input.trip, civilDate);
  const day = selectActiveDay(input.days, civilDate);
  const dayItems = (day ? input.items.filter((item) => item.dayId === day.id) : [])
    .filter(isActivePlanItem)
    .filter((item) => item.status !== "IDEA")
    .sort(compareDayItems);
  const occupying = dayItems.find(
    (item) =>
      item.status !== "COMPLETED" &&
      item.status !== "SKIPPED" &&
      occupiesClock(item, clockTime, dayItems),
  );
  const upcoming = dayItems.filter(
    (item) =>
      item.status !== "COMPLETED" &&
      item.status !== "SKIPPED" &&
      item.id !== occupying?.id &&
      (item.startTime ? item.startTime > clockTime : occupying !== undefined),
  );
  const nextItem = upcoming[0];
  const restItems = dayItems.filter(
    (item) => item.id !== occupying?.id && item.id !== nextItem?.id,
  );
  const change = importantChange(input.presentedProposals, input.trip.id);
  const next = nextItem
    ? toNext({
        bookings: input.bookings,
        item: nextItem,
        places: input.places,
        travelLegs: input.travelLegs ?? [],
        tripId: input.trip.id,
      })
    : undefined;

  return {
    civilDate,
    clockTime,
    now: occupying
      ? toNowItem(occupying, input.places, input.trip.id)
      : {
          askAmblaHref: `/trips/${input.trip.id}/itinerary`,
          kind: "free_time",
          timeLabel: nextItem?.startTime ? `until ${nextItem.startTime}` : "the rest of the day",
          title: "Free time",
        },
    phase,
    providersAvailable: {
      ambla: input.providersAvailable?.ambla ?? false,
      location: input.providersAvailable?.location ?? false,
      maps: input.providersAvailable?.maps ?? false,
    },
    restOfDay: restItems.map((item) => toRestEntry(item, input.bookings)),
    timeZone,
    tripId: input.trip.id,
    tripName: input.trip.name,
    ...(day === undefined ? {} : { dayId: day.id }),
    ...(next === undefined ? {} : { next }),
    ...(change === undefined ? {} : { importantChange: change }),
  };
}

function inferTimeZone(places: readonly Place[]): string | undefined {
  return places.find((place) => place.timezone)?.timezone;
}

function selectActiveDay(days: readonly TripDay[], civilDate: string): TripDay | undefined {
  const dated = days.find((day) => day.date === civilDate);
  if (dated) {
    return dated;
  }
  return undefined;
}

function compareDayItems(left: TripItem, right: TripItem): number {
  const start = (left.startTime ?? "").localeCompare(right.startTime ?? "");
  if (start !== 0) {
    return start;
  }
  return left.position - right.position;
}

function occupiesClock(item: TripItem, clockTime: string, dayItems: readonly TripItem[]): boolean {
  const start = item.startTime;
  if (!start || start > clockTime) {
    return false;
  }
  const end = itemEnd(item, dayItems);
  return end === undefined || clockTime < end;
}

function itemEnd(item: TripItem, dayItems: readonly TripItem[]): string | undefined {
  if (item.endTime) {
    return item.endTime;
  }
  if (item.startTime && item.durationMinutes) {
    return addClockMinutes(item.startTime, item.durationMinutes);
  }
  const index = dayItems.findIndex((candidate) => candidate.id === item.id);
  const following = dayItems.slice(index + 1).find((candidate) => candidate.startTime);
  return following?.startTime;
}

function toNowItem(item: TripItem, places: readonly Place[], tripId: string): TodayNow {
  const place = item.placeId ? places.find((entry) => entry.id === item.placeId) : undefined;
  const directions = place ? externalDirectionsFor(place) : undefined;
  return {
    askAmblaHref: `/trips/${tripId}/itinerary`,
    detailsHref: `/trips/${tripId}/itinerary?item=${item.id}`,
    kind: "item",
    status: item.status,
    timeLabel: timeRangeLabel(item),
    title: item.title,
    ...(place?.address === undefined ? {} : { address: place.address }),
    ...(directions === undefined ? {} : { directions }),
    itemId: item.id,
  };
}

function toNext(input: {
  bookings: readonly Booking[];
  item: TripItem;
  places: readonly Place[];
  travelLegs: readonly TravelLeg[];
  tripId: string;
}): TodayNext {
  const place = input.item.placeId
    ? input.places.find((entry) => entry.id === input.item.placeId)
    : undefined;
  const directions = place ? externalDirectionsFor(place) : undefined;
  const booking = bookingForItem(input.bookings, input.item.id);
  const travelMinutes = travelMinutesInto(input.travelLegs, input.item.id);
  const leaveAround = leaveAroundTime(input.item, travelMinutes);
  return {
    itemId: input.item.id,
    timeLabel: input.item.startTime ?? timeRangeLabel(input.item),
    title: input.item.title,
    whenLabel: [typeWhen(input.item), input.item.startTime].filter(Boolean).join(" · "),
    ...(place?.address === undefined ? {} : { address: place.address }),
    ...(directions === undefined ? {} : { directions }),
    ...(place?.latitude === undefined ? {} : { latitude: place.latitude }),
    ...(place?.longitude === undefined ? {} : { longitude: place.longitude }),
    ...(booking
      ? {
          bookingHref: `/trips/${input.tripId}/bookings`,
          bookingLabel:
            booking.status === "CONFIRMED"
              ? "Booking confirmed"
              : `Booking ${booking.status.toLowerCase()}`,
        }
      : {}),
    ...(travelMinutes === undefined ? {} : { travelLabel: `~${travelMinutes} min travel` }),
    ...(leaveAround === undefined ? {} : { leaveAroundLabel: `Leave around ${leaveAround}` }),
  };
}

function toRestEntry(item: TripItem, bookings: readonly Booking[]): TodayRestEntry {
  return {
    bookingConfirmed: bookingForItem(bookings, item.id)?.status === "CONFIRMED",
    id: item.id,
    reduced: item.status === "COMPLETED",
    skipped: item.status === "SKIPPED",
    status: item.status,
    timeLabel: timeRangeLabel(item),
    title: item.title,
    type: item.type,
  };
}

function bookingForItem(bookings: readonly Booking[], itemId: string): Booking | undefined {
  return bookings.find(
    (booking) =>
      booking.status !== "CANCELLED" &&
      booking.components.some((component) => component.tripItemId === itemId),
  );
}

function travelMinutesInto(legs: readonly TravelLeg[], itemId: string): number | undefined {
  const leg = legs.find(
    (entry) => entry.state !== "CANCELLED" && entry.destinationItemId === itemId && entry.estimate,
  );
  if (!leg?.estimate) {
    return undefined;
  }
  return Math.max(1, Math.round(leg.estimate.durationSeconds / 60));
}

function leaveAroundTime(item: TripItem, travelMinutes: number | undefined): string | undefined {
  if (!item.startTime) {
    return undefined;
  }
  const buffer = leaveBufferMinutes(item);
  return addClockMinutes(item.startTime, -(travelMinutes ?? 0) - buffer);
}

function leaveBufferMinutes(item: TripItem): number {
  if (item.type === "TRANSPORT") {
    return 30;
  }
  if (item.type === "LODGING" || item.type === "EVENT") {
    return 20;
  }
  if (item.type === "RESTAURANT") {
    return 15;
  }
  return 10;
}

function typeWhen(item: TripItem): string | undefined {
  if (item.type === "RESTAURANT") {
    return "Dinner";
  }
  if (item.type === "LODGING") {
    return "Stay";
  }
  if (item.type === "TRANSPORT") {
    return "Travel";
  }
  if (item.type === "FREE_TIME") {
    return "Free time";
  }
  return undefined;
}

function timeRangeLabel(item: TripItem): string {
  if (item.startTime && item.endTime) {
    return `${item.startTime}–${item.endTime}`;
  }
  return item.startTime ?? (item.durationMinutes ? `${item.durationMinutes} min` : "Time not set");
}

function importantChange(
  presented: readonly TodayImportantChangeInput[] | readonly AmblaProposal[] | undefined,
  tripId: string,
): TodayImportantChange | undefined {
  const first = presented?.[0];
  if (!first) {
    return undefined;
  }
  if ("changeSet" in first) {
    if (first.status !== "PRESENTED") {
      return undefined;
    }
    return {
      detail: first.changeSet.impact,
      href: `/trips/${tripId}/itinerary`,
      title: first.changeSet.summary,
    };
  }
  return first;
}

export function addClockMinutes(time: string, minutes: number): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) {
    return time;
  }
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  const total = (((hours * 60 + mins + minutes) % (24 * 60)) + 24 * 60) % (24 * 60);
  const nextHours = Math.floor(total / 60);
  const nextMinutes = total % 60;
  return `${String(nextHours).padStart(2, "0")}:${String(nextMinutes).padStart(2, "0")}`;
}
