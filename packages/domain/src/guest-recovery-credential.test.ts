import { describe, expect, it } from "vitest";

import {
  consumeGuestRecoveryCredential,
  createGuestRecoveryCredential,
  guestRecoveryCredentialState,
  revokeGuestRecoveryCredential,
} from "./guest-recovery-credential.js";

const issuedAt = new Date("2026-08-20T12:00:00.000Z");
const credential = createGuestRecoveryCredential({
  guestIdentityId: "guest-ana",
  id: "recovery-1",
  issuedAt,
  secretHash: "b".repeat(64),
});

describe("GuestRecoveryCredential", () => {
  it("consumes one unused credential inside its window", () => {
    const used = consumeGuestRecoveryCredential(credential, new Date("2026-08-21T12:00:00.000Z"));
    expect(guestRecoveryCredentialState(used, new Date("2026-08-21T12:00:00.000Z"))).toBe("USED");
  });

  it("fails closed for replay, expiry and revocation without distinct reasons", () => {
    const used = consumeGuestRecoveryCredential(credential, issuedAt);
    expect(() => consumeGuestRecoveryCredential(used, issuedAt)).toThrow(
      /could not be completed/i,
    );
    const expiredAt = new Date(credential.expiresAt.getTime());
    expect(() => consumeGuestRecoveryCredential(credential, expiredAt)).toThrow(
      /could not be completed/i,
    );
    const revoked = revokeGuestRecoveryCredential(credential, issuedAt);
    expect(() => consumeGuestRecoveryCredential(revoked, issuedAt)).toThrow(
      /could not be completed/i,
    );
  });
});
