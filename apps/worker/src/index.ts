import { createTripCommands } from "@ambla/application";
import { ConfigValidationError, parseWorkerConfig } from "@ambla/config";
import {
  createServiceLogger,
  getRuntimeTracer,
  initializeTelemetry,
} from "@ambla/config/observability";
import {
  AMBLA_COMPLEX_QUEUE,
  createDatabase,
  createPrismaTripWorkspace,
  startAmblaJobBoss,
  type DatabaseTracer,
} from "@ambla/database";

export const workerRuntime = { service: "ambla-worker" } as const;

async function start(): Promise<void> {
  const config = parseWorkerConfig(process.env);
  const logger = createServiceLogger({ level: config.logLevel, service: workerRuntime.service });
  const telemetry = initializeTelemetry({
    dsn: config.sentryDsn,
    environment: config.sentryEnvironment ?? config.nodeEnv,
    service: workerRuntime.service,
  });
  const tracer = getRuntimeTracer(workerRuntime.service);
  const database = createDatabase({
    readinessTimeoutMs: config.databaseReadinessTimeoutMs,
    tracer: tracer as DatabaseTracer,
    url: config.databaseUrl,
  });

  try {
    await database.check();
    const trips = createTripCommands({
      enableAmblaComplex: config.enableAmblaComplex,
      enableFuelPriceEnrichment: config.enableFuelPriceEnrichment,
      enableSmartStopEnrichment: config.enableSmartStopEnrichment,
      enableWeatherEnrichment: config.enableWeatherEnrichment,
      workspace: createPrismaTripWorkspace(database.client),
    });
    const boss = await startAmblaJobBoss(config.databaseUrl);
    await boss.work(
      AMBLA_COMPLEX_QUEUE,
      { localConcurrency: config.workerConcurrency },
      async ([job]) => {
        const jobId =
          job && typeof job.data === "object" && job.data && "jobId" in job.data
            ? String((job.data as { jobId?: unknown }).jobId ?? "")
            : "";
        if (!jobId) {
          return;
        }
        await trips.processAmblaJob(jobId);
      },
    );
    logger.info(
      { status: "ready", workerConcurrency: config.workerConcurrency },
      "Worker runtime ready",
    );

    const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
      logger.info({ signal }, "Stopping worker");
      await boss.stop({ graceful: true, timeout: 5 });
      await database.disconnect();
    };
    process.once("SIGINT", () => void shutdown("SIGINT"));
    process.once("SIGTERM", () => void shutdown("SIGTERM"));
  } catch (error) {
    logger.error(
      { errorName: error instanceof Error ? error.name : "UnknownError" },
      "Worker startup failed",
    );
    telemetry.captureException(error);
    await database.disconnect();
    process.exitCode = 1;
  }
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
