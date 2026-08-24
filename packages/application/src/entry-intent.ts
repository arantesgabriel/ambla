import type { TripDraft } from "@ambla/domain";

export const ADDITIONAL_TRIP_DESTINATION = "/trips/new";
export const ADDITIONAL_TRIP_INTENT_TTL_MS = 24 * 60 * 60 * 1_000;

export interface AdditionalTripEntryIntent {
  readonly action: "CREATE_TRIP";
  readonly browserBindingHash: string;
  readonly cancelledAt?: Date;
  readonly consumedAt?: Date;
  readonly createdAt: Date;
  readonly destination: typeof ADDITIONAL_TRIP_DESTINATION;
  readonly draft: TripDraft;
  readonly expiresAt: Date;
  readonly guestIdentityId: string;
  readonly id: string;
  readonly kind: "plan-trip";
  readonly updatedAt: Date;
}

export interface EntryIntentStore {
  cancel(browserBindingHash: string, cancelledAt: Date): Promise<void>;
  find(browserBindingHash: string): Promise<AdditionalTripEntryIntent | undefined>;
  save(intent: AdditionalTripEntryIntent): Promise<AdditionalTripEntryIntent>;
}

export class EntryIntentNotFoundError extends Error {
  public constructor() {
    super("No resumable additional-Trip intent is available for this browser.");
    this.name = "EntryIntentNotFoundError";
  }
}

export class EntryIntentExpiredError extends Error {
  public constructor() {
    super("The additional-Trip intent has expired. The existing Guest Trip is unchanged.");
    this.name = "EntryIntentExpiredError";
  }
}

export class UnsafeEntryIntentDestinationError extends Error {
  public constructor() {
    super("The requested continuation destination is not allowed.");
    this.name = "UnsafeEntryIntentDestinationError";
  }
}

export function createEntryIntentCommands(options: {
  readonly clock?: { now(): Date };
  readonly createId: () => string;
  readonly store: EntryIntentStore;
  readonly ttlMs?: number;
}) {
  const clock = options.clock ?? { now: () => new Date() };
  const ttlMs = options.ttlMs ?? ADDITIONAL_TRIP_INTENT_TTL_MS;

  return {
    async preserveAdditionalTrip(input: {
      readonly browserBindingHash: string;
      readonly destination: string;
      readonly draft: TripDraft;
      readonly guestIdentityId: string;
    }): Promise<AdditionalTripEntryIntent> {
      if (input.destination !== ADDITIONAL_TRIP_DESTINATION) {
        throw new UnsafeEntryIntentDestinationError();
      }
      const now = clock.now();
      return options.store.save({
        action: "CREATE_TRIP",
        browserBindingHash: input.browserBindingHash,
        createdAt: now,
        destination: ADDITIONAL_TRIP_DESTINATION,
        draft: input.draft,
        expiresAt: new Date(now.getTime() + ttlMs),
        guestIdentityId: input.guestIdentityId,
        id: options.createId(),
        kind: "plan-trip",
        updatedAt: now,
      });
    },

    async restoreAdditionalTrip(browserBindingHash: string): Promise<AdditionalTripEntryIntent> {
      const intent = await options.store.find(browserBindingHash);
      if (!intent || intent.cancelledAt || intent.consumedAt) {
        throw new EntryIntentNotFoundError();
      }
      if (intent.expiresAt.getTime() <= clock.now().getTime()) {
        throw new EntryIntentExpiredError();
      }
      return intent;
    },

    async cancelAdditionalTrip(browserBindingHash: string): Promise<void> {
      await options.store.cancel(browserBindingHash, clock.now());
    },
  };
}

export type EntryIntentCommands = ReturnType<typeof createEntryIntentCommands>;
