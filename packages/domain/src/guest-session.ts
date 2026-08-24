import { DomainError } from "./errors.js";
import { SESSION_ABSOLUTE_MS, SESSION_IDLE_MS } from "./session-policy.js";

export const GUEST_SESSION_STATES = ["ACTIVE", "REVOKED", "EXPIRED"] as const;
export const GUEST_SESSION_REFRESH_WINDOW_MS = 12 * 60 * 60 * 1000;
export type GuestSessionState = (typeof GUEST_SESSION_STATES)[number];

export interface GuestSession {
  readonly creationIntentHash?: string;
  readonly createdAt: Date;
  readonly expiresAt: Date;
  readonly guestIdentityId: string;
  readonly id: string;
  readonly lastActiveAt: Date;
  readonly participantId: string;
  readonly revokedAt?: Date;
  readonly tokenHash: string;
  readonly tripId: string;
}

export function createGuestSession(input: {
  creationIntentHash?: string;
  createdAt: Date;
  guestIdentityId: string;
  id: string;
  participantId: string;
  tokenHash: string;
  tripId: string;
}): GuestSession {
  if (input.tokenHash.length < 32) {
    throw new DomainError("Guest session secrets must be stored as hashes.");
  }
  return {
    ...(input.creationIntentHash ? { creationIntentHash: input.creationIntentHash } : {}),
    createdAt: input.createdAt,
    expiresAt: new Date(input.createdAt.getTime() + SESSION_ABSOLUTE_MS),
    guestIdentityId: input.guestIdentityId,
    id: input.id,
    lastActiveAt: input.createdAt,
    participantId: input.participantId,
    tokenHash: input.tokenHash,
    tripId: input.tripId,
  };
}

export function guestSessionState(session: GuestSession, now: Date): GuestSessionState {
  if (session.revokedAt) {
    return "REVOKED";
  }
  const idleExpired = now.getTime() - session.lastActiveAt.getTime() >= SESSION_IDLE_MS;
  const absoluteExpired = now.getTime() >= session.expiresAt.getTime();
  if (idleExpired || absoluteExpired) {
    return "EXPIRED";
  }
  return "ACTIVE";
}

export function isActiveGuestSession(session: GuestSession, now: Date): boolean {
  return guestSessionState(session, now) === "ACTIVE";
}

export function touchGuestSession(session: GuestSession, at: Date): GuestSession {
  if (!isActiveGuestSession(session, at)) {
    return session;
  }
  if (at.getTime() - session.lastActiveAt.getTime() < GUEST_SESSION_REFRESH_WINDOW_MS) {
    return session;
  }
  return { ...session, lastActiveAt: at };
}

export function revokeGuestSession(session: GuestSession, at: Date): GuestSession {
  if (session.revokedAt) {
    return session;
  }
  return { ...session, revokedAt: at };
}
