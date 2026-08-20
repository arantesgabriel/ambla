import { deriveTripPhase, type Trip, type TripPhase } from "./trip.js";

export interface HomeContext {
  readonly phase?: TripPhase;
  readonly trip?: Trip;
}

const phasePriority: Record<TripPhase, number> = {
  ACTIVE: 0,
  UPCOMING: 1,
  PLANNING: 2,
  PAST: 3,
};

export function projectHome(trips: readonly Trip[], today: string): HomeContext {
  const open = trips.filter((trip) => trip.administrativeState === "OPEN");
  if (open.length === 0) {
    return {};
  }

  const ranked = [...open].sort((left, right) => {
    const leftPhase = deriveTripPhase(left, today);
    const rightPhase = deriveTripPhase(right, today);
    const phaseDelta = phasePriority[leftPhase] - phasePriority[rightPhase];
    if (phaseDelta !== 0) {
      return phaseDelta;
    }
    return right.updatedAt.getTime() - left.updatedAt.getTime();
  });
  const trip = ranked[0];
  if (!trip) {
    return {};
  }
  return { phase: deriveTripPhase(trip, today), trip };
}
