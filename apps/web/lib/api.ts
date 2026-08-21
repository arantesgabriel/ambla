import {
  bindBrowserOfflineStorage,
  clearOfflineCache,
  isolateOfflineUser,
  mutationBlockedReason,
  OFFLINE_MUTATION_DETAIL,
  readCriticalSnapshot,
  rememberCriticalSnapshot,
} from "./offline-cache";

let identityPromise: Promise<void> | undefined;

export function apiUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
  return new URL(path, base).toString();
}

export function loadOfflineIdentity(): Promise<void> {
  identityPromise ??= requestJson("/v1/me").then(
    () => undefined,
    () => undefined,
  );
  return identityPromise;
}

export function resetOfflineIdentity(): void {
  identityPromise = undefined;
}

export interface JsonResult<T> {
  readonly data: T;
  readonly fromCache?: boolean;
  readonly ok: boolean;
  readonly offline?: boolean;
  readonly stale?: boolean;
  readonly status: number;
}

export async function requestJson<T>(path: string, init?: RequestInit): Promise<JsonResult<T>> {
  bindBrowserOfflineStorage();
  const method = (init?.method ?? "GET").toUpperCase();
  if (method !== "GET") {
    const blocked = mutationBlockedReason();
    if (blocked) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("ambla:offline-mutation"));
      }
      return {
        data: { detail: blocked } as T,
        ok: false,
        offline: true,
        status: 0,
      };
    }
  }

  try {
    const response = await fetch(apiUrl(path), {
      credentials: "include",
      ...init,
      headers: {
        accept: "application/json",
        ...(init?.body ? { "content-type": "application/json" } : {}),
        ...init?.headers,
      },
    });
    const data = (await response.json().catch(() => ({}))) as T;
    rememberIdentity(path, response.status, data);
    if (response.ok && method === "GET") {
      rememberCriticalSnapshot(path, data);
    }
    return { data, ok: response.ok, status: response.status };
  } catch {
    if (method === "GET") {
      if (!path.startsWith("/v1/me")) {
        await loadOfflineIdentity();
      }
      const snapshot = readCriticalSnapshot<T>(path);
      if (snapshot) {
        notifyOfflineRead();
        return {
          data: snapshot.data,
          fromCache: true,
          ok: true,
          offline: true,
          stale: true,
          status: 200,
        };
      }
    }
    return {
      data: (method === "GET" ? {} : { detail: OFFLINE_MUTATION_DETAIL }) as T,
      ok: false,
      offline: true,
      status: 0,
    };
  }
}

export async function readJson<T>(path: string, init?: RequestInit): Promise<T> {
  const result = await requestJson<T>(path, init);
  return result.data;
}

function rememberIdentity(path: string, status: number, data: unknown): void {
  if (!path.startsWith("/v1/me")) {
    return;
  }
  if (status === 401 || status === 403) {
    clearOfflineCache();
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.controller?.postMessage("ambla:clear-cache");
    }
    return;
  }
  if (data && typeof data === "object" && "id" in data && typeof data.id === "string") {
    isolateOfflineUser(data.id);
  }
}

function notifyOfflineRead(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new CustomEvent("ambla:offline-read"));
  try {
    sessionStorage.setItem("ambla.was-offline", "1");
  } catch {
    // Ignore quota/privacy errors; the in-memory banner still works.
  }
}
