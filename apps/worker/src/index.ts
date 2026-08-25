import { createTripCommands } from "@ambla/application";
import { ConfigValidationError, parseWorkerConfig } from "@ambla/config";
import {
  createJobLogger,
  createServiceLogger,
  getRuntimeTracer,
  initializeTelemetry,
} from "@ambla/config/observability";
import { recordOperationalMetric } from "@ambla/domain";
import {
  AMBLA_COMPLEX_QUEUE,
  createDatabase,
  createPrismaPrivacyCommands,
  createPrismaTripWorkspace,
  registerGuestLifecycleReportWorker,
  registerPrivacyPurgeWorker,
  startAmblaJobBoss,
  type DatabaseTracer,
} from "@ambla/database";
import {
  APPROVED_OPENROUTER_PROVIDERS,
  createOpenRouterAmblaAdapter,
  fetchProviderJson,
} from "@ambla/integrations";

import { startWorkerHealthServer } from "./health.js";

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
    const health = await startWorkerHealthServer({
      check: (correlation) => database.check(correlation),
      host: config.host,
      port: config.port,
    });
    const trips = createTripCommands({
      enableAmblaComplex: config.enableAmblaComplex,
      enableFuelPriceEnrichment: config.enableFuelPriceEnrichment,
      enableSmartStopEnrichment: config.enableSmartStopEnrichment,
      enableWeatherEnrichment: config.enableWeatherEnrichment,
      onAmblaUsage: (usage) => {
        logger.info(
          {
            capability: usage.capability,
            latencyMs: usage.latencyMs,
            model: usage.model,
            provider: usage.provider,
            structuredOutputValid: usage.structuredOutputValid,
          },
          "ambla.ai.usage",
        );
      },
      workspace: createPrismaTripWorkspace(database.client),
      ...(config.openRouterApiKey
        ? {
            ambla: createOpenRouterAmblaAdapter({
              apiKey: config.openRouterApiKey,
              approvedProviders: config.openRouterApprovedProviders.filter((provider) =>
                (APPROVED_OPENROUTER_PROVIDERS as readonly string[]).includes(provider),
              ),
              fetchJson: fetchProviderJson,
            }),
          }
        : {}),
    });
    const boss = await startAmblaJobBoss(config.databaseUrl);
    const privacy = createPrismaPrivacyCommands(database.client);
    await registerPrivacyPurgeWorker(boss, async () => {
      const purged = await privacy.completeDuePurges();
      logger.info({ purgedUsers: purged.length }, "Privacy purge completed");
    });
    await registerGuestLifecycleReportWorker(boss, async () => {
      const report = await trips.reportGuestLifecycleCandidates();
      logger.info(
        { candidates: report.candidates, mutated: report.mutated },
        "Guest lifecycle report-only pass",
      );
      return report;
    });
    await boss.work(
      AMBLA_COMPLEX_QUEUE,
      { localConcurrency: config.workerConcurrency },
      async ([job]) => {
        const payload =
          job && typeof job.data === "object" && job.data
            ? (job.data as Record<string, unknown>)
            : {};
        const jobId = typeof payload.jobId === "string" ? payload.jobId : "";
        if (!jobId) {
          return;
        }
        const span = tracer.startSpan("ambla.job.process", {
          attributes: {
            "ambla.job.id": jobId,
            ...(typeof payload.operationId === "string"
              ? { "ambla.operation.id": payload.operationId }
              : {}),
            ...(typeof payload.requestId === "string"
              ? { "ambla.request.id": payload.requestId }
              : {}),
          },
        });
        try {
          const processed = await trips.processAmblaJob(jobId);
          const jobLogger = createJobLogger(logger, {
            jobId,
            capability: processed.kind,
            ...(processed.correlationId ? { operationId: processed.correlationId } : {}),
            ...(processed.tripId ? { tripId: processed.tripId } : {}),
          });
          const metric = recordOperationalMetric({
            correlation: {
              jobId,
              capability: processed.kind,
              operationId: processed.correlationId,
              tripId: processed.tripId,
            },
            kind: "worker_job",
            outcome:
              processed.status === "SUCCEEDED"
                ? "success"
                : processed.status === "FAILED"
                  ? "recoverable"
                  : "success",
          });
          jobLogger.info({ metric, status: processed.status }, "ambla.metric");
          if (processed.status === "FAILED") {
            telemetry.captureMessage("critical-job-failure-burst", "warning", {
              jobId,
              operationId: processed.correlationId,
              runbook: "docs/ops/SLO_Alerts_Runbook.md#critical-job-failure-burst",
              tripId: processed.tripId,
            });
          }
        } catch (error) {
          span.recordException(error instanceof Error ? error : new Error("job-failed"));
          telemetry.captureException(error);
          throw error;
        } finally {
          span.end();
        }
      },
    );
    logger.info(
      { port: health.port, status: "ready", workerConcurrency: config.workerConcurrency },
      "Worker runtime ready",
    );

    const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
      logger.info({ signal }, "Stopping worker");
      await boss.stop({ graceful: true, timeout: 5 });
      await health.close();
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
