import type { RuntimeSpan, RuntimeTracer } from "@ambla/config/observability";
import { describe, expect, it, vi } from "vitest";

import { buildApi } from "./app.js";

interface RecordedSpan {
  attributes: Record<string, unknown>;
  ended: boolean;
  name: string;
}

function recordingTracer() {
  const spans: RecordedSpan[] = [];
  const tracer = {
    startSpan(name: string, options?: { attributes?: Record<string, unknown> }) {
      const recorded: RecordedSpan = {
        attributes: { ...options?.attributes },
        ended: false,
        name,
      };
      spans.push(recorded);
      return {
        addEvent() {
          return this;
        },
        end() {
          recorded.ended = true;
        },
        isRecording: () => true,
        recordException() {},
        setAttribute(key: string, value: unknown) {
          recorded.attributes[key] = value;
          return this;
        },
        setAttributes(attributes: Record<string, unknown>) {
          Object.assign(recorded.attributes, attributes);
          return this;
        },
        setStatus() {
          return this;
        },
        spanContext: () => ({ spanId: "0000000000000001", traceFlags: 1, traceId: "0".repeat(32) }),
        updateName() {
          return this;
        },
      } as unknown as RuntimeSpan;
    },
  } as RuntimeTracer;
  return { spans, tracer };
}

describe("OTel-compatible request tracing", () => {
  it("propagates safe request and operation correlation to readiness and spans", async () => {
    const recording = recordingTracer();
    const readiness = { check: vi.fn(async () => undefined) };
    const api = buildApi({
      corsOrigins: [],
      logger: false,
      readiness,
      readinessTimeoutMs: 50,
      tracer: recording.tracer,
    });

    const response = await api.inject({
      headers: {
        "x-operation-id": "operation-123",
        "x-request-id": "request-123",
      },
      method: "GET",
      url: "/health/ready",
    });
    await api.close();

    expect(response.headers["x-operation-id"]).toBe("operation-123");
    expect(readiness.check).toHaveBeenCalledWith({
      operationId: "operation-123",
      requestId: "request-123",
    });
    expect(recording.spans).toEqual([
      expect.objectContaining({
        attributes: expect.objectContaining({
          "ambla.operation.id": "operation-123",
          "ambla.request.id": "request-123",
        }),
        ended: true,
        name: "http.server.request",
      }),
    ]);
  });

  it("records only the request pathname in the OTel url.path attribute", async () => {
    const recording = recordingTracer();
    const api = buildApi({
      corsOrigins: [],
      logger: false,
      readiness: { check: vi.fn(async () => undefined) },
      readinessTimeoutMs: 50,
      tracer: recording.tracer,
    });

    await api.inject({ method: "GET", url: "/health/live?shareToken=SPAN-URL-SECRET" });
    await api.close();

    expect(JSON.stringify(recording.spans)).not.toContain("SPAN-URL-SECRET");
    expect(recording.spans[0]?.attributes["url.path"]).toBe("/health/live");
  });
});
