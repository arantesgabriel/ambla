import { DomainError } from "./errors.js";
import { SESSION_ABSOLUTE_MS } from "./session-policy.js";

export const GUEST_RECOVERY_PURPOSE = "GUEST_IDENTITY" as const;
export type GuestRecoveryPurpose = typeof GUEST_RECOVERY_PURPOSE;

export interface GuestRecoveryCredential {
  readonly expiresAt: Date;
  readonly guestIdentityId: string;
  readonly id: string;
  readonly issuedAt: Date;
  readonly purpose: GuestRecoveryPurpose;
  readonly revokedAt?: Date;
  readonly secretHash: string;
  readonly usedAt?: Date;
}

export function createGuestRecoveryCredential(input: {
  guestIdentityId: string;
  id: string;
  issuedAt: Date;
  secretHash: string;
  expiresAt?: Date;
}): GuestRecoveryCredential {
  if (input.secretHash.length < 32) {
    throw new DomainError("Recovery secrets must be stored as hashes.");
  }
  return {
    expiresAt: input.expiresAt ?? new Date(input.issuedAt.getTime() + SESSION_ABSOLUTE_MS),
    guestIdentityId: input.guestIdentityId,
    id: input.id,
    issuedAt: input.issuedAt,
    purpose: GUEST_RECOVERY_PURPOSE,
    secretHash: input.secretHash,
  };
}

export function guestRecoveryCredentialState(
  credential: GuestRecoveryCredential,
  now: Date,
): "UNUSED" | "USED" | "REVOKED" | "EXPIRED" {
  if (credential.revokedAt) return "REVOKED";
  if (credential.usedAt) return "USED";
  if (now.getTime() >= credential.expiresAt.getTime()) return "EXPIRED";
  return "UNUSED";
}

export function consumeGuestRecoveryCredential(
  credential: GuestRecoveryCredential,
  now: Date,
): GuestRecoveryCredential {
  if (guestRecoveryCredentialState(credential, now) !== "UNUSED") {
    throw new DomainError("This recovery request could not be completed.");
  }
  return { ...credential, usedAt: now };
}

export function revokeGuestRecoveryCredential(
  credential: GuestRecoveryCredential,
  now: Date,
): GuestRecoveryCredential {
  if (credential.revokedAt) return credential;
  return { ...credential, revokedAt: now };
}
