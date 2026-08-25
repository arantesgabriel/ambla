export type ExperienceCapabilityId =
  | "CREATE_TRIP"
  | "JOIN_TRIP"
  | "MANUAL_PLANNING"
  | "PERSIST_FIRST_TRIP"
  | "RECOVERY_SYNC"
  | "USE_AMBLA";

export interface ExperienceCapability {
  readonly id: ExperienceCapabilityId;
  readonly reason?: "REGISTER_FOR_MORE_AMBLA" | "REGISTER_FOR_RECOVERY" | "REGISTER_TO_CREATE_ANOTHER_TRIP";
  readonly state: "AVAILABLE" | "PREVIEW_ONLY" | "REGISTRATION_REQUIRED";
}

export function evaluateExperiencePolicy(input:
  | { readonly actorKind: "visitor"; readonly progressiveIdentityEnabled?: boolean }
  | {
      readonly actorKind: "guest";
      readonly guestAiAvailable: boolean;
      readonly guestCreatedTripOccupied: boolean;
    }
  | { readonly actorKind: "user" }
): readonly ExperienceCapability[] {
  if (input.actorKind === "visitor") {
    return [
      {
        id: "PERSIST_FIRST_TRIP",
        ...(input.progressiveIdentityEnabled === false
          ? { state: "REGISTRATION_REQUIRED" as const }
          : { state: "AVAILABLE" as const }),
      },
      { id: "JOIN_TRIP", state: "AVAILABLE" },
      { id: "MANUAL_PLANNING", state: "PREVIEW_ONLY" },
    ];
  }
  if (input.actorKind === "user") {
    return [
      { id: "CREATE_TRIP", state: "AVAILABLE" },
      { id: "JOIN_TRIP", state: "AVAILABLE" },
      { id: "MANUAL_PLANNING", state: "AVAILABLE" },
      { id: "USE_AMBLA", state: "AVAILABLE" },
      { id: "RECOVERY_SYNC", state: "AVAILABLE" },
    ];
  }
  return [
    {
      id: "CREATE_TRIP",
      ...(input.guestCreatedTripOccupied
        ? {
            reason: "REGISTER_TO_CREATE_ANOTHER_TRIP" as const,
            state: "REGISTRATION_REQUIRED" as const,
          }
        : { state: "AVAILABLE" as const }),
    },
    { id: "JOIN_TRIP", state: "AVAILABLE" },
    { id: "MANUAL_PLANNING", state: "AVAILABLE" },
    {
      id: "USE_AMBLA",
      ...(input.guestAiAvailable
        ? { state: "AVAILABLE" as const }
        : {
            reason: "REGISTER_FOR_MORE_AMBLA" as const,
            state: "REGISTRATION_REQUIRED" as const,
          }),
    },
    {
      id: "RECOVERY_SYNC",
      reason: "REGISTER_FOR_RECOVERY",
      state: "REGISTRATION_REQUIRED",
    },
  ];
}
