import * as Sentry from "@sentry/node";
import { SpanStatusCode, trace, type Span, type Tracer } from "@opentelemetry/api";
import pino, { type DestinationStream, type Logger, type LevelWithSilent } from "pino";

import { REDACTED_LOG_VALUE, SENSITIVE_LOG_PATHS, scrubSensitiveTelemetry } from "./index.js";

export interface ServiceLoggerOptions {
  readonly destination?: DestinationStream;
  readonly level: LevelWithSilent;
  readonly service: "ambla-api" | "ambla-worker";
}

export function createServiceLogger(options: ServiceLoggerOptions): Logger {
  const loggerOptions = {
    base: { service: options.service },
    hooks: {
      logMethod(args: unknown[], method: (...methodArgs: unknown[]) => void) {
        method.apply(this, scrubSensitiveTelemetry(args) as unknown[]);
      },
    },
    level: options.level,
    redact: { censor: REDACTED_LOG_VALUE, paths: [...SENSITIVE_LOG_PATHS] },
  };
  return options.destination ? pino(loggerOptions, options.destination) : pino(loggerOptions);
}

export interface JobCorrelation {
  readonly capability?: string;
  readonly jobId: string;
  readonly operationId?: string;
  readonly provider?: string;
  readonly requestId?: string;
  readonly tripId?: string;
}

export function createJobLogger(logger: Logger, correlation: JobCorrelation): Logger {
  return logger.child({
    jobId: correlation.jobId,
    ...(correlation.capability ? { capability: correlation.capability } : {}),
    ...(correlation.operationId ? { operationId: correlation.operationId } : {}),
    ...(correlation.provider ? { provider: correlation.provider } : {}),
    ...(correlation.requestId ? { requestId: correlation.requestId } : {}),
    ...(correlation.tripId ? { tripId: correlation.tripId } : {}),
  });
}

export interface TelemetryOptions {
  readonly dsn: string | undefined;
  readonly environment: string;
  readonly service: "ambla-api" | "ambla-worker";
  readonly transport?: NonNullable<Parameters<typeof Sentry.init>[0]>["transport"];
}

export interface Telemetry {
  readonly enabled: boolean;
  addBreadcrumb(breadcrumb: Sentry.Breadcrumb): void;
  captureException(error: unknown): void;
  captureMessage(
    message: string,
    level?: "error" | "warning",
    context?: Readonly<Record<string, string | undefined>>,
  ): void;
  close(timeout?: number): Promise<boolean>;
  flush(timeout?: number): Promise<boolean>;
}

export function initializeTelemetry(options: TelemetryOptions): Telemetry {
  if (!options.dsn) {
    return {
      addBreadcrumb() {},
      captureException() {},
      captureMessage() {},
      async close() {
        return true;
      },
      enabled: false,
      async flush() {
        return true;
      },
    };
  }

  Sentry.init({
    beforeSend(event) {
      return scrubSensitiveTelemetry(event) as typeof event;
    },
    dsn: options.dsn,
    enabled: true,
    environment: options.environment,
    initialScope: { tags: { sentryProject: options.service, service: options.service } },
    integrations(defaultIntegrations) {
      return defaultIntegrations.filter(
        (integration) =>
          integration.name !== "ContextLines" && integration.name !== "LocalVariablesAsync",
      );
    },
    sendDefaultPii: false,
    tracesSampleRate: 0,
    ...(options.transport ? { transport: options.transport } : {}),
  });

  return {
    addBreadcrumb(breadcrumb) {
      Sentry.addBreadcrumb(scrubSensitiveTelemetry(breadcrumb) as Sentry.Breadcrumb);
    },
    captureException(error) {
      Sentry.captureException(error);
    },
    captureMessage(message, level = "warning", context = {}) {
      Sentry.withScope((scope) => {
        for (const [key, value] of Object.entries(context)) {
          if (value) scope.setTag(key, value);
        }
        Sentry.captureMessage(message, level);
      });
    },
    close(timeout) {
      return Sentry.close(timeout);
    },
    enabled: true,
    flush(timeout) {
      return Sentry.flush(timeout);
    },
  };
}

export type RuntimeSpan = Span;
export type RuntimeTracer = Pick<Tracer, "startSpan">;

export function getRuntimeTracer(service: string): RuntimeTracer {
  return trace.getTracer(service);
}

export { SpanStatusCode };
