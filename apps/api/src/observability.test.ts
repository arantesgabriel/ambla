import { Writable } from "node:stream";

import { describe, expect, it } from "vitest";

import { buildApi } from "./app.js";
import { createJobLogger, createServiceLogger, initializeTelemetry } from "./observability.js";

function memoryDestination() {
  const chunks: string[] = [];
  return {
    chunks,
    stream: new Writable({
      write(chunk: Buffer, _encoding, callback) {
        chunks.push(chunk.toString("utf8"));
        callback();
      },
    }),
  };
}

describe("safe structured observability", () => {
  it("redacts prohibited secrets and precise location while retaining correlation", () => {
    const destination = memoryDestination();
    const logger = createServiceLogger({
      destination: destination.stream,
      level: "info",
      service: "ambla-api",
    });

    logger.info({
      operationId: "operation-123",
      req: {
        body: {
          bookingConfirmationCode: "BOOK-SECRET",
          guestSessionToken: "GUEST-SECRET",
          latitude: -23.5505,
          longitude: -46.6333,
          magicLinkToken: "MAGIC-SECRET",
          paymentData: "PAYMENT-SECRET",
          prompt: "PRIVATE-PROMPT",
          shareToken: "SHARE-SECRET",
        },
        headers: { authorization: "Bearer AUTH-SECRET", cookie: "session=COOKIE-SECRET" },
      },
    });

    const output = destination.chunks.join("");
    for (const secret of [
      "AUTH-SECRET",
      "BOOK-SECRET",
      "COOKIE-SECRET",
      "GUEST-SECRET",
      "MAGIC-SECRET",
      "PAYMENT-SECRET",
      "PRIVATE-PROMPT",
      "SHARE-SECRET",
      "-23.5505",
      "-46.6333",
    ]) {
      expect(output).not.toContain(secret);
    }
    expect(output).toContain("operation-123");
    expect(output).toContain("[Redacted]");
  });

  it("binds worker job and operation correlation metadata", () => {
    const destination = memoryDestination();
    const logger = createServiceLogger({
      destination: destination.stream,
      level: "info",
      service: "ambla-worker",
    });

    createJobLogger(logger, { jobId: "job-123", operationId: "operation-123" }).info("started");

    expect(JSON.parse(destination.chunks.join(""))).toEqual(
      expect.objectContaining({
        jobId: "job-123",
        operationId: "operation-123",
        service: "ambla-worker",
      }),
    );
  });

  it("includes the API request correlation id in structured request logs", async () => {
    const destination = memoryDestination();
    const logger = createServiceLogger({
      destination: destination.stream,
      level: "info",
      service: "ambla-api",
    });
    const api = buildApi({ logger, readiness: { check: async () => undefined } });

    await api.inject({
      headers: { "x-request-id": "request-correlation-123" },
      method: "GET",
      url: "/health/live",
    });
    await api.close();

    expect(destination.chunks.join("")).toContain('"reqId":"request-correlation-123"');
  });

  it("keeps telemetry disabled and safe when optional Sentry credentials are absent", () => {
    const telemetry = initializeTelemetry({
      dsn: undefined,
      environment: "test",
      service: "ambla-api",
    });

    expect(telemetry.enabled).toBe(false);
    expect(() => telemetry.captureException(new Error("not sent"))).not.toThrow();
  });
});
