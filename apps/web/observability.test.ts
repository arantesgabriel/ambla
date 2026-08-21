import { REDACTED_LOG_VALUE } from "@ambla/config";
import { describe, expect, it, vi } from "vitest";

import { initializeWebSentry, type WebSentryOptions } from "./observability.js";

describe("web Sentry instrumentation", () => {
  it("is a safe no-op when NEXT_PUBLIC_SENTRY_DSN is absent", () => {
    const init = vi.fn();

    const enabled = initializeWebSentry({ init }, { NEXT_PUBLIC_API_URL: "http://localhost:3001" });

    expect(enabled).toBe(false);
    expect(init).not.toHaveBeenCalled();
  });

  it("scrubs sensitive event data and disables default PII", () => {
    const options: WebSentryOptions[] = [];
    const enabled = initializeWebSentry(
      { init: (value) => options.push(value) },
      {
        NEXT_PUBLIC_API_URL: "http://localhost:3001",
        NEXT_PUBLIC_SENTRY_DSN: "https://public@example.ingest.sentry.io/42",
        NODE_ENV: "test",
      },
    );

    expect(enabled).toBe(true);
    expect(options).toHaveLength(1);
    expect(options[0]).toMatchObject({
      enabled: true,
      environment: "test",
      initialScope: { tags: { sentryProject: "ambla-web", service: "ambla-web" } },
      sendDefaultPii: false,
      tracesSampleRate: 0,
    });

    const scrubbed = options[0]?.beforeSend({
      extra: {
        bookingConfirmationCode: "ABC-123",
        city: "Lisbon",
        prompt: "private trip details",
      },
      request: { headers: { authorization: "Bearer secret", cookie: "session=secret" } },
      type: undefined,
    });

    expect(scrubbed).toEqual({
      extra: {
        bookingConfirmationCode: REDACTED_LOG_VALUE,
        city: "Lisbon",
        prompt: REDACTED_LOG_VALUE,
      },
      request: {
        headers: {
          authorization: REDACTED_LOG_VALUE,
          cookie: REDACTED_LOG_VALUE,
        },
      },
      type: undefined,
    });
  });
});
