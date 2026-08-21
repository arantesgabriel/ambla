import { afterEach, describe, expect, it } from "vitest";

import {
  clearOfflineCache,
  configureOfflineSessionStorage,
  configureOfflineStorage,
  isolateOfflineUser,
  mutationBlockedReason,
  OFFLINE_MUTATION_DETAIL,
  readCriticalSnapshot,
  rememberCriticalSnapshot,
} from "./offline-cache";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear() {
      values.clear();
    },
    getItem(key: string) {
      return values.get(key) ?? null;
    },
    key(index: number) {
      return [...values.keys()][index] ?? null;
    },
    removeItem(key: string) {
      values.delete(key);
    },
    setItem(key: string, value: string) {
      values.set(key, value);
    },
  };
}

afterEach(() => {
  configureOfflineStorage(memoryStorage());
  clearOfflineCache();
});

describe("critical offline cache", () => {
  it("reopens a previously loaded Today snapshot for the same user", () => {
    configureOfflineStorage(memoryStorage());
    isolateOfflineUser("user-ana");
    rememberCriticalSnapshot("/v1/trips/trip-1/today", { now: { title: "Colosseum" } });
    expect(readCriticalSnapshot("/v1/trips/trip-1/today")?.data).toEqual({
      now: { title: "Colosseum" },
    });
  });

  it("does not let another user read cached private trip data", () => {
    const storage = memoryStorage();
    configureOfflineStorage(storage);
    isolateOfflineUser("user-ana");
    rememberCriticalSnapshot("/v1/trips/trip-1/today", { now: { title: "Colosseum" } });
    isolateOfflineUser("user-leo");
    expect(readCriticalSnapshot("/v1/trips/trip-1/today")).toBeUndefined();
    expect([...Array(storage.length)].map((_, index) => storage.key(index)).join("")).not.toContain(
      "user-ana",
    );
  });

  it("does not trust a persisted user marker in a new unknown browser session", () => {
    const storage = memoryStorage();
    configureOfflineStorage(storage);
    isolateOfflineUser("user-ana");
    rememberCriticalSnapshot("/v1/trips/trip-1/today", { now: { title: "Colosseum" } });

    configureOfflineStorage(storage);

    expect(readCriticalSnapshot("/v1/trips/trip-1/today")).toBeUndefined();
  });

  it("restores the confirmed identity across reloads in the same browser tab", () => {
    const local = memoryStorage();
    const session = memoryStorage();
    configureOfflineStorage(local);
    configureOfflineSessionStorage(session);
    isolateOfflineUser("user-ana");
    rememberCriticalSnapshot("/v1/trips/trip-1/today", { now: { title: "Colosseum" } });

    configureOfflineStorage(local);
    configureOfflineSessionStorage(session);

    expect(readCriticalSnapshot("/v1/trips/trip-1/today")?.data).toEqual({
      now: { title: "Colosseum" },
    });
  });

  it("expires snapshots and never queues an offline mutation", () => {
    configureOfflineStorage(memoryStorage());
    isolateOfflineUser("user-ana");
    rememberCriticalSnapshot("/v1/trips/trip-1/today", { now: { title: "Colosseum" } });
    const week = 8 * 24 * 60 * 60 * 1000;
    expect(readCriticalSnapshot("/v1/trips/trip-1/today", Date.now() + week)).toBeUndefined();
    expect(mutationBlockedReason(false)).toBe(OFFLINE_MUTATION_DETAIL);
    expect(mutationBlockedReason(true)).toBeUndefined();
  });
});
