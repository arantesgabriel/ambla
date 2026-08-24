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
let unauthorizedRecoveryStarted = false;
const tripRevisions = new Map<string, number>();

export function apiUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
  return new URL(path, base).toString();
}

export function loadOfflineIdentity(): Promise<void> {
  const identityPath =
    process.env.NEXT_PUBLIC_PROGRESSIVE_IDENTITY === "true" ? "/v1/experience" : "/v1/me";
  identityPromise ??= requestJson(identityPath).then(
    () => undefined,
    () => undefined,
  );
  return identityPromise;
}

export function resetOfflineIdentity(): void {
  identityPromise = undefined;
  unauthorizedRecoveryStarted = false;
  tripRevisions.clear();
}

export interface JsonResult<T> {
  readonly data: T;
  readonly fromCache?: boolean;
  readonly ok: boolean;
  readonly offline?: boolean;
  readonly stale?: boolean;
  readonly status: number;
}

export const TRIP_CONFLICT_DETAIL =
  "This trip changed in another session. Your input is still here—review the latest trip before trying again.";

export async function requestJson<T>(path: string, init?: RequestInit): Promise<JsonResult<T>> {
  bindBrowserOfflineStorage();
  const method = (init?.method ?? "GET").toUpperCase();
  if (method !== "GET" && isLogoutPath(path)) {
    forgetOfflineIdentity();
  }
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
    const tripId = tripIdFromPath(path);
    const requiresRevision = tripId !== undefined && mutationRequiresTripRevision(path, method);
    const knownRevision = tripId === undefined ? undefined : tripRevisions.get(tripId);
    const response = await fetch(apiUrl(path), {
      credentials: "include",
      ...init,
      headers: {
        accept: "application/json",
        ...(init?.body ? { "content-type": "application/json" } : {}),
        ...(requiresRevision && knownRevision !== undefined
          ? { "if-match": `"${knownRevision}"` }
          : {}),
        ...init?.headers,
      },
    });
    const data = (await response.json().catch(() => ({}))) as T;
    rememberTripRevision(tripId, method, requiresRevision, response.ok, data);
    if (response.status === 409 && requiresRevision) {
      notifyTripConflict(tripId);
    }
    rememberIdentity(path, response.status, data);
    if (response.status === 401 && isProductPath(path)) {
      beginUnauthorizedRecovery();
    }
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

function isProductPath(path: string): boolean {
  const pathname = path.split("?")[0] ?? path;
  return !pathname.startsWith("/v1/auth/") && pathname !== "/v1/me";
}

function beginUnauthorizedRecovery(): void {
  if (unauthorizedRecoveryStarted || typeof window === "undefined") {
    return;
  }
  unauthorizedRecoveryStarted = true;
  forgetOfflineIdentity({ preserveRecoveryState: true });
  const rawDestination = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  window.dispatchEvent(
    new CustomEvent("ambla:identity-lost", {
      detail: {
        cause: "unauthenticated",
        returnTo: safeProductDestination(rawDestination),
      },
    }),
  );
}

function safeProductDestination(raw: string): string {
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    return "/home";
  }
  try {
    const destination = new URL(raw, "https://ambla.invalid");
    const sensitiveKey = /(?:code|credential|invite|key|magic|secret|token)/i;
    if (
      destination.origin !== "https://ambla.invalid" ||
      destination.pathname === "/login" ||
      destination.pathname.startsWith("/v1/") ||
      [...destination.searchParams.keys()].some((key) => sensitiveKey.test(key))
    ) {
      return "/home";
    }
    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return "/home";
  }
}

function notifyTripConflict(tripId: string | undefined): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("ambla:trip-conflict", {
      detail: { message: TRIP_CONFLICT_DETAIL, tripId },
    }),
  );
}

function tripIdFromPath(path: string): string | undefined {
  return /^\/v1\/trips\/([^/?]+)/.exec(path)?.[1];
}

function mutationRequiresTripRevision(path: string, method: string): boolean {
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return false;
  }
  return ![
    /\/places\/search(?:\?|$)/,
    /\/ambla\/(?:ask|review|suggest|jobs)(?:\?|$)/,
    /\/proposals(?:\?|$)/,
    /\/proposals\/[^/]+\/(?:dismiss|adjust)(?:\?|$)/,
    /\/today\/(?:context|delay)(?:\?|$)/,
    /\/stops\/preview(?:\?|$)/,
    /\/claim(?:\?|$)/,
  ].some((pattern) => pattern.test(path));
}

function rememberTripRevision(
  tripId: string | undefined,
  method: string,
  required: boolean,
  ok: boolean,
  data: unknown,
): void {
  if (!tripId || !ok) {
    return;
  }
  if (data && typeof data === "object" && "revision" in data && typeof data.revision === "number") {
    tripRevisions.set(tripId, data.revision);
    return;
  }
  if (method !== "GET" && required) {
    const current = tripRevisions.get(tripId);
    if (current !== undefined) {
      tripRevisions.set(tripId, current + 1);
    }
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

function isLogoutPath(path: string): boolean {
  const pathname = path.split("?")[0];
  return (
    pathname === "/v1/auth/sign-out" ||
    pathname === "/api/auth/sign-out" ||
    pathname === "/v1/identity/guest/sign-out"
  );
}

function forgetOfflineIdentity(options?: { preserveRecoveryState?: boolean }): void {
  if (options?.preserveRecoveryState) {
    identityPromise = undefined;
    tripRevisions.clear();
  } else {
    resetOfflineIdentity();
  }
  clearOfflineCache();
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    void navigator.serviceWorker.controller?.postMessage("ambla:clear-cache");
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
