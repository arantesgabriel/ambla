import { describe, expect, it, vi } from "vitest";

import { ProviderTimeoutError, ProviderUnavailableError } from "./errors.js";
import { createProviderCircuit, fetchProviderJson } from "./http.js";

describe("provider HTTP resilience", () => {
  it("retries an idempotent query once and honors Retry-After", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("no", {
          headers: { "Retry-After": "0" },
          status: 429,
          statusText: "Too Many",
        }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const payload = await fetchProviderJson<{ ok: boolean }>({
      capability: "Places",
      fetch: fetchImpl,
      idempotent: true,
      method: "GET",
      url: "https://places.example/lookup",
    });

    expect(payload).toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("does not retry a non-idempotent call", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(new Response("no", { status: 500, statusText: "Error" }));

    await expect(
      fetchProviderJson({
        body: { mutate: true },
        capability: "Ambla",
        fetch: fetchImpl,
        idempotent: false,
        url: "https://openrouter.example/chat",
      }),
    ).rejects.toBeInstanceOf(ProviderUnavailableError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("opens a circuit after consecutive failures and fails fast", async () => {
    const circuit = createProviderCircuit({ failureThreshold: 2 });
    const fetchImpl = vi.fn().mockResolvedValue(new Response("no", { status: 503 }));

    await expect(
      fetchProviderJson({
        capability: "Routes",
        circuit,
        fetch: fetchImpl,
        idempotent: false,
        url: "https://routes.example/compute",
      }),
    ).rejects.toBeInstanceOf(ProviderUnavailableError);
    await expect(
      fetchProviderJson({
        capability: "Routes",
        circuit,
        fetch: fetchImpl,
        idempotent: false,
        url: "https://routes.example/compute",
      }),
    ).rejects.toBeInstanceOf(ProviderUnavailableError);
    await expect(
      fetchProviderJson({
        capability: "Routes",
        circuit,
        fetch: fetchImpl,
        idempotent: false,
        url: "https://routes.example/compute",
      }),
    ).rejects.toBeInstanceOf(ProviderUnavailableError);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("times out an attempt and maps it to a provider timeout", async () => {
    const fetchImpl = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => {
            const error = new Error("aborted");
            error.name = "AbortError";
            reject(error);
          });
        }),
    );

    await expect(
      fetchProviderJson({
        capability: "FX",
        fetch: fetchImpl,
        idempotent: false,
        timeoutMs: 20,
        url: "https://fx.example/quote",
      }),
    ).rejects.toBeInstanceOf(ProviderTimeoutError);
  });
});
