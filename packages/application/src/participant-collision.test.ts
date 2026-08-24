import { describe, expect, it } from "vitest";

import { decideParticipantCollision } from "./participant-collision.js";

const guest = {
  accessLevel: "PARTICIPATE" as const,
  id: "participant-guest",
  isOwner: false,
  joinedAt: new Date("2026-01-01T00:00:00.000Z"),
  state: "ACTIVE" as const,
};
const user = {
  accessLevel: "EDIT" as const,
  id: "participant-user",
  isOwner: false,
  joinedAt: new Date("2026-02-01T00:00:00.000Z"),
  state: "ACTIVE" as const,
};

describe("participant collision policy", () => {
  it("keeps the only Owner without manufacturing Owner authority", () => {
    expect(decideParticipantCollision({ guest: { ...guest, isOwner: true }, user })).toEqual({
      accessLevel: "EDIT",
      absorbedId: "participant-user",
      resolution: "OWNER_WINS",
      state: "ACTIVE",
      survivorId: "participant-guest",
    });
  });

  it("fails safely when both participants appear as Owner", () => {
    expect(() =>
      decideParticipantCollision({
        guest: { ...guest, isOwner: true },
        user: { ...user, isOwner: true },
      }),
    ).toThrow("Both participants cannot own the same Trip");
  });

  it("keeps the oldest participant and uses stable id as an equal-time tie-break", () => {
    expect(decideParticipantCollision({ guest, user }).survivorId).toBe("participant-guest");
    expect(
      decideParticipantCollision({
        guest: { ...guest, id: "participant-z" },
        user: { ...user, id: "participant-a", joinedAt: guest.joinedAt },
      }),
    ).toEqual(expect.objectContaining({ resolution: "OLDEST_WINS", survivorId: "participant-a" }));
  });

  it("takes access only from active grants and gives restrictive state precedence", () => {
    expect(
      decideParticipantCollision({
        guest: { ...guest, accessLevel: "VIEW", state: "ACTIVE" },
        user: { ...user, accessLevel: "EDIT", state: "REMOVED" },
      }),
    ).toEqual(expect.objectContaining({ accessLevel: "VIEW", state: "REMOVED" }));
    expect(
      decideParticipantCollision({
        guest: { ...guest, state: "LEFT" },
        user: { ...user, state: "ACTIVE" },
      }).state,
    ).toBe("LEFT");
  });

  it("fails instead of producing an inactive Owner", () => {
    expect(() =>
      decideParticipantCollision({
        guest: { ...guest, isOwner: true },
        user: { ...user, state: "REMOVED" },
      }),
    ).toThrow("cannot preserve an inactive state");
  });
});
