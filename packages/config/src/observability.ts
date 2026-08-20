import * as Sentry from "@sentry/node";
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
}

export interface Telemetry {
  readonly enabled: boolean;
  captureException(error: unknown): void;
}

export function initializeTelemetry(options: TelemetryOptions): Telemetry {
  if (!options.dsn) {
    return { captureException() {}, enabled: false };
  }

  Sentry.init({
    beforeSend(event) {
      return scrubSensitiveTelemetry(event) as typeof event;
    },
    dsn: options.dsn,
    enabled: true,
    environment: options.environment,
    initialScope: { tags: { service: options.service } },
    sendDefaultPii: false,
    tracesSampleRate: 0,
  });

  return {
    captureException(error) {
      Sentry.captureException(error);
    },
    enabled: true,
  };
}
