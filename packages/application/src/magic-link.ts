export const MAGIC_LINK_ACCEPTED_MESSAGE =
  "If that email can receive mail, we sent a sign-in link.";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isLikelyEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}
