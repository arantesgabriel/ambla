import { describe, expect, it } from "vitest";

import { createGuestIdentity } from "./guest-identity.js";
import { createGuestSession, revokeGuestSession } from "./guest-session.js";
import { classifyGuestLifecycle } from "./guest-lifecycle.js";
import { createTripParticipant } from "./participant.js";
import { openPrivateTrip } from "./trip.js";

const now = new Date("2026-08-20T12:00:00.000Z");
const guest = createGuestIdentity({
  createdAt: now,
  displayName: "Ana",
  id: "guest-ana",
});

function tripForGuest() {
  const owner = createTripParticipant({
    accessLevel: "EDIT",
    displayName: "Ana",
    guestIdentityId: guest.id,
    id: "owner-1",
    isOwner: true,
    joinedAt: now,
    tripId: "trip-1",
  });
  const trip = {
    ...openPrivateTrip({
      createdAt: now,
      defaultCurrency: "USD",
      id: "trip-1",
      name: "Lisbon",
      ownerParticipantId: owner.id,
    }),
    creationOrigin: "GUEST" as const,
    guestCreatedByIdentityId: guest.id,
  };
  return { owner, trip };
}

describe("Guest lifecycle clocks", () => {
  it("keeps idle, absolute, recovery and soft-expiry independent", () => {
    const { owner, trip } = tripForGuest();
    const session = createGuestSession({
      createdAt: now,
      guestIdentityId: guest.id,
      id: "session-1",
      participantId: owner.id,
      tokenHash: "c".repeat(64),
      tripId: trip.id,
    });
    const afterLogout = classifyGuestLifecycle({
      guest,
      now: new Date("2026-08-21T12:00:00.000Z"),
      participants: [owner],
      sessions: [revokeGuestSession(session, new Date("2026-08-21T12:00:00.000Z"))],
      trips: [trip],
    });
    expect(afterLogout.phase).toBe("RECOVERABLE");
    expect(afterLogout.wouldReleaseQuota).toBe(false);

    const afterRecovery = classifyGuestLifecycle({
      guest,
      now: new Date(afterLogout.recoveryUntil!.getTime()),
      participants: [owner],
      sessions: [revokeGuestSession(session, new Date("2026-08-21T12:00:00.000Z"))],
      trips: [trip],
    });
    expect(afterRecovery.phase).toBe("SOFT_EXPIRED");

    const afterSoft = classifyGuestLifecycle({
      guest,
      now: new Date(afterRecovery.softExpiryUntil!.getTime()),
      participants: [owner],
      sessions: [revokeGuestSession(session, new Date("2026-08-21T12:00:00.000Z"))],
      trips: [trip],
    });
    expect(afterSoft.phase).toBe("IRRECOVERABLE");
  });

  it("never releases the Guest slot because a Trip is archived, cancelled or past", () => {
    const { owner, trip } = tripForGuest();
    const archived = { ...trip, administrativeState: "ARCHIVED" as const };
    const snapshot = classifyGuestLifecycle({
      guest,
      now,
      participants: [owner],
      sessions: [
        createGuestSession({
          createdAt: now,
          guestIdentityId: guest.id,
          id: "session-1",
          participantId: owner.id,
          tokenHash: "c".repeat(64),
          tripId: trip.id,
        }),
      ],
      trips: [archived],
    });
    expect(snapshot.wouldReleaseQuota).toBe(false);
    expect(snapshot.phase).toBe("ACCESSIBLE");
  });

  it("classifies claimed identities on User retention, not Guest purge", () => {
    const claimed = { ...guest, claimedAt: now, claimedByUserId: "user-ana" };
    const snapshot = classifyGuestLifecycle({
      guest: claimed,
      now,
      participants: [],
      sessions: [],
      trips: [],
    });
    expect(snapshot.phase).toBe("CLAIMED");
    expect(snapshot.wouldPreserveSharedHistory).toBe(true);
    expect(snapshot.wouldReleaseQuota).toBe(false);
  });
});
