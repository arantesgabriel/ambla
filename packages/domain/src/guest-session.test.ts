import { describe, expect, it } from "vitest";

import { createGuestSession, touchGuestSession } from "./guest-session.js";

const createdAt = new Date("2026-08-23T00:00:00.000Z");
const session = createGuestSession({
  createdAt,
  guestIdentityId: "guest-ana",
  id: "session-ana",
  participantId: "participant-ana",
  tokenHash: "a".repeat(64),
  tripId: "trip-ana",
});

describe("GuestSession activity refresh", () => {
  it("refreshes only after the technical activity window", () => {
    expect(touchGuestSession(session, new Date("2026-08-23T11:59:59.000Z"))).toBe(session);
    expect(touchGuestSession(session, new Date("2026-08-23T12:00:00.000Z"))).toMatchObject({
      lastActiveAt: new Date("2026-08-23T12:00:00.000Z"),
    });
  });
});
