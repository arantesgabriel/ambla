import { parseWebConfig, scrubSensitiveTelemetry, type RuntimeEnvironment } from "@ambla/config";
import type { ErrorEvent as SentryErrorEvent } from "@sentry/nextjs";

export type WebSentryEvent = SentryErrorEvent;

export interface WebSentryOptions {
  readonly beforeSend: (event: WebSentryEvent) => WebSentryEvent;
  readonly dsn: string;
  readonly enabled: true;
  readonly sendDefaultPii: false;
  readonly tracesSampleRate: 0;
}

export interface WebSentrySdk {
  init(options: WebSentryOptions): unknown;
}

export function createWebSentryOptions(
  environment: RuntimeEnvironment,
): WebSentryOptions | undefined {
  const config = parseWebConfig(environment);
  if (!config.sentryDsn) {
    return undefined;
  }

  return {
    beforeSend(event) {
      return scrubSensitiveTelemetry(event) as WebSentryEvent;
    },
    dsn: config.sentryDsn,
    enabled: true,
    sendDefaultPii: false,
    tracesSampleRate: 0,
  };
}

export function initializeWebSentry(sdk: WebSentrySdk, environment: RuntimeEnvironment): boolean {
  const options = createWebSentryOptions(environment);
  if (!options) {
    return false;
  }

  sdk.init(options);
  return true;
}
