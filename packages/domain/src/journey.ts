import { InvalidRoutePlanError } from "./errors.js";
import { createFlexibilityProfile, type FlexibilityProfile } from "./flexibility.js";
import { addClockMinutes, type FuelContext, type WeatherContext } from "./today.js";
import type { TravelLeg } from "./travel-leg.js";

export const STOP_PREFERENCES = ["FEW", "BALANCED", "FREQUENT"] as const;
export type StopPreference = (typeof STOP_PREFERENCES)[number];

export const DETOUR_TOLERANCES = ["MINIMAL", "MODERATE", "FLEXIBLE"] as const;
export type DetourTolerance = (typeof DETOUR_TOLERANCES)[number];

export const NIGHT_DRIVING_PREFERENCES = ["AVOID", "ACCEPT", "UNSPECIFIED"] as const;
export type NightDrivingPreference = (typeof NIGHT_DRIVING_PREFERENCES)[number];

export const INTERESTING_STOPS_PREFERENCES = ["NONE", "OCCASIONAL", "OPEN"] as const;
export type InterestingStopsPreference = (typeof INTERESTING_STOPS_PREFERENCES)[number];

export const ENERGY_TYPES = [
  "GASOLINE",
  "ETHANOL",
  "DIESEL",
  "HYBRID",
  "ELECTRIC",
  "UNKNOWN",
] as const;
export type EnergyType = (typeof ENERGY_TYPES)[number];

export const ROUTE_STOP_PURPOSES = [
  "COFFEE",
  "MEAL",
  "REST",
  "FUEL",
  "CHARGE",
  "BATHROOM",
  "OVERNIGHT",
  "EXPERIENCE",
  "PICKUP",
  "CUSTOM",
] as const;
export type RouteStopPurpose = (typeof ROUTE_STOP_PURPOSES)[number];

export const ROUTE_STOP_STATES = [
  "SUGGESTED",
  "PLANNED",
  "CONFIRMED",
  "SKIPPED",
  "COMPLETED",
] as const;
export type RouteStopState = (typeof ROUTE_STOP_STATES)[number];

export interface VehicleContext {
  readonly averageConsumption?: number;
  readonly energyType: EnergyType;
}

export interface RoadJourneyProfile {
  readonly detourTolerance: DetourTolerance;
  readonly driverParticipantIds: readonly string[];
  readonly interestingStopsPreference: InterestingStopsPreference;
  readonly nightDrivingPreference: NightDrivingPreference;
  readonly stopPreference: StopPreference;
  readonly travelLegId: string;
  readonly vehicleContext: VehicleContext;
}

export interface RouteStop {
  readonly flexibilityProfile: FlexibilityProfile;
  readonly id: string;
  readonly placeId?: string;
  readonly plannedDurationMinutes?: number;
  readonly plannedWindow?: string;
  readonly position: number;
  readonly purposes: readonly RouteStopPurpose[];
  readonly routePlanId?: string;
  readonly state: RouteStopState;
  readonly title: string;
  readonly travelLegId: string;
}

export interface RoutePlan {
  readonly active: boolean;
  readonly createdAt: Date;
  readonly distanceMeters?: number;
  readonly drivingDurationSeconds?: number;
  readonly estimatedArrival?: string;
  readonly estimatedDeparture?: string;
  readonly estimatedJourneyDurationSeconds?: number;
  readonly id: string;
  readonly routeGeometryReference?: string;
  readonly source: string;
  readonly travelLegId: string;
  readonly version: number;
}

export interface JourneyNextStop {
  readonly directionsHref?: string;
  readonly protected: boolean;
  readonly timeAheadLabel?: string;
  readonly timeLabel: string;
  readonly title: string;
}

export interface JourneyProjection {
  readonly activePlanId: string;
  readonly arrivalLabel: string;
  readonly anchor?: JourneyNextStop;
  readonly degraded: boolean;
  readonly destinationTitle: string;
  readonly distanceLabel?: string;
  readonly drivingTimeLabel: string;
  readonly journeyTimeLabel: string;
  readonly nextStop?: JourneyNextStop;
  readonly originTitle: string;
  readonly planVersion: number;
  readonly profile: RoadJourneyProfile;
  readonly providersAvailable: { readonly routes: boolean };
  readonly state: TravelLeg["state"];
  readonly stops: readonly RouteStop[];
  readonly travelLegId: string;
  readonly tripId: string;
  readonly weather?: WeatherContext;
  readonly fuel?: FuelContext;
}

export function createVehicleContext(input: Partial<VehicleContext> = {}): VehicleContext {
  return {
    energyType: input.energyType ?? "UNKNOWN",
    ...(input.averageConsumption === undefined
      ? {}
      : { averageConsumption: input.averageConsumption }),
  };
}

export function createRoadJourneyProfile(input: {
  detourTolerance?: DetourTolerance;
  driverParticipantIds?: readonly string[];
  interestingStopsPreference?: InterestingStopsPreference;
  nightDrivingPreference?: NightDrivingPreference;
  stopPreference?: StopPreference;
  travelLegId: string;
  vehicleContext?: Partial<VehicleContext>;
}): RoadJourneyProfile {
  return {
    detourTolerance: input.detourTolerance ?? "MODERATE",
    driverParticipantIds: input.driverParticipantIds ?? [],
    interestingStopsPreference: input.interestingStopsPreference ?? "OCCASIONAL",
    nightDrivingPreference: input.nightDrivingPreference ?? "AVOID",
    stopPreference: input.stopPreference ?? "BALANCED",
    travelLegId: input.travelLegId,
    vehicleContext: createVehicleContext(input.vehicleContext),
  };
}

export function createRouteStop(input: {
  flexibilityProfile?: FlexibilityProfile;
  id: string;
  placeId?: string;
  plannedDurationMinutes?: number;
  plannedWindow?: string;
  position?: number;
  purposes?: readonly RouteStopPurpose[];
  routePlanId?: string;
  state?: RouteStopState;
  title: string;
  travelLegId: string;
}): RouteStop {
  const title = input.title.trim();
  if (title.length === 0) {
    throw new InvalidRoutePlanError("A route stop needs a name.");
  }
  return {
    flexibilityProfile: input.flexibilityProfile ?? createFlexibilityProfile(),
    id: input.id,
    position: input.position ?? 0,
    purposes: input.purposes ?? ["CUSTOM"],
    state: input.state ?? "PLANNED",
    title,
    travelLegId: input.travelLegId,
    ...(input.placeId === undefined ? {} : { placeId: input.placeId }),
    ...(input.plannedDurationMinutes === undefined
      ? {}
      : { plannedDurationMinutes: input.plannedDurationMinutes }),
    ...(input.plannedWindow === undefined ? {} : { plannedWindow: input.plannedWindow }),
    ...(input.routePlanId === undefined ? {} : { routePlanId: input.routePlanId }),
  };
}

export function isRouteAnchor(stop: RouteStop): boolean {
  return (
    stop.purposes.includes("PICKUP") ||
    (stop.flexibilityProfile.place === "FIXED" && stop.flexibilityProfile.startTime === "FIXED")
  );
}

export function createRoutePlan(input: {
  active?: boolean;
  createdAt: Date;
  distanceMeters?: number;
  drivingDurationSeconds?: number;
  estimatedArrival?: string;
  estimatedDeparture?: string;
  estimatedJourneyDurationSeconds?: number;
  id: string;
  routeGeometryReference?: string;
  source: string;
  travelLegId: string;
  version?: number;
}): RoutePlan {
  const version = input.version ?? 1;
  if (version < 1) {
    throw new InvalidRoutePlanError("A route plan version starts at 1.");
  }
  return {
    active: input.active ?? true,
    createdAt: input.createdAt,
    id: input.id,
    source: input.source,
    travelLegId: input.travelLegId,
    version,
    ...(input.distanceMeters === undefined ? {} : { distanceMeters: input.distanceMeters }),
    ...(input.drivingDurationSeconds === undefined
      ? {}
      : { drivingDurationSeconds: input.drivingDurationSeconds }),
    ...(input.estimatedArrival === undefined ? {} : { estimatedArrival: input.estimatedArrival }),
    ...(input.estimatedDeparture === undefined
      ? {}
      : { estimatedDeparture: input.estimatedDeparture }),
    ...(input.estimatedJourneyDurationSeconds === undefined
      ? {}
      : { estimatedJourneyDurationSeconds: input.estimatedJourneyDurationSeconds }),
    ...(input.routeGeometryReference === undefined
      ? {}
      : { routeGeometryReference: input.routeGeometryReference }),
  };
}

export function replanRoutePlan(input: {
  createdAt: Date;
  current: RoutePlan;
  distanceMeters?: number;
  drivingDurationSeconds?: number;
  estimatedArrival?: string;
  estimatedDeparture?: string;
  estimatedJourneyDurationSeconds?: number;
  id: string;
  routeGeometryReference?: string;
  source?: string;
}): { next: RoutePlan; previous: RoutePlan } {
  const previous = { ...input.current, active: false };
  const next = createRoutePlan({
    createdAt: input.createdAt,
    id: input.id,
    source: input.source ?? input.current.source,
    travelLegId: input.current.travelLegId,
    version: input.current.version + 1,
    ...(input.distanceMeters === undefined
      ? input.current.distanceMeters === undefined
        ? {}
        : { distanceMeters: input.current.distanceMeters }
      : { distanceMeters: input.distanceMeters }),
    ...(input.drivingDurationSeconds === undefined
      ? input.current.drivingDurationSeconds === undefined
        ? {}
        : { drivingDurationSeconds: input.current.drivingDurationSeconds }
      : { drivingDurationSeconds: input.drivingDurationSeconds }),
    ...(input.estimatedArrival === undefined
      ? input.current.estimatedArrival === undefined
        ? {}
        : { estimatedArrival: input.current.estimatedArrival }
      : { estimatedArrival: input.estimatedArrival }),
    ...(input.estimatedDeparture === undefined
      ? input.current.estimatedDeparture === undefined
        ? {}
        : { estimatedDeparture: input.current.estimatedDeparture }
      : { estimatedDeparture: input.estimatedDeparture }),
    ...(input.estimatedJourneyDurationSeconds === undefined
      ? input.current.estimatedJourneyDurationSeconds === undefined
        ? {}
        : { estimatedJourneyDurationSeconds: input.current.estimatedJourneyDurationSeconds }
      : { estimatedJourneyDurationSeconds: input.estimatedJourneyDurationSeconds }),
    ...(input.routeGeometryReference === undefined
      ? input.current.routeGeometryReference === undefined
        ? {}
        : { routeGeometryReference: input.current.routeGeometryReference }
      : { routeGeometryReference: input.routeGeometryReference }),
  });
  return { next, previous };
}

export function selectActiveRoutePlan(plans: readonly RoutePlan[]): RoutePlan | undefined {
  const forLeg = [...plans].sort((left, right) => right.version - left.version);
  return forLeg.find((plan) => plan.active) ?? forLeg[0];
}

export function copyStopsToPlan(stops: readonly RouteStop[], routePlanId: string): RouteStop[] {
  return stops
    .filter((stop) => stop.state !== "SUGGESTED")
    .map((stop) => ({ ...stop, routePlanId }));
}

export function projectJourney(input: {
  destinationTitle: string;
  originTitle: string;
  plan: RoutePlan;
  profile: RoadJourneyProfile;
  providersAvailable?: { routes?: boolean };
  stops: readonly RouteStop[];
  travelLeg: TravelLeg;
}): JourneyProjection {
  const stops = [...input.stops].sort((left, right) => left.position - right.position);
  const upcoming = stops.find(
    (entry) => entry.state !== "COMPLETED" && entry.state !== "SKIPPED" && entry.position > 0,
  );
  const anchorStop = stops.find(isRouteAnchor);
  const driving = input.plan.drivingDurationSeconds;
  const journeySeconds =
    input.plan.estimatedJourneyDurationSeconds ??
    (driving === undefined ? undefined : driving + stopMinutes(stops) * 60);
  const arrival =
    input.plan.estimatedArrival ??
    (input.plan.estimatedDeparture && journeySeconds !== undefined
      ? addClockMinutes(input.plan.estimatedDeparture, Math.round(journeySeconds / 60))
      : undefined);
  return {
    activePlanId: input.plan.id,
    arrivalLabel: arrival ? `Arrive ~${arrival}` : "Arrival not set",
    degraded: input.providersAvailable?.routes === false,
    destinationTitle: input.destinationTitle,
    drivingTimeLabel: driving === undefined ? "Driving time unavailable" : formatDriving(driving),
    journeyTimeLabel:
      journeySeconds === undefined ? "Journey time unavailable" : formatJourney(journeySeconds),
    originTitle: input.originTitle,
    planVersion: input.plan.version,
    profile: input.profile,
    providersAvailable: { routes: input.providersAvailable?.routes ?? true },
    state: input.travelLeg.state,
    stops,
    travelLegId: input.travelLeg.id,
    tripId: input.travelLeg.tripId,
    ...(input.plan.distanceMeters === undefined
      ? {}
      : { distanceLabel: `${Math.round(input.plan.distanceMeters / 1000)} km` }),
    ...(upcoming === undefined ? {} : { nextStop: toNextStop(upcoming) }),
    ...(anchorStop === undefined ? {} : { anchor: toNextStop(anchorStop) }),
  };
}

function stopMinutes(stops: readonly RouteStop[]): number {
  return stops
    .filter((stop) => stop.position > 0 && stop.state !== "SKIPPED" && stop.state !== "COMPLETED")
    .reduce((total, stop) => total + (stop.plannedDurationMinutes ?? 0), 0);
}

function toNextStop(stop: RouteStop): JourneyNextStop {
  return {
    protected: isRouteAnchor(stop),
    timeLabel: stop.plannedWindow ?? (isRouteAnchor(stop) ? "Fixed time" : "Time not set"),
    title: stop.title,
  };
}

function formatDriving(seconds: number): string {
  return `~${formatClockSpan(seconds)} driving`;
}

function formatJourney(seconds: number): string {
  return `~${formatClockSpan(seconds)} journey`;
}

function formatClockSpan(seconds: number): string {
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) {
    return `${minutes} min`;
  }
  if (minutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h${String(minutes).padStart(2, "0")}`;
}
