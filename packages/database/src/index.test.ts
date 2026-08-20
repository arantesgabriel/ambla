import { describe, expect, it, vi } from "vitest";

import {
  DatabaseReadinessTimeoutError,
  createPostgresReadinessProbe,
  type DatabaseTracer,
} from "./index.js";

describe("bounded PostgreSQL readiness", () => {
  it("times out a stalled query within the configured readiness budget", async () => {
    const probe = createPostgresReadinessProbe({
      query: vi.fn(() => new Promise(() => undefined)),
      timeoutMs: 20,
    });
    const startedAt = performance.now();

    await expect(probe.check()).rejects.toBeInstanceOf(DatabaseReadinessTimeoutError);
    expect(performance.now() - startedAt).toBeLessThan(250);
  });

  it("emits an OTel-compatible database span with propagated correlation", async () => {
    const ended = vi.fn();
    const setStatus = vi.fn();
    const startSpan = vi.fn(() => ({ end: ended, setStatus }));
    const probe = createPostgresReadinessProbe({
      query: vi.fn(async () => ({ rowCount: 1 })),
      timeoutMs: 50,
      tracer: { startSpan } as unknown as DatabaseTracer,
    });

    await probe.check({ operationId: "operation-123", requestId: "request-123" });

    expect(startSpan).toHaveBeenCalledWith(
      "db.readiness",
      expect.objectContaining({
        attributes: expect.objectContaining({
          "ambla.operation.id": "operation-123",
          "ambla.request.id": "request-123",
          "db.system": "postgresql",
        }),
      }),
    );
    expect(setStatus).toHaveBeenCalled();
    expect(ended).toHaveBeenCalledOnce();
  });
});
