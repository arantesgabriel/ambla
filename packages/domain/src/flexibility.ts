import { DomainError } from "./errors.js";

export const FLEXIBILITY_DIMENSIONS = [
  "place",
  "date",
  "startTime",
  "endTime",
  "duration",
  "participants",
] as const;
export type FlexibilityDimension = (typeof FLEXIBILITY_DIMENSIONS)[number];

export const FLEXIBILITY_VALUES = ["FIXED", "FLEXIBLE", "UNSPECIFIED"] as const;
export type FlexibilityValue = (typeof FLEXIBILITY_VALUES)[number];

export interface FlexibilityProfile {
  readonly date: FlexibilityValue;
  readonly duration: FlexibilityValue;
  readonly endTime: FlexibilityValue;
  readonly participants: FlexibilityValue;
  readonly place: FlexibilityValue;
  readonly startTime: FlexibilityValue;
}

export const UNSPECIFIED_FLEXIBILITY: FlexibilityProfile = {
  date: "UNSPECIFIED",
  duration: "UNSPECIFIED",
  endTime: "UNSPECIFIED",
  participants: "UNSPECIFIED",
  place: "UNSPECIFIED",
  startTime: "UNSPECIFIED",
};

export function createFlexibilityProfile(
  input: Partial<FlexibilityProfile> = {},
): FlexibilityProfile {
  return {
    date: input.date ?? "UNSPECIFIED",
    duration: input.duration ?? "UNSPECIFIED",
    endTime: input.endTime ?? "UNSPECIFIED",
    participants: input.participants ?? "UNSPECIFIED",
    place: input.place ?? "UNSPECIFIED",
    startTime: input.startTime ?? "UNSPECIFIED",
  };
}

export function isDimensionFixed(
  profile: FlexibilityProfile,
  dimension: FlexibilityDimension,
): boolean {
  return profile[dimension] === "FIXED";
}

/** Unspecified is not permission to treat the field as changeable official truth. */
export function isDimensionOpenToChange(
  profile: FlexibilityProfile,
  dimension: FlexibilityDimension,
): boolean {
  return profile[dimension] === "FLEXIBLE";
}

export function assertDimensionMayChange(
  profile: FlexibilityProfile,
  dimension: FlexibilityDimension,
  label: string = dimension,
): void {
  if (isDimensionFixed(profile, dimension)) {
    throw new DomainError(`The ${label} is fixed and cannot change.`);
  }
}

export function mergeFlexibility(
  current: FlexibilityProfile,
  patch: Partial<FlexibilityProfile>,
): FlexibilityProfile {
  return createFlexibilityProfile({ ...current, ...patch });
}
