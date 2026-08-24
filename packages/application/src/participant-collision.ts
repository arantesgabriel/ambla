import { ConflictError } from "./errors.js";

export type CollisionAccessLevel = "VIEW" | "PARTICIPATE" | "EDIT";
export type CollisionParticipantState = "ACTIVE" | "LEFT" | "REMOVED";

export interface CollisionParticipant {
  readonly accessLevel: CollisionAccessLevel;
  readonly id: string;
  readonly isOwner: boolean;
  readonly joinedAt: Date;
  readonly state: CollisionParticipantState;
}

export interface ParticipantCollisionDecision {
  readonly accessLevel: CollisionAccessLevel;
  readonly absorbedId: string;
  readonly resolution: "OWNER_WINS" | "OLDEST_WINS";
  readonly state: CollisionParticipantState;
  readonly survivorId: string;
}

const accessRank: Record<CollisionAccessLevel, number> = { EDIT: 3, PARTICIPATE: 2, VIEW: 1 };
const stateRank: Record<CollisionParticipantState, number> = { ACTIVE: 1, LEFT: 2, REMOVED: 3 };

export function decideParticipantCollision(input: {
  readonly guest: CollisionParticipant;
  readonly user: CollisionParticipant;
}): ParticipantCollisionDecision {
  if (input.guest.isOwner && input.user.isOwner) {
    throw new ConflictError("Both participants cannot own the same Trip.");
  }
  const resolution = input.guest.isOwner || input.user.isOwner ? "OWNER_WINS" : "OLDEST_WINS";
  const survivor = input.guest.isOwner
    ? input.guest
    : input.user.isOwner
      ? input.user
      : [input.guest, input.user].sort(
          (left, right) =>
            left.joinedAt.getTime() - right.joinedAt.getTime() || left.id.localeCompare(right.id),
        )[0]!;
  const absorbed = survivor.id === input.guest.id ? input.user : input.guest;
  const activeAccess = [input.guest, input.user]
    .filter((participant) => participant.state === "ACTIVE")
    .map((participant) => participant.accessLevel)
    .sort((left, right) => accessRank[right] - accessRank[left])[0];
  const state = [input.guest.state, input.user.state].sort(
    (left, right) => stateRank[right] - stateRank[left],
  )[0]!;
  if (survivor.isOwner && state !== "ACTIVE") {
    throw new ConflictError(
      "An Owner collision cannot preserve an inactive state without violating Trip ownership.",
    );
  }
  return {
    accessLevel: activeAccess ?? survivor.accessLevel,
    absorbedId: absorbed.id,
    resolution,
    state,
    survivorId: survivor.id,
  };
}
