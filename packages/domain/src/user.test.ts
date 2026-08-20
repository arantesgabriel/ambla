import { describe, expect, it } from "vitest";

import { createOpaqueId } from "./ids.js";
import { isSessionWithinLifetime, SESSION_ABSOLUTE_MS, SESSION_IDLE_MS } from "./session-policy.js";
import { createTripDraft, InvalidTripDraftError, tripDraftHasStructuredValue } from "./trip-draft.js";
import { establishUser } from "./user.js";

describe("registered identity", () => {
  it("maps Google and Magic Link auth identities onto the same User seam", () => {
    const createdAt = new Date("2026-08-20T12:00:00.000Z");
    const google = establishUser({
      authIdentity: {
        authUserId: "auth-google",
        displayName: "Ana Costa",
        email: "ana@example.com",
        provider: "google",
      },
      createdAt,
      id: "user-1",
    });
    const magicLink = establishUser({
      authIdentity: {
        authUserId: "auth-magic",
        displayName: "Ana Costa",
        email: "ana@example.com",
        provider: "magic-link",
      },
      createdAt,
      id: "user-2",
    });

    expect(google).toMatchObject({
      authUserId: "auth-google",
      displayName: "Ana Costa",
      id: "user-1",
    });
    expect(magicLink).toMatchObject({
      authUserId: "auth-magic",
      displayName: "Ana Costa",
      id: "user-2",
    });
    expect(google).not.toHaveProperty("email");
    expect(google).not.toHaveProperty("provider");
  });

  it("does not treat a User as a TripParticipant", () => {
    const user = establishUser({
      authIdentity: {
        authUserId: "auth-1",
        displayName: "Leo",
        email: "leo@example.com",
        provider: "magic-link",
      },
      createdAt: new Date("2026-08-20T12:00:00.000Z"),
      id: "user-3",
    });

    expect(user).not.toHaveProperty("tripId");
    expect(user).not.toHaveProperty("isOwner");
    expect(user).not.toHaveProperty("accessLevel");
  });
});

describe("trip draft", () => {
  it("can exist without dates and still show structured value", () => {
    const draft = createTripDraft({
      destination: "Lisbon",
      name: "  Lisbon together  ",
    });

    expect(draft).toEqual({
      defaultCurrency: "USD",
      destination: "Lisbon",
      name: "Lisbon together",
    });
    expect(tripDraftHasStructuredValue(draft)).toBe(true);
  });

  it("rejects an empty name so account is never the first step", () => {
    expect(() => createTripDraft({ name: "   " })).toThrow(InvalidTripDraftError);
  });
});

describe("session lifetime", () => {
  it("accepts activity inside 30 idle days and 90 absolute days", () => {
    const createdAt = new Date("2026-01-01T00:00:00.000Z");
    expect(
      isSessionWithinLifetime(
        { createdAt, lastActiveAt: new Date(createdAt.getTime() + SESSION_IDLE_MS - 1) },
        new Date(createdAt.getTime() + SESSION_IDLE_MS - 1),
      ),
    ).toBe(true);
  });

  it("rejects idle and absolute expiry independently", () => {
    const createdAt = new Date("2026-01-01T00:00:00.000Z");
    expect(
      isSessionWithinLifetime(
        { createdAt, lastActiveAt: createdAt },
        new Date(createdAt.getTime() + SESSION_IDLE_MS),
      ),
    ).toBe(false);
    expect(
      isSessionWithinLifetime(
        {
          createdAt,
          lastActiveAt: new Date(createdAt.getTime() + SESSION_ABSOLUTE_MS - 1),
        },
        new Date(createdAt.getTime() + SESSION_ABSOLUTE_MS),
      ),
    ).toBe(false);
  });
});

describe("opaque ids", () => {
  it("mints UUIDv7 values", () => {
    const id = createOpaqueId(Date.parse("2026-08-20T15:00:00.000Z"));
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});
