import { DomainError } from "./errors.js";

export const PACE_PREFERENCES = ["RELAXED", "BALANCED", "PACKED"] as const;
export type PacePreference = (typeof PACE_PREFERENCES)[number];

export const WALKING_PREFERENCES = ["LOW", "MODERATE", "HIGH"] as const;
export type WalkingPreference = (typeof WALKING_PREFERENCES)[number];

export const BUDGET_SENSITIVITIES = ["LOW", "MODERATE", "HIGH"] as const;
export type BudgetSensitivity = (typeof BUDGET_SENSITIVITIES)[number];

export interface TripProfile {
  readonly budgetSensitivity?: BudgetSensitivity;
  readonly earliestStart?: string;
  readonly interests: readonly string[];
  readonly latestEnd?: string;
  readonly pace?: PacePreference;
  readonly transportPreferences: readonly string[];
  readonly tripId: string;
  readonly walkingPreference?: WalkingPreference;
}

export interface ParticipantTripProfile {
  readonly budgetSensitivity?: BudgetSensitivity;
  readonly interests: readonly string[];
  readonly pace?: PacePreference;
  readonly tripParticipantId: string;
  readonly transportPreferences: readonly string[];
  readonly walkingPreference?: WalkingPreference;
}

export const CONSTRAINT_STRENGTHS = ["HARD"] as const;
export type ConstraintStrength = (typeof CONSTRAINT_STRENGTHS)[number];

export const CONSTRAINT_SCOPES = ["TRIP", "PARTICIPANT"] as const;
export type ConstraintScope = (typeof CONSTRAINT_SCOPES)[number];

export interface TravelConstraint {
  readonly createdByParticipantId?: string;
  readonly id: string;
  readonly scope: ConstraintScope;
  readonly source: "TRAVELER";
  readonly strength: ConstraintStrength;
  readonly targetId?: string;
  readonly tripId: string;
  readonly type: string;
  readonly value: string;
}

export interface PreferenceDisagreement {
  readonly field: "budgetSensitivity" | "pace" | "walkingPreference";
  readonly values: readonly string[];
}

export interface GroupTravelContext {
  readonly constraints: readonly TravelConstraint[];
  readonly disagreements: readonly PreferenceDisagreement[];
  readonly participantProfiles: readonly ParticipantTripProfile[];
  readonly tripProfile: TripProfile;
}

export interface EffectiveTravelContext {
  readonly constraints: readonly TravelConstraint[];
  readonly hierarchy: readonly [
    "confirmed",
    "hard-constraint",
    "priority",
    "preference",
    "opportunity",
  ];
  readonly preferences: {
    readonly participant: readonly ParticipantTripProfile[];
    readonly trip: TripProfile;
  };
}

export function createTripProfile(input: {
  budgetSensitivity?: BudgetSensitivity;
  earliestStart?: string;
  interests?: readonly string[];
  latestEnd?: string;
  pace?: PacePreference;
  transportPreferences?: readonly string[];
  tripId: string;
  walkingPreference?: WalkingPreference;
}): TripProfile {
  return {
    interests: normalizeLabels(input.interests),
    transportPreferences: normalizeLabels(input.transportPreferences),
    tripId: input.tripId,
    ...(input.budgetSensitivity === undefined
      ? {}
      : { budgetSensitivity: input.budgetSensitivity }),
    ...(input.earliestStart === undefined ? {} : { earliestStart: input.earliestStart }),
    ...(input.latestEnd === undefined ? {} : { latestEnd: input.latestEnd }),
    ...(input.pace === undefined ? {} : { pace: input.pace }),
    ...(input.walkingPreference === undefined
      ? {}
      : { walkingPreference: input.walkingPreference }),
  };
}

export function createParticipantTripProfile(input: {
  budgetSensitivity?: BudgetSensitivity;
  interests?: readonly string[];
  pace?: PacePreference;
  tripParticipantId: string;
  transportPreferences?: readonly string[];
  walkingPreference?: WalkingPreference;
}): ParticipantTripProfile {
  return {
    interests: normalizeLabels(input.interests),
    transportPreferences: normalizeLabels(input.transportPreferences),
    tripParticipantId: input.tripParticipantId,
    ...(input.budgetSensitivity === undefined
      ? {}
      : { budgetSensitivity: input.budgetSensitivity }),
    ...(input.pace === undefined ? {} : { pace: input.pace }),
    ...(input.walkingPreference === undefined
      ? {}
      : { walkingPreference: input.walkingPreference }),
  };
}

export function createTravelConstraint(input: {
  createdByParticipantId?: string;
  id: string;
  scope: ConstraintScope;
  targetId?: string;
  tripId: string;
  type: string;
  value: string;
}): TravelConstraint {
  const type = input.type.trim();
  const value = input.value.trim();
  if (type.length === 0 || value.length === 0) {
    throw new DomainError("A travel constraint needs a type and a value.");
  }
  if (input.scope === "PARTICIPANT" && !input.targetId) {
    throw new DomainError("A participant constraint must name its participant.");
  }
  return {
    id: input.id,
    scope: input.scope,
    source: "TRAVELER",
    strength: "HARD",
    tripId: input.tripId,
    type,
    value,
    ...(input.createdByParticipantId === undefined
      ? {}
      : { createdByParticipantId: input.createdByParticipantId }),
    ...(input.targetId === undefined ? {} : { targetId: input.targetId }),
  };
}

export function projectGroupTravelContext(input: {
  constraints: readonly TravelConstraint[];
  participantProfiles: readonly ParticipantTripProfile[];
  tripProfile: TripProfile;
}): GroupTravelContext {
  return {
    constraints: input.constraints.filter(
      (constraint) => constraint.tripId === input.tripProfile.tripId,
    ),
    disagreements: collectDisagreements(input.participantProfiles),
    participantProfiles: input.participantProfiles,
    tripProfile: input.tripProfile,
  };
}

export function projectEffectiveTravelContext(input: {
  constraints: readonly TravelConstraint[];
  participantProfiles: readonly ParticipantTripProfile[];
  tripProfile: TripProfile;
}): EffectiveTravelContext {
  return {
    constraints: [...input.constraints].sort((left, right) => {
      if (left.strength === right.strength) {
        return 0;
      }
      return left.strength === "HARD" ? -1 : 1;
    }),
    hierarchy: ["confirmed", "hard-constraint", "priority", "preference", "opportunity"],
    preferences: {
      participant: input.participantProfiles,
      trip: input.tripProfile,
    },
  };
}

export function constraintOutranksPreference(): boolean {
  return true;
}

function collectDisagreements(
  profiles: readonly ParticipantTripProfile[],
): PreferenceDisagreement[] {
  const fields = ["pace", "walkingPreference", "budgetSensitivity"] as const;
  const disagreements: PreferenceDisagreement[] = [];
  for (const field of fields) {
    const values = [
      ...new Set(
        profiles
          .map((profile) => profile[field])
          .filter((value): value is NonNullable<typeof value> => value !== undefined),
      ),
    ];
    if (values.length > 1) {
      disagreements.push({ field, values: values.map(String) });
    }
  }
  return disagreements;
}

function normalizeLabels(values: readonly string[] | undefined): string[] {
  return [
    ...new Set((values ?? []).map((value) => value.trim()).filter((value) => value.length > 0)),
  ];
}
