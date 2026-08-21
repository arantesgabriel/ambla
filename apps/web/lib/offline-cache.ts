const USER_KEY = "ambla.offline.user";
const SESSION_USER_KEY = "ambla.offline.session-user";
const PREFIX = "ambla.critical.";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const OFFLINE_MUTATION_DETAIL =
  "You need a connection to change the trip. Your saved plan is still available.";

export const OFFLINE_READ_DETAIL =
  "You're offline. Your saved trip information is still available. Some live information may be unavailable.";

const CRITICAL_PATH =
  /^\/v1\/(home|trips\/[^/]+(?:\/(today|overview|bookings|timeline|journey))?)$/;

export interface CriticalSnapshot<T = unknown> {
  readonly cachedAt: string;
  readonly data: T;
  readonly path: string;
  readonly userId: string;
}

export interface OfflineStorage {
  clear(): void;
  getItem(key: string): string | null;
  key(index: number): string | null;
  readonly length: number;
  removeItem(key: string): void;
  setItem(key: string, value: string): void;
}

interface MemoryState {
  confirmedUserId: string | undefined;
  identityStorage: Pick<OfflineStorage, "getItem" | "removeItem" | "setItem"> | undefined;
  pending: Array<{ data: unknown; path: string }>;
  storage: OfflineStorage;
  storageLocked: boolean;
}

const memory: MemoryState = {
  confirmedUserId: undefined,
  identityStorage: undefined,
  pending: [],
  storage: createMemoryStorage(),
  storageLocked: false,
};

export function configureOfflineStorage(storage: OfflineStorage): void {
  memory.storage = storage;
  memory.storageLocked = true;
  memory.confirmedUserId = undefined;
  memory.identityStorage = undefined;
}

export function configureOfflineSessionStorage(
  storage: Pick<OfflineStorage, "getItem" | "removeItem" | "setItem">,
): void {
  memory.identityStorage = storage;
  const persisted = currentOfflineUserId();
  const sessionUser = storage.getItem(SESSION_USER_KEY);
  memory.confirmedUserId = persisted && persisted === sessionUser ? persisted : undefined;
}

export function isCriticalReadPath(path: string): boolean {
  const pathname = path.split("?")[0] ?? path;
  return CRITICAL_PATH.test(pathname);
}

export function currentOfflineUserId(): string | undefined {
  return memory.storage.getItem(USER_KEY) ?? undefined;
}

export function isolateOfflineUser(userId: string): void {
  const previous = currentOfflineUserId();
  memory.storage.setItem(USER_KEY, userId);
  memory.confirmedUserId = userId;
  memory.identityStorage?.setItem(SESSION_USER_KEY, userId);
  if (previous && previous !== userId) {
    removeKeys((key) => key.startsWith(PREFIX) && !key.startsWith(`${PREFIX}${userId}:`));
  }
  for (const entry of memory.pending) {
    writeSnapshot(userId, entry.path, entry.data);
  }
  memory.pending = [];
}

export function clearOfflineCache(): void {
  memory.pending = [];
  memory.confirmedUserId = undefined;
  memory.identityStorage?.removeItem(SESSION_USER_KEY);
  memory.storage.removeItem(USER_KEY);
  removeKeys((key) => key.startsWith(PREFIX));
}

export function rememberCriticalSnapshot(path: string, data: unknown): void {
  if (!isCriticalReadPath(path)) {
    return;
  }
  const userId = currentOfflineUserId();
  if (!userId || memory.confirmedUserId !== userId) {
    memory.pending.push({ data, path });
    return;
  }
  writeSnapshot(userId, path, data);
}

export function readCriticalSnapshot<T>(
  path: string,
  now = Date.now(),
): CriticalSnapshot<T> | undefined {
  const userId = currentOfflineUserId();
  if (!userId || memory.confirmedUserId !== userId) {
    return undefined;
  }
  const raw = memory.storage.getItem(snapshotKey(userId, path));
  if (!raw) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(raw) as CriticalSnapshot<T>;
    if (parsed.userId !== userId || parsed.path !== path) {
      return undefined;
    }
    if (now - Date.parse(parsed.cachedAt) > MAX_AGE_MS) {
      memory.storage.removeItem(snapshotKey(userId, path));
      return undefined;
    }
    return parsed;
  } catch {
    return undefined;
  }
}

export function mutationBlockedReason(online = defaultOnline()): string | undefined {
  if (online) {
    return undefined;
  }
  return OFFLINE_MUTATION_DETAIL;
}

function writeSnapshot(userId: string, path: string, data: unknown): void {
  const snapshot: CriticalSnapshot = {
    cachedAt: new Date().toISOString(),
    data,
    path,
    userId,
  };
  memory.storage.setItem(snapshotKey(userId, path), JSON.stringify(snapshot));
}

function snapshotKey(userId: string, path: string): string {
  return `${PREFIX}${userId}:${path.split("?")[0]}`;
}

function removeKeys(predicate: (key: string) => boolean): void {
  const keys: string[] = [];
  for (let index = 0; index < memory.storage.length; index += 1) {
    const key = memory.storage.key(index);
    if (key && predicate(key)) {
      keys.push(key);
    }
  }
  for (const key of keys) {
    memory.storage.removeItem(key);
  }
}

function defaultOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

function createMemoryStorage(): OfflineStorage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear() {
      values.clear();
    },
    getItem(key) {
      return values.get(key) ?? null;
    },
    key(index) {
      return [...values.keys()][index] ?? null;
    },
    removeItem(key) {
      values.delete(key);
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

export function bindBrowserOfflineStorage(): void {
  if (memory.storageLocked || typeof window === "undefined") {
    return;
  }
  memory.storage = window.localStorage;
  memory.identityStorage = window.sessionStorage;
  const persisted = currentOfflineUserId();
  const sessionUser = window.sessionStorage.getItem(SESSION_USER_KEY);
  memory.confirmedUserId = persisted && persisted === sessionUser ? persisted : undefined;
  memory.storageLocked = true;
}
