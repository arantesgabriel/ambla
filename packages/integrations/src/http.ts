import { ProviderTimeoutError, ProviderUnavailableError } from "./errors.js";

export const DEFAULT_PROVIDER_TIMEOUT_MS = 2_500;

export async function fetchProviderJson<T>(input: {
  body?: unknown;
  capability: string;
  headers?: Record<string, string>;
  method?: string;
  timeoutMs?: number;
  url: string;
}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    input.timeoutMs ?? DEFAULT_PROVIDER_TIMEOUT_MS,
  );
  try {
    const response = await fetch(input.url, {
      headers: {
        accept: "application/json",
        ...(input.body === undefined ? {} : { "content-type": "application/json" }),
        ...input.headers,
      },
      method: input.method ?? (input.body === undefined ? "GET" : "POST"),
      signal: controller.signal,
      ...(input.body === undefined ? {} : { body: JSON.stringify(input.body) }),
    });
    if (!response.ok) {
      throw new ProviderUnavailableError(input.capability);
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
