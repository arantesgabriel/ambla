import * as Sentry from "@sentry/node";
import { SpanStatusCode, trace, type Attributes, type Span, type Tracer } from "@opentelemetry/api";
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
  readonly jobId: string;
  readonly operationId?: string;
}

export function createJobLogger(logger: Logger, correlation: JobCorrelation): Logger {
  return logger.child(correlation);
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
  close(timeout?: number): Promise<boolean>;
  flush(timeout?: number): Promise<boolean>;
}

export function initializeTelemetry(options: TelemetryOptions): Telemetry {
  if (!options.dsn) {
    return {
      addBreadcrumb() {},
      captureException() {},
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
    initialScope: { tags: { service: options.service } },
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

export function startRuntimeSpan(
  tracer: RuntimeTracer,
  name: string,
  attributes: Attributes,
): RuntimeSpan {
  return tracer.startSpan(name, { attributes });
}

export { SpanStatusCode };
