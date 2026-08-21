import type { DetourTolerance } from "./journey.js";
import type { RouteStopPurpose } from "./journey.js";

export interface SmartStopCandidate {
  readonly categories: readonly RouteStopPurpose[];
  readonly closed: boolean;
  readonly detourMinutes: number;
  readonly explanation: string;
  readonly id: string;
  readonly minutesAhead: number;
  readonly name: string;
  readonly priceLevel?: number;
  readonly rating?: number;
}

export function maxDetourMinutes(tolerance: DetourTolerance): number {
  if (tolerance === "MINIMAL") {
    return 8;
  }
  if (tolerance === "FLEXIBLE") {
    return 30;
  }
  return 15;
}

export function rankSmartStops(input: {
  candidates: readonly SmartStopCandidate[];
  combineNeeds?: readonly RouteStopPurpose[];
  detourTolerance: DetourTolerance;
}): SmartStopCandidate[] {
  const limit = maxDetourMinutes(input.detourTolerance);
  const needed = new Set(input.combineNeeds ?? []);
  return [...input.candidates]
    .filter((candidate) => {
      if (candidate.minutesAhead < 0) {
        return false;
      }
      if (candidate.closed) {
        return false;
      }
      if (candidate.detourMinutes > limit) {
        return false;
      }
      if (needed.size === 0) {
        return true;
      }
      return candidate.categories.some((purpose) => needed.has(purpose));
    })
    .map((candidate) =>
      needed.size > 1 &&
      needed.size === candidate.categories.filter((purpose) => needed.has(purpose)).length
        ? {
            ...candidate,
            explanation: `${candidate.explanation} Combines ${[...needed].join(" + ").toLowerCase()}.`,
          }
        : candidate,
    )
    .sort((left, right) => {
      const ahead = left.minutesAhead - right.minutesAhead;
      if (ahead !== 0) {
        return ahead;
      }
      const detour = left.detourMinutes - right.detourMinutes;
      if (detour !== 0) {
        return detour;
      }
      const fit = right.categories.length - left.categories.length;
      if (fit !== 0) {
        return fit;
      }
      return (right.rating ?? 0) - (left.rating ?? 0);
    });
}

export function smartStopImpact(input: {
  candidate: SmartStopCandidate;
  currentArrival?: string;
}): {
  changed: readonly string[];
  impact: string;
  kept: readonly string[];
  why: readonly string[];
} {
  return {
    changed: [
      `Add ${input.candidate.name} ~${input.candidate.minutesAhead} min ahead`,
      `+${input.candidate.detourMinutes} min detour`,
    ],
    impact: `${input.candidate.name} adds about ${input.candidate.detourMinutes} minutes.`,
    kept: input.currentArrival
      ? [`Protected arrival ${input.currentArrival}`]
      : ["Protected anchors stay in place"],
    why: [input.candidate.explanation],
  };
}
