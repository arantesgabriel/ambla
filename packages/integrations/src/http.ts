import { ProviderTimeoutError, ProviderUnavailableError } from "./errors.js";

export const DEFAULT_PROVIDER_TIMEOUT_MS = 5_000;
export const INTERACTIVE_PROVIDER_BUDGET_MS = 8_000;
export const PROVIDER_RETRY_LIMIT = 1;
export const PROVIDER_CIRCUIT_FAILURE_THRESHOLD = 5;
export const PROVIDER_CIRCUIT_COOLDOWN_MS = 30_000;

export interface ProviderFetch {
  (url: string, init: RequestInit): Promise<Response>;
}

export interface ProviderCircuit {
  beforeCall(capability: string): void;
  recordFailure(capability: string): void;
  recordSuccess(capability: string): void;
}

interface CircuitState {
  failures: number;
  openedAt?: number;
}

export function createProviderCircuit(
  options: {
    clock?: { now(): Date };
    cooldownMs?: number;
    failureThreshold?: number;
  } = {},
): ProviderCircuit {
  const clock = options.clock ?? { now: () => new Date() };
  const cooldownMs = options.cooldownMs ?? PROVIDER_CIRCUIT_COOLDOWN_MS;
  const failureThreshold = options.failureThreshold ?? PROVIDER_CIRCUIT_FAILURE_THRESHOLD;
  const states = new Map<string, CircuitState>();

  return {
    beforeCall(capability) {
      const state = states.get(capability);
      if (!state?.openedAt) {
        return;
      }
      if (clock.now().getTime() - state.openedAt >= cooldownMs) {
        states.set(capability, { failures: 0 });
        return;
      }
      throw new ProviderUnavailableError(capability);
    },
    recordFailure(capability) {
      const current = states.get(capability) ?? { failures: 0 };
      const failures = current.failures + 1;
      states.set(capability, {
        failures,
        ...(failures >= failureThreshold ? { openedAt: clock.now().getTime() } : {}),
      });
    },
    recordSuccess(capability) {
      states.set(capability, { failures: 0 });
    },
  };
}

export async function fetchProviderJson<T>(input: {
  body?: unknown;
  capability: string;
  circuit?: ProviderCircuit;
  fetch?: ProviderFetch;
  headers?: Record<string, string>;
  idempotent?: boolean;
  method?: string;
  timeoutMs?: number;
  url: string;
}): Promise<T> {
  const method = input.method ?? (input.body === undefined ? "GET" : "POST");
  const idempotent = input.idempotent ?? method === "GET";
  const attemptTimeout = input.timeoutMs ?? DEFAULT_PROVIDER_TIMEOUT_MS;
  const deadline = Date.now() + INTERACTIVE_PROVIDER_BUDGET_MS;
  let attempt = 0;
  let lastError: unknown;

  while (attempt <= (idempotent ? PROVIDER_RETRY_LIMIT : 0)) {
    input.circuit?.beforeCall(input.capability);
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      break;
    }
    try {
      const result = await once<T>({
        ...input,
        fetch: input.fetch ?? fetch,
        method,
        timeoutMs: Math.min(attemptTimeout, remaining),
      });
      input.circuit?.recordSuccess(input.capability);
      return result;
    } catch (error) {
      lastError = error;
      input.circuit?.recordFailure(input.capability);
      attempt += 1;
      if (!idempotent || attempt > PROVIDER_RETRY_LIMIT) {
        throw error;
      }
      const waitMs = retryDelayMs(error, deadline);
      if (waitMs === undefined) {
        throw error;
      }
      await delay(waitMs);
    }
  }
  throw lastError instanceof Error ? lastError : new ProviderUnavailableError(input.capability);
}

async function once<T>(input: {
  body?: unknown;
  capability: string;
  fetch: ProviderFetch;
  headers?: Record<string, string>;
  method: string;
  timeoutMs: number;
  url: string;
}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), input.timeoutMs);
  try {
    const response = await input.fetch(input.url, {
      headers: {
        accept: "application/json",
        ...(input.body === undefined ? {} : { "content-type": "application/json" }),
        ...input.headers,
      },
      method: input.method,
      signal: controller.signal,
      ...(input.body === undefined ? {} : { body: JSON.stringify(input.body) }),
    });
    if (!response.ok) {
      const error = new ProviderUnavailableError(input.capability);
      const retryAfter = response.headers.get("retry-after");
      if (retryAfter) {
        (error as ProviderUnavailableError & { retryAfterMs?: number }).retryAfterMs =
          Number.parseFloat(retryAfter) * 1000;
      }
      (error as ProviderUnavailableError & { retryable?: boolean }).retryable =
        response.status === 429 || response.status >= 500;
      throw error;
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ProviderUnavailableError) {
      throw error;
    }
    if (error instanceof Error && error.name === "AbortError") {
      throw new ProviderTimeoutError(input.capability);
    }
    throw new ProviderUnavailableError(input.capability);
  } finally {
    clearTimeout(timeout);
  }
}

function retryDelayMs(error: unknown, deadline: number): number | undefined {
  const remaining = deadline - Date.now();
  if (remaining <= 0) {
    return undefined;
  }
  if (error instanceof ProviderTimeoutError) {
    return 0;
  }
  if (error instanceof ProviderUnavailableError) {
    const retryable = (error as ProviderUnavailableError & { retryable?: boolean }).retryable;
    const retryAfterMs = (error as ProviderUnavailableError & { retryAfterMs?: number })
      .retryAfterMs;
    if (retryable === false) {
      return undefined;
    }
    if (retryAfterMs !== undefined) {
      return retryAfterMs <= remaining ? retryAfterMs : undefined;
    }
    return 0;
  }
  return undefined;
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
