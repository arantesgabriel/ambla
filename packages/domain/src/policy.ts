import { ForbiddenCollaborationError } from "./errors.js";
import type { ParticipantAccessLevel, TripParticipant } from "./participant.js";

export const TRIP_ACTIONS = [
  "read",
  "contributeOwnPriority",
  "contributeInbox",
  "editOwnProfile",
  "editOfficialPlan",
  "manageBookings",
  "manageTripProfile",
  "manageParticipants",
  "manageSharing",
  "administerTrip",
] as const;

export type TripAction = (typeof TRIP_ACTIONS)[number];

export type TripPermissionMatrix = Record<TripAction, boolean>;

const accessActions: Record<ParticipantAccessLevel, readonly TripAction[]> = {
  EDIT: [
    "read",
    "contributeOwnPriority",
    "contributeInbox",
    "editOwnProfile",
    "editOfficialPlan",
    "manageBookings",
    "manageTripProfile",
  ],
  PARTICIPATE: ["read", "contributeOwnPriority", "contributeInbox", "editOwnProfile"],
  VIEW: ["read"],
};

const ownerActions: readonly TripAction[] = [
  "manageParticipants",
  "manageSharing",
  "administerTrip",
];

export function permissionsFor(participant: TripParticipant): TripPermissionMatrix {
  const allowed = new Set<TripAction>();
  if (participant.state === "ACTIVE") {
    for (const action of accessActions[participant.accessLevel]) {
      allowed.add(action);
    }
    if (participant.isOwner) {
      for (const action of ownerActions) {
        allowed.add(action);
      }
      for (const action of accessActions.EDIT) {
        allowed.add(action);
      }
    }
  }
  return Object.fromEntries(
    TRIP_ACTIONS.map((action) => [action, allowed.has(action)]),
  ) as TripPermissionMatrix;
}

export function canPerform(participant: TripParticipant, action: TripAction): boolean {
  return permissionsFor(participant)[action];
}

export function assertCanPerform(participant: TripParticipant, action: TripAction): void {
  if (!canPerform(participant, action)) {
    throw new ForbiddenCollaborationError();
  }
}
