import { DomainError } from "./errors.js";
import type { ParticipantAccessLevel } from "./participant.js";

export const SHARE_LINK_STATES = ["ACTIVE", "REVOKED", "EXPIRED"] as const;
export type ShareLinkState = (typeof SHARE_LINK_STATES)[number];

export interface TripShareLink {
  readonly accessLevel: ParticipantAccessLevel;
  readonly codeHash: string;
  readonly createdAt: Date;
  readonly createdByParticipantId: string;
  readonly expiresAt?: Date;
  readonly id: string;
  readonly revokedAt?: Date;
  readonly tokenHash: string;
  readonly tripId: string;
}

export function createTripShareLink(input: {
  accessLevel?: ParticipantAccessLevel;
  codeHash: string;
  createdAt: Date;
  createdByParticipantId: string;
  expiresAt?: Date;
  id: string;
  tokenHash: string;
  tripId: string;
}): TripShareLink {
  if (input.tokenHash.length < 32 || input.codeHash.length < 32) {
    throw new DomainError("Share secrets must be stored as hashes.");
  }
  if (input.expiresAt && input.expiresAt.getTime() <= input.createdAt.getTime()) {
    throw new DomainError("A share link cannot expire before it is created.");
  }
  return {
    accessLevel: input.accessLevel ?? "PARTICIPATE",
    codeHash: input.codeHash,
    createdAt: input.createdAt,
    createdByParticipantId: input.createdByParticipantId,
    id: input.id,
    tokenHash: input.tokenHash,
    tripId: input.tripId,
    ...(input.expiresAt === undefined ? {} : { expiresAt: input.expiresAt }),
  };
}

export function shareLinkState(link: TripShareLink, now: Date): ShareLinkState {
  if (link.revokedAt) {
    return "REVOKED";
  }
  if (link.expiresAt && now.getTime() >= link.expiresAt.getTime()) {
    return "EXPIRED";
  }
  return "ACTIVE";
}

export function isActiveShareLink(link: TripShareLink, now: Date): boolean {
  return shareLinkState(link, now) === "ACTIVE";
}

export function revokeShareLink(link: TripShareLink, at: Date): TripShareLink {
  if (link.revokedAt) {
    return link;
  }
  return { ...link, revokedAt: at };
}
