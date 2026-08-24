import { DomainError } from "./errors.js";

export interface GuestIdentity {
  readonly claimedAt?: Date;
  readonly claimedByUserId?: string;
  readonly createdAt: Date;
  readonly displayName: string;
  readonly id: string;
  readonly onboardingProgress?: import("./onboarding.js").OnboardingProgress;
}

export function createGuestIdentity(input: {
  createdAt: Date;
  displayName: string;
  id: string;
}): GuestIdentity {
  const displayName = input.displayName.trim();
  if (displayName.length === 0) {
    throw new DomainError("A guest needs a nickname.");
  }
  return {
    createdAt: input.createdAt,
    displayName,
    id: input.id,
  };
}

export function claimGuestIdentity(guest: GuestIdentity, userId: string, at: Date): GuestIdentity {
  if (guest.claimedByUserId) {
    if (guest.claimedByUserId !== userId) {
      throw new DomainError("This guest identity already belongs to another account.");
    }
    return guest;
  }
  return {
    ...guest,
    claimedAt: at,
    claimedByUserId: userId,
  };
}

export function isClaimableGuest(guest: GuestIdentity): boolean {
  return guest.claimedByUserId === undefined;
}
