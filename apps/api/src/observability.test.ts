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
      deeply: {
        nested: {
          arbitrary: {
            sessionToken: "NESTED-TOKEN-SECRET",
            url: "https://ambla.example/join?shareToken=URL-TOKEN-SECRET&safe=value",
          },
        },
      },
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
    logger.info(
      { sessionToken: "CROSS-ARG-SECRET" },
      "A second argument repeated CROSS-ARG-SECRET",
    );

    const output = destination.chunks.join("");
    for (const secret of [
      "AUTH-SECRET",
      "BOOK-SECRET",
      "COOKIE-SECRET",
      "CROSS-ARG-SECRET",
      "GUEST-SECRET",
      "MAGIC-SECRET",
      "NESTED-TOKEN-SECRET",
      "PAYMENT-SECRET",
      "PRIVATE-PROMPT",
      "SHARE-SECRET",
      "URL-TOKEN-SECRET",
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

    createJobLogger(logger, {
      capability: "ambla_complex",
      jobId: "job-123",
      operationId: "operation-123",
      requestId: "request-123",
      tripId: "trip-123",
    }).info("started");

    expect(JSON.parse(destination.chunks.join(""))).toEqual(
      expect.objectContaining({
        capability: "ambla_complex",
        jobId: "job-123",
        operationId: "operation-123",
        requestId: "request-123",
        service: "ambla-worker",
        tripId: "trip-123",
      }),
    );
    expect(destination.chunks.join("")).not.toContain("prompt");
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

  it("scrubs exception messages, token-bearing URLs, breadcrumbs and request data before Sentry transport", async () => {
    const envelopes: unknown[] = [];
    const telemetry = initializeTelemetry({
      dsn: "https://public@example.invalid/1",
      environment: "test",
      service: "ambla-api",
      transport: () => ({
        flush: async () => true,
        send: async (envelope: unknown) => {
          envelopes.push(envelope);
          return {};
        },
      }),
    });
    telemetry.addBreadcrumb({
      data: { request: { deep: { guestSessionToken: "BREADCRUMB-SECRET" } } },
      message: "https://ambla.example/join?token=BREADCRUMB-URL-SECRET",
    });

    telemetry.captureException(
      new Error(
        "Magic Link token=MESSAGE-SECRET at https://ambla.example/callback?token=EXCEPTION-URL-SECRET",
      ),
    );
    telemetry.captureMessage("core-5xx", "error", {
      requestId: "request-123",
      runbook: "docs/ops/SLO_Alerts_Runbook.md#core-5xx",
    });
    await telemetry.flush();

    const transported = JSON.stringify(envelopes);
    expect(envelopes).toHaveLength(2);
    expect(transported).toContain("core-5xx");
    for (const secret of [
      "BREADCRUMB-SECRET",
      "BREADCRUMB-URL-SECRET",
      "EXCEPTION-URL-SECRET",
      "MESSAGE-SECRET",
    ]) {
      expect(transported).not.toContain(secret);
    }
    await telemetry.close();
  });
});
