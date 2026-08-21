import { readFile } from "node:fs/promises";

import { afterEach, describe, expect, it, vi } from "vitest";

import { requestJson, resetOfflineIdentity } from "./api";
import { clearOfflineCache, configureOfflineStorage, isolateOfflineUser } from "./offline-cache";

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
  resetOfflineIdentity();
  vi.unstubAllGlobals();
});

describe("offline request seam", () => {
  it("serves a cached Today payload when the network fails and blocks mutations", async () => {
    configureOfflineStorage(memoryStorage());
    isolateOfflineUser("user-1");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        const url = String(input);
        if (url.includes("/v1/trips/trip-1/today")) {
          return new Response(JSON.stringify({ now: { title: "Colosseum" } }));
        }
        throw new TypeError("Failed to fetch");
      }),
    );
    const first = await requestJson<{ now: { title: string } }>("/v1/trips/trip-1/today");
    expect(first.ok).toBe(true);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const cached = await requestJson<{ now: { title: string } }>("/v1/trips/trip-1/today");
    expect(cached.fromCache).toBe(true);
    expect(cached.stale).toBe(true);
    expect(cached.data.now.title).toBe("Colosseum");
    vi.stubGlobal("navigator", { onLine: false });
    const mutation = await requestJson("/v1/trips/trip-1/items", {
      body: JSON.stringify({ title: "Nope" }),
      method: "POST",
    });
    expect(mutation.ok).toBe(false);
    expect(mutation.data).toMatchObject({
      detail: expect.stringContaining("connection"),
    });
  });

  it("waits for the current user before serving a cached snapshot", async () => {
    const storage = memoryStorage();
    configureOfflineStorage(storage);
    isolateOfflineUser("user-1");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        const url = String(input);
        if (url.includes("/v1/trips/trip-1/today")) {
          return new Response(JSON.stringify({ now: { title: "Colosseum" } }));
        }
        throw new TypeError("Failed to fetch");
      }),
    );
    await requestJson("/v1/trips/trip-1/today");
    let resolveMe: (value: Response) => void = () => undefined;
    const me = new Promise<Response>((resolve) => {
      resolveMe = resolve;
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        const url = String(input);
        if (url.includes("/v1/me")) {
          return me;
        }
        throw new TypeError("Failed to fetch");
      }),
    );
    const cached = requestJson<{ now: { title: string } }>("/v1/trips/trip-1/today");
    resolveMe(
      new Response(
        JSON.stringify({
          createdAt: "2026-08-20T12:00:00.000Z",
          displayName: "Leo",
          id: "user-2",
        }),
      ),
    );
    const result = await cached;
    expect(result.fromCache).toBeUndefined();
    expect(result.ok).toBe(false);
  });
});

describe("service worker strategy", () => {
  it("never puts API or realtime traffic into the shell cache", async () => {
    const source = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
    expect(source).toContain('pathname.startsWith("/v1/")');
    expect(source).toContain("realtime");
    expect(source).toContain("ambla:clear-cache");
  });
});
