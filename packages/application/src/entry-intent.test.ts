import { describe, expect, it } from "vitest";

import {
  EntryIntentExpiredError,
  EntryIntentNotFoundError,
  UnsafeEntryIntentDestinationError,
  createEntryIntentCommands,
  type AdditionalTripEntryIntent,
  type EntryIntentStore,
} from "./entry-intent.js";

function memoryStore(): EntryIntentStore {
  const records = new Map<string, AdditionalTripEntryIntent>();
  return {
    async cancel(browserBindingHash, cancelledAt) {
      const record = records.get(browserBindingHash);
      if (record) records.set(browserBindingHash, { ...record, cancelledAt });
    },
    async find(browserBindingHash) {
      return records.get(browserBindingHash);
    },
    async save(record) {
      const existing = records.get(record.browserBindingHash);
      const saved = existing
        ? {
            ...record,
            createdAt: existing.createdAt,
            id: existing.id,
          }
        : record;
      records.set(record.browserBindingHash, saved);
      return saved;
    },
  };
}

const draft = { defaultCurrency: "USD", destination: "Kyoto", name: "Japan" };

describe("additional-Trip EntryIntent", () => {
  it("durably replaces the same browser's draft while preserving a stable intent id", async () => {
    const commands = createEntryIntentCommands({
      clock: { now: () => new Date("2026-08-24T12:00:00.000Z") },
      createId: () => "intent-1",
      store: memoryStore(),
    });

    const first = await commands.preserveAdditionalTrip({
      browserBindingHash: "binding-a",
      destination: "/trips/new",
      draft,
      guestIdentityId: "guest-1",
    });
    const retried = await commands.preserveAdditionalTrip({
      browserBindingHash: "binding-a",
      destination: "/trips/new",
      draft: { ...draft, name: "Japan in spring" },
      guestIdentityId: "guest-1",
    });

    expect(retried).toMatchObject({ id: first.id, draft: { name: "Japan in spring" } });
  });

  it("rejects destinations outside the fixed internal continuation allowlist", async () => {
    const commands = createEntryIntentCommands({
      createId: () => "intent-1",
      store: memoryStore(),
    });

    await expect(
      commands.preserveAdditionalTrip({
        browserBindingHash: "binding-a",
        destination: "https://attacker.example/collect",
        draft,
        guestIdentityId: "guest-1",
      }),
    ).rejects.toBeInstanceOf(UnsafeEntryIntentDestinationError);
    await expect(
      commands.preserveAdditionalTrip({
        browserBindingHash: "binding-a",
        destination: "//attacker.example/collect",
        draft,
        guestIdentityId: "guest-1",
      }),
    ).rejects.toBeInstanceOf(UnsafeEntryIntentDestinationError);
  });

  it("fails closed for another browser, expiry and cancellation", async () => {
    let now = new Date("2026-08-24T12:00:00.000Z");
    const commands = createEntryIntentCommands({
      clock: { now: () => now },
      createId: () => "intent-1",
      store: memoryStore(),
      ttlMs: 1_000,
    });
    await commands.preserveAdditionalTrip({
      browserBindingHash: "binding-a",
      destination: "/trips/new",
      draft,
      guestIdentityId: "guest-1",
    });

    await expect(commands.restoreAdditionalTrip("binding-b")).rejects.toBeInstanceOf(
      EntryIntentNotFoundError,
    );
    now = new Date("2026-08-24T12:00:02.000Z");
    await expect(commands.restoreAdditionalTrip("binding-a")).rejects.toBeInstanceOf(
      EntryIntentExpiredError,
    );

    now = new Date("2026-08-24T12:00:00.500Z");
    await commands.cancelAdditionalTrip("binding-a");
    await expect(commands.restoreAdditionalTrip("binding-a")).rejects.toBeInstanceOf(
      EntryIntentNotFoundError,
    );
  });
});
