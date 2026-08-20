import { DomainError, OwnerInvariantError } from "./errors.js";

export const PARTICIPANT_ACCESS_LEVELS = ["VIEW", "PARTICIPATE", "EDIT"] as const;
export type ParticipantAccessLevel = (typeof PARTICIPANT_ACCESS_LEVELS)[number];

export const PARTICIPANT_STATES = ["ACTIVE", "LEFT", "REMOVED"] as const;
export type ParticipantState = (typeof PARTICIPANT_STATES)[number];

export interface TripParticipant {
  readonly accessLevel: ParticipantAccessLevel;
  readonly displayName: string;
  readonly guestIdentityId?: string;
  readonly id: string;
  readonly isOwner: boolean;
  readonly joinedAt: Date;
  readonly leftAt?: Date;
  readonly removedAt?: Date;
  readonly state: ParticipantState;
  readonly tripId: string;
  readonly userId?: string;
}

function assertIdentity(participant: Pick<TripParticipant, "guestIdentityId" | "userId">): void {
  if (!participant.userId && !participant.guestIdentityId) {
    throw new DomainError("A participant must be a User or a GuestIdentity.");
  }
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

export function createTripParticipant(input: {
  accessLevel?: ParticipantAccessLevel;
  displayName: string;
  guestIdentityId?: string;
  id: string;
  isOwner?: boolean;
  joinedAt: Date;
  tripId: string;
  userId?: string;
}): TripParticipant {
  const displayName = input.displayName.trim();
  if (displayName.length === 0) {
    throw new DomainError("A traveler needs a name.");
  }
  const participant: TripParticipant = {
    accessLevel: input.accessLevel ?? "PARTICIPATE",
    displayName,
    id: input.id,
    isOwner: input.isOwner ?? false,
    joinedAt: input.joinedAt,
    state: "ACTIVE",
    tripId: input.tripId,
    ...(input.guestIdentityId === undefined ? {} : { guestIdentityId: input.guestIdentityId }),
    ...(input.userId === undefined ? {} : { userId: input.userId }),
  };
  assertIdentity(participant);
  return participant;
}

export function claimParticipant(participant: TripParticipant, userId: string): TripParticipant {
  if (participant.userId && participant.userId !== userId) {
    throw new DomainError("This participant already belongs to another account.");
  }
  return {
    ...participant,
    userId,
  };
}

export function changeParticipantAccess(
  participants: readonly TripParticipant[],
  participantId: string,
  accessLevel: ParticipantAccessLevel,
): TripParticipant[] {
  return replaceParticipant(participants, participantId, (participant) => ({
    ...participant,
    accessLevel,
  }));
}

export function transferOwnership(
  participants: readonly TripParticipant[],
  toParticipantId: string,
): TripParticipant[] {
  const current = activeOwners(participants)[0];
  const nextOwner = participants.find((participant) => participant.id === toParticipantId);
  if (!current || !nextOwner || nextOwner.state !== "ACTIVE") {
    throw new OwnerInvariantError("Ownership can only move to an active traveler.");
  }
  const next = participants.map((participant) => {
    if (participant.id === current.id) {
      return { ...participant, isOwner: false };
    }
    if (participant.id === toParticipantId) {
      return { ...participant, accessLevel: "EDIT" as const, isOwner: true };
    }
    return participant;
  });
  assertExactlyOneActiveOwner(next);
  return next;
}

export function activeOwners(participants: readonly TripParticipant[]): TripParticipant[] {
  return participants.filter(
    (participant) => participant.isOwner && participant.state === "ACTIVE",
  );
}

export function assertExactlyOneActiveOwner(participants: readonly TripParticipant[]): void {
  if (activeOwners(participants).length !== 1) {
    throw new OwnerInvariantError();
  }
}

export function leaveTrip(
  participants: readonly TripParticipant[],
  participantId: string,
  at: Date,
): TripParticipant[] {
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

function replaceParticipant(
  participants: readonly TripParticipant[],
  participantId: string,
  update: (participant: TripParticipant) => TripParticipant,
): TripParticipant[] {
  if (!participants.some((participant) => participant.id === participantId)) {
    throw new DomainError("That traveler is not on this trip.");
  }
  return participants.map((participant) =>
    participant.id === participantId ? update(participant) : participant,
  );
}

function transitionParticipant(
  participants: readonly TripParticipant[],
  participantId: string,
  update: (participant: TripParticipant) => TripParticipant,
): TripParticipant[] {
  const next = replaceParticipant(participants, participantId, update);
  assertExactlyOneActiveOwner(next);
  return next;
}
