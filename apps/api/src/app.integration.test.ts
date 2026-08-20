import { afterEach, describe, expect, it, vi } from "vitest";

import { buildApi, type ReadinessProbe } from "./app.js";

const openApis = [] as ReturnType<typeof buildApi>[];

afterEach(async () => {
  await Promise.all(openApis.splice(0).map(async (api) => api.close()));
});

function buildWithProbe(readiness: ReadinessProbe) {
  const api = buildApi({ logger: false, readiness });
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
});
