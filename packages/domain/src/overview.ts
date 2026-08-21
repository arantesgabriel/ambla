import type { Booking, BookingMismatch } from "./booking.js";
import type { InboxEntry } from "./inbox.js";
import type { TripParticipant } from "./participant.js";
import type { TripDay } from "./trip-day.js";
import type { TripDestination } from "./trip-destination.js";
import { isActivePlanItem, type TripItem } from "./trip-item.js";
import { deriveTripPhase, type Trip } from "./trip.js";

export interface OverviewNextAction {
  readonly detail: string;
  readonly href: string;
  readonly label: string;
}

export interface OverviewSignal {
  readonly detail: string;
  readonly href?: string;
  readonly kind: "inbox" | "idea" | "booking" | "change" | "conflict";
}

export interface OverviewCostLine {
  readonly amount: string;
  readonly currency: string;
  readonly label: string;
}

export interface TripOverview {
  readonly costLines: readonly OverviewCostLine[];
  readonly ideaCount: number;
  readonly inboxOpenCount: number;
  readonly nextAction: OverviewNextAction;
  readonly participantNames: readonly string[];
  readonly signals: readonly OverviewSignal[];
  readonly tripId: string;
  readonly tripName: string;
}

export function isIdeaItem(item: TripItem): boolean {
  return isActivePlanItem(item) && item.status === "IDEA" && item.dayId === undefined;
}

export function projectTripOverview(input: {
  bookings: readonly Booking[];
  days: readonly TripDay[];
  destinations: readonly TripDestination[];
  inbox: readonly InboxEntry[];
  items: readonly TripItem[];
  mismatches?: readonly BookingMismatch[];
  participants: readonly TripParticipant[];
  presentedProposalCount?: number;
  today?: string;
  trip: Trip;
}): TripOverview {
  const ideas = input.items.filter(isIdeaItem);
  const openInbox = input.inbox.filter(
    (entry) => entry.status === "UNPROCESSED" || entry.status === "RECOGNIZED",
  );
  const planned = input.items.filter(
    (item) => isActivePlanItem(item) && item.status !== "IDEA" && item.status !== "SKIPPED",
  );
  const signals: OverviewSignal[] = [];
  if (openInbox.length > 0) {
    signals.push({
      detail:
        openInbox.length === 1
          ? "One capture is waiting for review."
          : `${openInbox.length} captures are waiting for review.`,
      href: `/trips/${input.trip.id}/inbox`,
      kind: "inbox",
    });
  }
  if (ideas.length > 0) {
    signals.push({
      detail:
        ideas.length === 1
          ? "One idea is still unplaced."
          : `${ideas.length} ideas are still unplaced.`,
      href: `/trips/${input.trip.id}/ideas`,
      kind: "idea",
    });
  }
  for (const mismatch of input.mismatches ?? []) {
    signals.push({
      detail: mismatch.detail,
      href: `/trips/${input.trip.id}/bookings`,
      kind: "conflict",
    });
  }
  if ((input.presentedProposalCount ?? 0) > 0) {
    signals.push({
      detail: "A suggested change is waiting for a decision.",
      href: `/trips/${input.trip.id}/itinerary`,
      kind: "change",
    });
  }

  return {
    costLines: costLines(input.bookings),
    ideaCount: ideas.length,
    inboxOpenCount: openInbox.length,
    nextAction: nextAction({
      days: input.days,
      destinations: input.destinations,
      ideas,
      openInbox,
      phase: input.today ? deriveTripPhase(input.trip, input.today) : "PLANNING",
      planned,
      tripId: input.trip.id,
    }),
    participantNames: input.participants
      .filter((participant) => participant.state === "ACTIVE")
      .map((participant) => participant.displayName),
    signals,
    tripId: input.trip.id,
    tripName: input.trip.name,
  };
}

export function dayHasIncompletenessWarning(input: {
  dayId: string;
  items: readonly TripItem[];
}): boolean {
  const dayItems = input.items.filter(
    (item) => isActivePlanItem(item) && item.dayId === input.dayId && item.status !== "SKIPPED",
  );
  if (dayItems.some((item) => item.type === "FREE_TIME")) {
    return false;
  }
  void dayItems;
  return false;
}

function nextAction(input: {
  days: readonly TripDay[];
  destinations: readonly TripDestination[];
  ideas: readonly TripItem[];
  openInbox: readonly InboxEntry[];
  phase: ReturnType<typeof deriveTripPhase>;
  planned: readonly TripItem[];
  tripId: string;
}): OverviewNextAction {
  if (input.openInbox.length > 0) {
    return {
      detail: "Review the capture before it becomes part of the trip.",
      href: `/trips/${input.tripId}/inbox`,
      label: "Review inbox",
    };
  }
  if (input.phase === "ACTIVE" && input.planned.length > 0) {
    return {
      detail: "See what’s happening now and what comes next.",
      href: `/trips/${input.tripId}/today`,
      label: "Open Today",
    };
  }
  if (input.destinations.length === 0) {
    return {
      detail: "Add a destination so the itinerary has somewhere to live.",
      href: `/trips/${input.tripId}/itinerary`,
      label: "Open itinerary",
    };
  }
  if (input.planned.length === 0 && input.ideas.length > 0) {
    return {
      detail: "Place an idea onto a day when you are ready.",
      href: `/trips/${input.tripId}/ideas`,
      label: "Place an idea",
    };
  }
  if (input.planned.length === 0) {
    return {
      detail: "Start the itinerary whenever you want — Free Time is a real plan.",
      href: `/trips/${input.tripId}/itinerary`,
      label: "Open itinerary",
    };
  }
  if (input.ideas.length > 0) {
    return {
      detail: "Move an idea onto a day, or leave it unplaced.",
      href: `/trips/${input.tripId}/ideas`,
      label: "Review ideas",
    };
  }
  if (input.days.length === 0) {
    return {
      detail: "Add a day when you want sequence without inventing dates.",
      href: `/trips/${input.tripId}/itinerary`,
      label: "Open itinerary",
    };
  }
  return {
    detail: "The workspace is ready. Continue from any destination.",
    href: `/trips/${input.tripId}/itinerary`,
    label: "Continue itinerary",
  };
}

function costLines(bookings: readonly Booking[]): OverviewCostLine[] {
  return bookings
    .filter((booking) => booking.totalPrice && booking.status !== "CANCELLED")
    .map((booking) => ({
      amount: booking.totalPrice?.amount ?? "0",
      currency: booking.totalPrice?.currency ?? "",
      label: `${booking.provider ?? booking.type} · ${booking.status === "CONFIRMED" ? "Confirmed" : booking.status}`,
    }));
}
