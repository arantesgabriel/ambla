export const AUTH_PROVIDERS = ["google", "magic-link"] as const;
export type AuthProvider = (typeof AUTH_PROVIDERS)[number];

/** Better Auth identity. Never treat this as an AMBLA User or TripParticipant. */
export interface AuthIdentity {
  readonly authUserId: string;
  readonly displayName: string;
  readonly email: string;
  readonly provider: AuthProvider;
}

/** Registered global AMBLA identity. Not a TripParticipant. */
export interface User {
  readonly authUserId: string;
  readonly createdAt: Date;
  readonly displayName: string;
  readonly id: string;
  readonly locale?: string;
  readonly onboardingProgress?: import("./onboarding.js").OnboardingProgress;
  readonly purgedAt?: Date;
}

export interface EstablishUserInput {
  readonly authIdentity: AuthIdentity;
  readonly createdAt: Date;
  readonly id: string;
  readonly locale?: string;
}

export function establishUser(input: EstablishUserInput): User {
  const displayName =
    input.authIdentity.displayName.trim() || emailLocalPart(input.authIdentity.email);
  return {
    authUserId: input.authIdentity.authUserId,
    createdAt: input.createdAt,
    displayName,
    id: input.id,
    ...(input.locale === undefined ? {} : { locale: input.locale }),
  };
}

function emailLocalPart(email: string): string {
  const local = email.split("@")[0]?.trim();
  return local && local.length > 0 ? local : "Traveler";
}
