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
  it("announces a stale Trip conflict without advancing the local revision", async () => {
    const dispatched: Event[] = [];
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal("window", {
      dispatchEvent(event: Event) {
        dispatched.push(event);
      },
      localStorage: memoryStorage(),
      sessionStorage: memoryStorage(),
    });
    vi.stubGlobal(
      "CustomEvent",
      class<T> extends Event {
        public constructor(
          type: string,
          init: CustomEventInit<T>,
        ) {
          super(type);
          this.detail = init.detail as T;
        }

        public readonly detail: T;
      },
    );
    const observedIfMatch: Array<string | null> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_input: RequestInfo, init?: RequestInit) => {
        if ((init?.method ?? "GET") === "GET") {
          return new Response(JSON.stringify({ id: "trip-1", revision: 9 }));
        }
        observedIfMatch.push(new Headers(init?.headers).get("if-match"));
        return new Response(
          JSON.stringify({ detail: "The trip changed. Refresh and try again." }),
          { status: 409 },
        );
      }),
    );

    await requestJson("/v1/trips/trip-1");
    await requestJson("/v1/trips/trip-1/items", {
      body: JSON.stringify({ title: "Keep this draft" }),
      method: "POST",
    });
    await requestJson("/v1/trips/trip-1/items", {
      body: JSON.stringify({ title: "Retry this draft" }),
      method: "POST",
    });

    expect(observedIfMatch).toEqual(['"9"', '"9"']);
    expect(dispatched.map((event) => event.type)).toContain("ambla:trip-conflict");
  });

  it("propagates the loaded Trip revision across significant browser mutations", async () => {
    const observedIfMatch: Array<string | null> = [];
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_input: RequestInfo, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        if (method !== "GET") {
          observedIfMatch.push(new Headers(init?.headers).get("if-match"));
        }
        if (method === "GET") {
          return new Response(JSON.stringify({ id: "trip-1", revision: 5 }));
        }
        return new Response(JSON.stringify({ status: "ok" }));
      }),
    );

    await requestJson("/v1/trips/trip-1");
    await requestJson("/v1/trips/trip-1/days", {
      body: JSON.stringify({ title: "Day 1" }),
      method: "POST",
    });
    await requestJson("/v1/trips/trip-1/profile", {
      body: JSON.stringify({ pace: "BALANCED" }),
      method: "PATCH",
    });
    await requestJson("/v1/trips/trip-1/ambla/ask", {
      body: JSON.stringify({ question: "Why?" }),
      method: "POST",
    });

    expect(observedIfMatch).toEqual(['"5"', '"6"', null]);
  });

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

  it("clears private snapshots immediately when logout is attempted offline", async () => {
    const storage = memoryStorage();
    configureOfflineStorage(storage);
    isolateOfflineUser("user-1");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        if (String(input).includes("/v1/trips/trip-1/today")) {
          return new Response(JSON.stringify({ now: { title: "Colosseum" } }));
        }
        throw new TypeError("Failed to fetch");
      }),
    );
    await requestJson("/v1/trips/trip-1/today");

    vi.stubGlobal("navigator", { onLine: false });
    await requestJson("/v1/auth/sign-out", { method: "POST" });

    expect(storage.getItem("ambla.offline.user")).toBeNull();
    expect([...Array(storage.length)].map((_, index) => storage.key(index)).join("")).not.toContain(
      "ambla.critical.",
    );
  });

  it("clears private snapshots before a Guest device logout reaches the network", async () => {
    const storage = memoryStorage();
    configureOfflineStorage(storage);
    isolateOfflineUser("guest-browser");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ trip: "private" }))));
    await requestJson("/v1/trips/trip-1");

    vi.stubGlobal("navigator", { onLine: false });
    await requestJson("/v1/identity/guest/sign-out", { method: "POST" });

    expect(storage.getItem("ambla.offline.user")).toBeNull();
    expect([...Array(storage.length)].map((_, index) => storage.key(index)).join(""))
      .not.toContain("ambla.critical.");
  });

  it("coalesces simultaneous product 401s into one recovery transition and ignores 403", async () => {
    const storage = memoryStorage();
    const dispatched: Event[] = [];
    configureOfflineStorage(storage);
    isolateOfflineUser("user-1");
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal("window", {
      dispatchEvent(event: Event) {
        dispatched.push(event);
      },
      location: { hash: "", pathname: "/trips/trip-1", search: "?day=2" },
      localStorage: storage,
      sessionStorage: memoryStorage(),
    });
    vi.stubGlobal(
      "CustomEvent",
      class<T> extends Event {
        public constructor(type: string, init: CustomEventInit<T>) {
          super(type);
          this.detail = init.detail as T;
        }

        public readonly detail: T;
      },
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) =>
        new Response(JSON.stringify({ detail: "Denied" }), {
          status: String(input).includes("forbidden") ? 403 : 401,
        }),
      ),
    );

    await Promise.all([
      requestJson("/v1/trips/trip-1"),
      requestJson("/v1/trips/trip-1/today"),
      requestJson("/v1/trips/trip-1/forbidden"),
    ]);

    const recoveries = dispatched.filter((event) => event.type === "ambla:identity-lost");
    expect(recoveries).toHaveLength(1);
    expect((recoveries[0] as CustomEvent).detail).toEqual({
      cause: "unauthenticated",
      returnTo: "/trips/trip-1?day=2",
    });
    expect(storage.getItem("ambla.offline.user")).toBeNull();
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
