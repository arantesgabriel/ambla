import { afterEach, describe, expect, it, vi } from "vitest";

import { buildApi, type ReadinessProbe } from "./app.js";

const openApis = [] as ReturnType<typeof buildApi>[];

afterEach(async () => {
  await Promise.all(openApis.splice(0).map(async (api) => api.close()));
});

function buildWithProbe(readiness: ReadinessProbe) {
  const api = buildApi({
    corsOrigins: ["https://allowed.example"],
    logger: false,
    readiness,
    readinessTimeoutMs: 25,
  });
  openApis.push(api);
  return api;
}

describe("API health boundary", () => {
  it("reports liveness without touching the database", async () => {
    const readiness = { check: vi.fn(async () => undefined) };
    const api = buildWithProbe(readiness);

    const response = await api.inject({ method: "GET", url: "/health/live" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ service: "ambla-api", status: "ok" });
    expect(readiness.check).not.toHaveBeenCalled();
  });

  it("reports readiness only after PostgreSQL responds", async () => {
    const readiness = { check: vi.fn(async () => undefined) };
    const api = buildWithProbe(readiness);

    const response = await api.inject({ method: "GET", url: "/health/ready" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ checks: { database: "ok" }, status: "ok" });
    expect(JSON.stringify(response.json())).not.toMatch(/openrouter|google|places|weather|fuel/i);
    expect(readiness.check).toHaveBeenCalledOnce();
  });

  it("returns 503 when PostgreSQL is unavailable and ignores degradable providers", async () => {
    const api = buildWithProbe({
      check: vi.fn(async () => {
        throw new Error("database is unavailable");
      }),
    });

    const response = await api.inject({ method: "GET", url: "/health/ready" });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ checks: { database: "failed" }, status: "unavailable" });
  });

  it("bounds a stalled database probe and returns 503", async () => {
    const api = buildWithProbe({ check: vi.fn(() => new Promise<void>(() => undefined)) });
    const startedAt = performance.now();

    const response = await api.inject({ method: "GET", url: "/health/ready" });

    expect(response.statusCode).toBe(503);
    expect(performance.now() - startedAt).toBeLessThan(250);
  });

  it("allows configured origins and supports their preflight", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const response = await api.inject({
      headers: { origin: "https://allowed.example" },
      method: "GET",
      url: "/health/live",
    });
    const preflight = await api.inject({
      headers: {
        "access-control-request-method": "GET",
        origin: "https://allowed.example",
      },
      method: "OPTIONS",
      url: "/health/live",
    });

    expect(response.headers["access-control-allow-origin"]).toBe("https://allowed.example");
    expect(preflight.statusCode).toBe(204);
    expect(preflight.headers["access-control-allow-origin"]).toBe("https://allowed.example");
  });

  it("does not grant CORS access to unlisted origins", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const response = await api.inject({
      headers: { origin: "https://attacker.example" },
      method: "GET",
      url: "/health/live",
    });

    expect(response.headers).not.toHaveProperty("access-control-allow-origin");

    const preflight = await api.inject({
      headers: {
        "access-control-request-method": "GET",
        origin: "https://attacker.example",
      },
      method: "OPTIONS",
      url: "/health/live",
    });
    expect(preflight.headers).not.toHaveProperty("access-control-allow-origin");
  });

  it("accepts a safe incoming correlation id and returns it to the caller", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const response = await api.inject({
      headers: { "x-request-id": "request-123" },
      method: "GET",
      url: "/health/live",
    });

    expect(response.headers["x-request-id"]).toBe("request-123");
  });

  it("replaces an unsafe incoming correlation id", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const response = await api.inject({
      headers: { "x-request-id": "bad request id" },
      method: "GET",
      url: "/health/live",
    });

    expect(response.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("sets CSRF, CORS companion security headers on every response", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const response = await api.inject({ method: "GET", url: "/health/live" });

    expect(response.headers["strict-transport-security"]).toContain("max-age=");
    expect(response.headers["content-security-policy"]).toContain("default-src");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(response.headers["permissions-policy"]).toContain("geolocation=(self)");
  });

  it("rejects cookie-authenticated unsafe requests from unlisted origins", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const blocked = await api.inject({
      headers: {
        cookie: "ambla.session_token=opaque",
        origin: "https://attacker.example",
      },
      method: "POST",
      url: "/",
    });
    const allowed = await api.inject({
      headers: {
        cookie: "ambla.session_token=opaque",
        origin: "https://allowed.example",
      },
      method: "POST",
      url: "/",
    });

    expect(blocked.statusCode).toBe(403);
    expect(blocked.json().type).toBe("https://ambla.app/problems/csrf");
    expect(allowed.statusCode).toBe(404);
  });

  it("returns 429 with retry-after when the public API budget is exhausted", async () => {
    const { createFixedWindowRateLimiter } = await import("@ambla/application");
    const api = buildApi({
      corsOrigins: ["https://allowed.example"],
      logger: false,
      publicRateLimiter: createFixedWindowRateLimiter({ limit: 2, windowMs: 60_000 }),
      readiness: { check: async () => undefined },
    });
    openApis.push(api);

    expect((await api.inject({ method: "GET", url: "/" })).statusCode).toBe(200);
    expect((await api.inject({ method: "GET", url: "/" })).statusCode).toBe(200);
    const limited = await api.inject({ method: "GET", url: "/" });
    const live = await api.inject({ method: "GET", url: "/health/live" });

    expect(limited.statusCode).toBe(429);
    expect(limited.headers["retry-after"]).toBeDefined();
    expect(limited.json().type).toBe("https://ambla.app/problems/rate-limited");
    expect(live.statusCode).toBe(200);
  });

  it("answers liveness inside the directional core API p95 budget", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });
    const samples: number[] = [];
    for (let index = 0; index < 20; index += 1) {
      const started = performance.now();
      const response = await api.inject({ method: "GET", url: "/health/live" });
      samples.push(performance.now() - started);
      expect(response.statusCode).toBe(200);
    }
    samples.sort((left, right) => left - right);
    expect(samples[18]).toBeLessThan(150);
  });
});
