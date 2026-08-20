import { tripDraftSchema, type TripDraftContract } from "@ambla/contracts";

const DRAFT_KEY = "ambla.trip-draft.v1";

export function parseTripDraft(input: {
  destination?: string;
  endDate?: string;
  name: string;
  startDate?: string;
}): TripDraftContract {
  return tripDraftSchema.parse({
    defaultCurrency: "USD",
    name: input.name.trim(),
    ...(input.destination?.trim() ? { destination: input.destination.trim() } : {}),
    ...(input.endDate?.trim() ? { endDate: input.endDate.trim() } : {}),
    ...(input.startDate?.trim() ? { startDate: input.startDate.trim() } : {}),
  });
}

export function readTripDraft(): TripDraftContract | undefined {
  if (typeof sessionStorage === "undefined") {
    return undefined;
  }
  const raw = sessionStorage.getItem(DRAFT_KEY);
  if (!raw) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(raw) as { name?: string };
    if (typeof parsed.name !== "string") {
      return undefined;
    }
    return tripDraftSchema.parse({ defaultCurrency: "USD", ...parsed, name: parsed.name });
  } catch {
    return undefined;
  }
}

export function writeTripDraft(draft: TripDraftContract): void {
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

export function clearTripDraft(): void {
  sessionStorage.removeItem(DRAFT_KEY);
}
