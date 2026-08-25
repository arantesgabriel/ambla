import { SESSION_ABSOLUTE_MS, SESSION_IDLE_MS } from "./session-policy.js";
import { guestSessionState, type GuestSession } from "./guest-session.js";
import type { GuestIdentity } from "./guest-identity.js";
import type { Trip } from "./trip.js";
import type { TripParticipant } from "./participant.js";

export const GUEST_RECOVERY_WINDOW_MS = SESSION_ABSOLUTE_MS;
export const GUEST_SOFT_EXPIRY_MS = SESSION_IDLE_MS;

export const GUEST_LIFECYCLE_PHASES = [
  "ACCESSIBLE",
  "RECOVERABLE",
  "SOFT_EXPIRED",
  "IRRECOVERABLE",
  "CLAIMED",
] as const;
export type GuestLifecyclePhase = (typeof GUEST_LIFECYCLE_PHASES)[number];

export interface GuestLifecycleSnapshot {
  readonly lastSessionEndedAt?: Date;
  readonly phase: GuestLifecyclePhase;
  readonly recoveryUntil?: Date;
  readonly softExpiryUntil?: Date;
  readonly wouldAnonymizeSharedHistory: boolean;
  readonly wouldPreserveSharedHistory: boolean;
  readonly wouldReleaseQuota: boolean;
}

export function sessionEndedAt(session: GuestSession, now: Date): Date | undefined {
  if (guestSessionState(session, now) === "ACTIVE") {
    return undefined;
  }
  if (session.revokedAt) {
    return session.revokedAt;
  }
  const idleEnd = new Date(session.lastActiveAt.getTime() + SESSION_IDLE_MS);
  return idleEnd.getTime() < session.expiresAt.getTime() ? idleEnd : session.expiresAt;
}

export function classifyGuestLifecycle(input: {
  readonly guest: GuestIdentity;
  readonly now: Date;
  readonly participants: readonly TripParticipant[];
  readonly sessions: readonly GuestSession[];
  readonly trips: readonly Trip[];
}): GuestLifecycleSnapshot {
  if (input.guest.claimedByUserId) {
    return {
      phase: "CLAIMED",
      wouldAnonymizeSharedHistory: false,
      wouldPreserveSharedHistory: true,
      wouldReleaseQuota: false,
    };
  }
  const accessible = input.sessions.some(
    (session) => guestSessionState(session, input.now) === "ACTIVE",
  );
  const ended = input.sessions
    .map((session) => sessionEndedAt(session, input.now))
    .filter((value): value is Date => value !== undefined)
    .sort((left, right) => right.getTime() - left.getTime())[0];
  const recoveryUntil = ended
    ? new Date(ended.getTime() + GUEST_RECOVERY_WINDOW_MS)
    : undefined;
  const softExpiryUntil = recoveryUntil
    ? new Date(recoveryUntil.getTime() + GUEST_SOFT_EXPIRY_MS)
    : undefined;
  const sharedOnOthersTrip = input.participants.some((participant) => {
    const trip = input.trips.find((entry) => entry.id === participant.tripId);
    return (
      participant.state === "ACTIVE" &&
      trip !== undefined &&
      trip.guestCreatedByIdentityId !== input.guest.id
    );
  });
  const guestCreatedWithCompanions = input.trips.some(
    (trip) =>
      trip.guestCreatedByIdentityId === input.guest.id &&
      input.participants.filter(
        (participant) => participant.tripId === trip.id && participant.state === "ACTIVE",
      ).length > 1,
  );
  const archiveCancelOrPast = input.trips.some(
    (trip) =>
      trip.guestCreatedByIdentityId === input.guest.id &&
      (trip.administrativeState === "ARCHIVED" || trip.administrativeState === "CANCELLED"),
  );
  void archiveCancelOrPast;
  if (accessible) {
    return {
      ...(ended ? { lastSessionEndedAt: ended } : {}),
      phase: "ACCESSIBLE",
      ...(recoveryUntil ? { recoveryUntil } : {}),
      ...(softExpiryUntil ? { softExpiryUntil } : {}),
      wouldAnonymizeSharedHistory: guestCreatedWithCompanions,
      wouldPreserveSharedHistory: sharedOnOthersTrip,
      wouldReleaseQuota: false,
    };
  }
  let phase: GuestLifecyclePhase = "IRRECOVERABLE";
  if (recoveryUntil && input.now.getTime() < recoveryUntil.getTime()) {
    phase = "RECOVERABLE";
  } else if (softExpiryUntil && input.now.getTime() < softExpiryUntil.getTime()) {
    phase = "SOFT_EXPIRED";
  }
  return {
    ...(ended ? { lastSessionEndedAt: ended } : {}),
    phase,
    ...(recoveryUntil ? { recoveryUntil } : {}),
    ...(softExpiryUntil ? { softExpiryUntil } : {}),
    wouldAnonymizeSharedHistory: guestCreatedWithCompanions,
    wouldPreserveSharedHistory: sharedOnOthersTrip,
    wouldReleaseQuota: false,
  };
}
