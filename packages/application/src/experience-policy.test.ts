import { describe, expect, it } from "vitest";

import { evaluateExperiencePolicy } from "./experience-policy.js";

describe("ExperiencePolicy capability matrix", () => {
  it("lets a Visitor preview and become a Guest without granting Trip authority", () => {
    const snapshot = evaluateExperiencePolicy({ actorKind: "visitor" });

    expect(snapshot).toContainEqual({ id: "PERSIST_FIRST_TRIP", state: "AVAILABLE" });
    expect(snapshot).toContainEqual({ id: "MANUAL_PLANNING", state: "PREVIEW_ONLY" });
    expect(snapshot.map((entry) => entry.id)).not.toContain("EDIT_TRIP");
  });

  it("requires registration to persist a first Trip when Progressive Identity is off", () => {
    const snapshot = evaluateExperiencePolicy({
      actorKind: "visitor",
      progressiveIdentityEnabled: false,
    });
    expect(snapshot).toContainEqual({ id: "PERSIST_FIRST_TRIP", state: "REGISTRATION_REQUIRED" });
  });

  it("gates another Guest-created Trip but does not count invited Trips as the slot", () => {
    const occupied = evaluateExperiencePolicy({
      actorKind: "guest",
      guestAiAvailable: true,
      guestCreatedTripOccupied: true,
    });
    const invitedOnly = evaluateExperiencePolicy({
      actorKind: "guest",
      guestAiAvailable: true,
      guestCreatedTripOccupied: false,
    });

    expect(occupied).toContainEqual({
      id: "CREATE_TRIP",
      reason: "REGISTER_TO_CREATE_ANOTHER_TRIP",
      state: "REGISTRATION_REQUIRED",
    });
    expect(invitedOnly).toContainEqual({ id: "CREATE_TRIP", state: "AVAILABLE" });
  });

  it("keeps manual planning available when Guest AI is unavailable and exposes no credits", () => {
    const snapshot = evaluateExperiencePolicy({
      actorKind: "guest",
      guestAiAvailable: false,
      guestCreatedTripOccupied: true,
    });

    expect(snapshot).toContainEqual({ id: "MANUAL_PLANNING", state: "AVAILABLE" });
    expect(snapshot).toContainEqual({
      id: "USE_AMBLA",
      reason: "REGISTER_FOR_MORE_AMBLA",
      state: "REGISTRATION_REQUIRED",
    });
    expect(JSON.stringify(snapshot).toLowerCase()).not.toMatch(/credit|remaining|token/);
  });

  it("makes account recovery and repeated Trip creation available to Registered Users", () => {
    const snapshot = evaluateExperiencePolicy({ actorKind: "user" });

    expect(snapshot).toContainEqual({ id: "CREATE_TRIP", state: "AVAILABLE" });
    expect(snapshot).toContainEqual({ id: "RECOVERY_SYNC", state: "AVAILABLE" });
  });
});
