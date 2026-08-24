import { describe, expect, it } from "vitest";

import type { User } from "@ambla/domain";

import { resolveActorContext } from "./actor-context.js";

const user: User = {
  authUserId: "auth-ana",
  createdAt: new Date("2026-08-23T12:00:00.000Z"),
  displayName: "Ana",
  id: "user-ana",
};
const guestActor = { guestIdentityId: "guest-ana", kind: "guest" as const };

describe("ActorContext", () => {
  it("resolves a Visitor when no valid credential exists", () => {
    expect(resolveActorContext({})).toEqual({ kind: "visitor" });
  });

  it("resolves a GuestActor without treating it as a User", () => {
    expect(resolveActorContext({ guestActor })).toEqual({ actor: guestActor, kind: "guest" });
  });

  it("uses the UserActor while preserving Guest proof only for explicit upgrade", () => {
    expect(resolveActorContext({ guestActor, user })).toEqual({
      actor: { kind: "user", user },
      guestActor,
      kind: "user",
    });
  });
});
