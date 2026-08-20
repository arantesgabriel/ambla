import { OwnerInvariantError } from "./errors.js";

export const PARTICIPANT_ACCESS_LEVELS = ["VIEW", "PARTICIPATE", "EDIT"] as const;
export type ParticipantAccessLevel = (typeof PARTICIPANT_ACCESS_LEVELS)[number];

export const PARTICIPANT_STATES = ["ACTIVE", "LEFT", "REMOVED"] as const;
export type ParticipantState = (typeof PARTICIPANT_STATES)[number];

export interface TripParticipant {
  readonly accessLevel: ParticipantAccessLevel;
  readonly displayName: string;
  readonly id: string;
  readonly isOwner: boolean;
  readonly joinedAt: Date;
  readonly leftAt?: Date;
  readonly removedAt?: Date;
  readonly state: ParticipantState;
  readonly tripId: string;
  readonly userId: string;
}

export function createOwnerParticipant(input: {
  displayName: string;
  id: string;
  joinedAt: Date;
  tripId: string;
  userId: string;
}): TripParticipant {
  return {
    accessLevel: "EDIT",
    displayName: input.displayName,
    id: input.id,
    isOwner: true,
    joinedAt: input.joinedAt,
    state: "ACTIVE",
    tripId: input.tripId,
    userId: input.userId,
  };
}

export function activeOwners(participants: readonly TripParticipant[]): TripParticipant[] {
  return participants.filter((participant) => participant.isOwner && participant.state === "ACTIVE");
}

export function assertExactlyOneActiveOwner(participants: readonly TripParticipant[]): void {
  if (activeOwners(participants).length !== 1) {
    throw new OwnerInvariantError();
  }
}

export function leaveTrip(participants: readonly TripParticipant[], participantId: string, at: Date): TripParticipant[] {
  return transitionParticipant(participants, participantId, (participant) => ({
    ...participant,
    leftAt: at,
    state: "LEFT" as const,
  }));
}

export function removeParticipant(
  participants: readonly TripParticipant[],
  participantId: string,
  at: Date,
): TripParticipant[] {
  return transitionParticipant(participants, participantId, (participant) => ({
    ...participant,
    removedAt: at,
    state: "REMOVED" as const,
  }));
}

function transitionParticipant(
  participants: readonly TripParticipant[],
  participantId: string,
  update: (participant: TripParticipant) => TripParticipant,
): TripParticipant[] {
  const next = participants.map((participant) =>
    participant.id === participantId ? update(participant) : participant,
  );
  assertExactlyOneActiveOwner(next);
  return next;
}
