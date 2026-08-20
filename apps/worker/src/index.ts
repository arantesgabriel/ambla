import { ConfigValidationError, parseWorkerConfig } from "@ambla/config";
import { createServiceLogger, initializeTelemetry } from "@ambla/config/observability";
import { createDatabase } from "@ambla/database";

export const workerRuntime = { service: "ambla-worker" } as const;

async function start(): Promise<void> {
  const config = parseWorkerConfig(process.env);
  const logger = createServiceLogger({ level: config.logLevel, service: workerRuntime.service });
  const telemetry = initializeTelemetry({
    dsn: config.sentryDsn,
    environment: config.sentryEnvironment ?? config.nodeEnv,
    service: workerRuntime.service,
  });
  const database = createDatabase({ url: config.databaseUrl });

  try {
    await database.check();
    logger.info(
      { status: "ready", workerConcurrency: config.workerConcurrency },
      "Worker runtime ready",
    );
  } catch (error) {
    logger.error(
      { errorName: error instanceof Error ? error.name : "UnknownError" },
      "Worker startup failed",
    );
    telemetry.captureException(error);
    await database.disconnect();
    process.exitCode = 1;
    return;
  }

  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    logger.info({ signal }, "Stopping worker");
    await database.disconnect();
  };
  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
}

try {
  await start();
} catch (error) {
  const message =
    error instanceof ConfigValidationError
      ? error.message
      : "Worker startup failed before structured logging was available.";
  console.error(message);
  process.exitCode = 1;
}
