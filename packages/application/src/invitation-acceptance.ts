export type InvitationAcceptanceDecision =
  | "CREATE_PARTICIPANT"
  | "DENY_CAPACITY"
  | "DENY_INACTIVE"
  | "REUSE_PARTICIPANT";

/** Pure product-scope policy. TripPolicy still controls who may create/revoke links. */
export function evaluateInvitationAcceptance(input: {
  readonly existingParticipantState?: "ACTIVE" | "LEFT" | "REMOVED";
  readonly guestCreatedTrip: boolean;
  readonly quotaConsumed: boolean;
}): InvitationAcceptanceDecision {
  if (input.existingParticipantState === "ACTIVE") return "REUSE_PARTICIPANT";
  if (input.existingParticipantState) return "DENY_INACTIVE";
  if (input.guestCreatedTrip && input.quotaConsumed) return "DENY_CAPACITY";
  return "CREATE_PARTICIPANT";
}
