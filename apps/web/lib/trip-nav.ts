const storageKey = (tripId: string) => `ambla.itinerary.${tripId}`;

export function rememberItineraryHref(tripId: string, search: string): void {
  const href = search ? `/trips/${tripId}/itinerary?${search}` : `/trips/${tripId}/itinerary`;
  sessionStorage.setItem(storageKey(tripId), href);
}

export function readItineraryHref(tripId: string): string {
  return sessionStorage.getItem(storageKey(tripId)) ?? `/trips/${tripId}/itinerary`;
}
