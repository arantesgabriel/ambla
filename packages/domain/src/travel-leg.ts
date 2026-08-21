import { InvalidTravelLegError } from "./errors.js";
import { createMoney, type Money } from "./money.js";
import { evidenceLabel, type EvidenceLevel, type SourceReference } from "./provenance.js";

export const TRAVEL_MODES = ["CAR", "TRAIN", "FLIGHT", "BUS", "FERRY", "WALK", "OTHER"] as const;
export type TravelMode = (typeof TRAVEL_MODES)[number];

export const TRAVEL_LEG_STATES = ["PLANNING", "READY", "ACTIVE", "ARRIVED", "CANCELLED"] as const;
export type TravelLegState = (typeof TRAVEL_LEG_STATES)[number];

const allowedTransitions: Record<TravelLegState, readonly TravelLegState[]> = {
  ACTIVE: ["ARRIVED", "CANCELLED"],
  ARRIVED: [],
  CANCELLED: [],
  PLANNING: ["READY", "CANCELLED"],
  READY: ["ACTIVE", "PLANNING", "CANCELLED"],
};

export interface RouteEstimate {
  readonly confidence: EvidenceLevel;
  readonly distanceMeters: number;
  readonly durationSeconds: number;
  readonly live: boolean;
  readonly routeGeometryReference?: string;
  readonly source: SourceReference;
}

export interface TravelLeg {
  readonly createdByParticipantId: string;
  readonly destinationItemId: string;
  readonly endDayId?: string;
  readonly estimate?: RouteEstimate;
  readonly fxQuote?: { amount: string; currency: string; observedAt: Date; source: string };
  readonly id: string;
  readonly mode: TravelMode;
  readonly originItemId: string;
  readonly originalCost?: Money;
  readonly plannedArrival?: string;
  readonly plannedDeparture?: string;
  readonly startDayId?: string;
  readonly state: TravelLegState;
  readonly tripId: string;
}

export function createTravelLeg(input: {
  createdByParticipantId: string;
  destinationItemId: string;
  endDayId?: string;
  estimate?: RouteEstimate;
  id: string;
  mode?: TravelMode;
  originItemId: string;
  originalCost?: Money;
  plannedArrival?: string;
  plannedDeparture?: string;
  startDayId?: string;
  state?: TravelLegState;
  tripId: string;
}): TravelLeg {
  if (input.originItemId === input.destinationItemId) {
    throw new InvalidTravelLegError("A travel leg needs two different stops.");
  }
  return {
    createdByParticipantId: input.createdByParticipantId,
    destinationItemId: input.destinationItemId,
    id: input.id,
    mode: input.mode ?? "CAR",
    originItemId: input.originItemId,
    state: input.state ?? "PLANNING",
    tripId: input.tripId,
    ...(input.endDayId === undefined ? {} : { endDayId: input.endDayId }),
    ...(input.estimate === undefined ? {} : { estimate: input.estimate }),
    ...(input.originalCost === undefined ? {} : { originalCost: input.originalCost }),
    ...(input.plannedArrival === undefined ? {} : { plannedArrival: input.plannedArrival }),
    ...(input.plannedDeparture === undefined ? {} : { plannedDeparture: input.plannedDeparture }),
    ...(input.startDayId === undefined ? {} : { startDayId: input.startDayId }),
  };
}

export function transitionTravelLegState(leg: TravelLeg, state: TravelLegState): TravelLeg {
  if (leg.state === state) {
    return leg;
  }
  if (!allowedTransitions[leg.state].includes(state)) {
    throw new InvalidTravelLegError(`Cannot move a travel leg from ${leg.state} to ${state}.`);
  }
  return { ...leg, state };
}

export function applyRouteEstimate(leg: TravelLeg, estimate: RouteEstimate): TravelLeg {
  const nextState = leg.state === "PLANNING" ? "READY" : leg.state;
  return { ...leg, estimate, state: nextState };
}

export function dropLivePrecision(leg: TravelLeg): TravelLeg {
  if (!leg.estimate) {
    return leg;
  }
  return {
    ...leg,
    estimate: { ...leg.estimate, live: false },
  };
}

export function attachOriginalCost(leg: TravelLeg, cost: Money): TravelLeg {
  return { ...leg, originalCost: createMoney(cost) };
}

export function attachFxQuote(
  leg: TravelLeg,
  quote: { amount: string; currency: string; observedAt: Date; source: string },
): TravelLeg {
  if (!leg.originalCost) {
    throw new InvalidTravelLegError("FX cannot replace a missing original amount.");
  }
  if (quote.currency === leg.originalCost.currency) {
    return { ...leg, fxQuote: quote };
  }
  return { ...leg, fxQuote: quote };
}

export function travelEstimateCopy(leg: TravelLeg): {
  distanceLabel?: string;
  durationLabel?: string;
  provenanceLabel: string;
} {
  const provenanceLabel = leg.estimate
    ? evidenceLabel(leg.estimate.confidence, leg.estimate.live)
    : "Unverified";
  if (!leg.estimate) {
    return { provenanceLabel };
  }
  return {
    distanceLabel: `${(leg.estimate.distanceMeters / 1000).toFixed(1)} km`,
    durationLabel: `${Math.round(leg.estimate.durationSeconds / 60)} min`,
    provenanceLabel,
  };
}
