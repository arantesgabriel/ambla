const civilDate = /^\d{4}-\d{2}-\d{2}$/;
const currencyCode = /^[A-Z]{3}$/;

/** Client-held planning sketch. Not official Trip truth and not persistable as a Trip. */
export interface TripDraft {
  readonly defaultCurrency: string;
  readonly destination?: string;
  readonly endDate?: string;
  readonly name: string;
  readonly startDate?: string;
}

export class InvalidTripDraftError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "InvalidTripDraftError";
  }
}

export function createTripDraft(input: {
  defaultCurrency?: string;
  destination?: string;
  endDate?: string;
  name: string;
  startDate?: string;
}): TripDraft {
  const name = input.name.trim();
  if (name.length === 0) {
    throw new InvalidTripDraftError("A trip draft needs a name before it can show value.");
  }

  const defaultCurrency = (input.defaultCurrency ?? "USD").trim().toUpperCase();
  if (!currencyCode.test(defaultCurrency)) {
    throw new InvalidTripDraftError("Default currency must be a 3-letter ISO code.");
  }

  const startDate = normalizeOptionalDate(input.startDate, "start date");
  const endDate = normalizeOptionalDate(input.endDate, "end date");
  if (startDate && endDate && endDate < startDate) {
    throw new InvalidTripDraftError("End date cannot be before start date.");
  }

  const destination = input.destination?.trim();
  return {
    defaultCurrency,
    name,
    ...(destination ? { destination } : {}),
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
  };
}

export function tripDraftHasStructuredValue(draft: TripDraft): boolean {
  return draft.name.length > 0;
}

function normalizeOptionalDate(value: string | undefined, label: string): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }
  if (!civilDate.test(trimmed)) {
    throw new InvalidTripDraftError(`The ${label} must be a calendar date.`);
  }
  return trimmed;
}
