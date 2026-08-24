import { describe, expect, it } from "vitest";

import { evaluateInvitationAcceptance } from "./invitation-acceptance.js";

describe("InvitationAcceptance", () => {
  it("reuses the active Actor before considering capacity", () => {
    expect(
      evaluateInvitationAcceptance({
        existingParticipantState: "ACTIVE",
        guestCreatedTrip: true,
        quotaConsumed: true,
      }),
    ).toBe("REUSE_PARTICIPANT");
  });

  it("denies a second distinct person without silently reactivating someone inactive", () => {
    expect(
      evaluateInvitationAcceptance({ guestCreatedTrip: true, quotaConsumed: true }),
    ).toBe("DENY_CAPACITY");
    expect(
      evaluateInvitationAcceptance({
        existingParticipantState: "LEFT",
        guestCreatedTrip: true,
        quotaConsumed: true,
      }),
    ).toBe("DENY_INACTIVE");
  });

  it("allows distinct people on a registered owner's reusable link", () => {
    expect(
      evaluateInvitationAcceptance({ guestCreatedTrip: false, quotaConsumed: true }),
    ).toBe("CREATE_PARTICIPANT");
  });
});
