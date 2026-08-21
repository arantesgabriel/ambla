const PENDING_GUEST_CLAIM = "ambla.pending-guest-claim";

export function rememberPendingGuestClaim(tripId: string): void {
  window.sessionStorage.setItem(PENDING_GUEST_CLAIM, tripId);
}

export function readPendingGuestClaim(): string | undefined {
  return window.sessionStorage.getItem(PENDING_GUEST_CLAIM) ?? undefined;
}

export function clearPendingGuestClaim(): void {
  window.sessionStorage.removeItem(PENDING_GUEST_CLAIM);
}
