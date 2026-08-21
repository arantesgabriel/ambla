import { createTripCommands, createFixedWindowRateLimiter } from "@ambla/application";
import { ConfigValidationError, parseApiConfig } from "@ambla/config";
import { getRuntimeTracer } from "@ambla/config/observability";
import {
  AMBLA_COMPLEX_QUEUE,
  createDatabase,
  createTripChangeListener,
  startAmblaJobBoss,
  type DatabaseTracer,
} from "@ambla/database";
import { createOpaqueId } from "@ambla/domain";
import {
  createEcbFxAdapter,
  createGooglePlacesAdapter,
  createGoogleRoutesAdapter,
  createInboxUrlFetcher,
  createOpenRouterAmblaAdapter,
} from "@ambla/integrations";

import { buildApi } from "./app.js";
import { createAuthRuntime, DevelopmentMailbox } from "./auth.js";
import { createApiPrivacyCommands } from "./privacy-runtime.js";
import { createServiceLogger, initializeTelemetry } from "./observability.js";
import { createPrismaTripWorkspace } from "./trip-repository.js";
import { createPrismaUserRepository } from "./user-repository.js";

async function start(): Promise<void> {
  const config = parseApiConfig(process.env);
  const logger = createServiceLogger({ level: config.logLevel, service: "ambla-api" });
  const telemetry = initializeTelemetry({
    dsn: config.sentryDsn,
    environment: config.sentryEnvironment ?? config.nodeEnv,
    service: "ambla-api",
  });
  const tracer = getRuntimeTracer("ambla-api");
  const database = createDatabase({
    readinessTimeoutMs: config.databaseReadinessTimeoutMs,
    tracer: tracer as DatabaseTracer,
    url: config.databaseUrl,
  });
  if (!config.authSecret) {
    throw new ConfigValidationError(["AUTH_SECRET"]);
  }
  const auth = createAuthRuntime({
    apiPublicUrl: config.apiPublicUrl,
    authSecret: config.authSecret,
    corsOrigins: config.corsOrigins,
    database: database.client,
    ...(config.googleClientId ? { googleClientId: config.googleClientId } : {}),
    ...(config.googleClientSecret ? { googleClientSecret: config.googleClientSecret } : {}),
    ...(config.authDevMailbox ? { mailbox: new DevelopmentMailbox() } : {}),
    nodeEnv: config.nodeEnv,
    users: createPrismaUserRepository(database.client),
    ...(config.webAppUrl ? { webAppUrl: config.webAppUrl } : {}),
  });
  const listener = createTripChangeListener(config.databaseUrl);
  const jobBoss = config.enableAmblaComplex
    ? await startAmblaJobBoss(config.databaseUrl)
    : undefined;
  const api = buildApi({
    auth,
    authenticatedRateLimiter: createFixedWindowRateLimiter({
      limit: config.authenticatedApiRateLimitPerMinute,
      windowMs: 60_000,
    }),
    corsOrigins: config.corsOrigins,
    enableRealtime: config.enableRealtime,
    logger,
    maxWebSocketsPerUser: config.maxWebSocketsPerUser,
    privacy: createApiPrivacyCommands(database.client),
    publicRateLimiter: createFixedWindowRateLimiter({
      limit: config.publicApiRateLimitPerMinute,
      windowMs: 60_000,
    }),
    readiness: database,
    readinessTimeoutMs: config.databaseReadinessTimeoutMs,
    subscribeTripChanges: async (onChange) => listener.listen(onChange),
    tracer,
    trips: createTripCommands({
      enableAmblaComplex: config.enableAmblaComplex,
      fx: createEcbFxAdapter(),
      inbox: createInboxUrlFetcher(),
      onAmblaUsage: (telemetry) => {
        void database.client.amblaUsageEvent
          .create({
            data: {
              capability: telemetry.capability,
              id: createOpaqueId(),
              latencyMs: telemetry.latencyMs,
              model: telemetry.model,
              provider: telemetry.provider,
              structuredOutputValid: telemetry.structuredOutputValid,
              errorCategory: telemetry.errorCategory ?? null,
              inputTokens: telemetry.inputTokens ?? null,
              outputTokens: telemetry.outputTokens ?? null,
            },
          })
          .catch(() => undefined);
      },
      places: createGooglePlacesAdapter({
        ...(config.googleMapsServerKey ? { apiKey: config.googleMapsServerKey } : {}),
      }),
      routes: createGoogleRoutesAdapter({
        ...(config.googleMapsServerKey ? { apiKey: config.googleMapsServerKey } : {}),
      }),
      workspace: createPrismaTripWorkspace(database.client),
      ...(config.openRouterApiKey
        ? { ambla: createOpenRouterAmblaAdapter({ apiKey: config.openRouterApiKey }) }
        : {}),
      ...(jobBoss
        ? {
            jobs: {
              publish: async (jobId: string) => {
                await jobBoss.send(AMBLA_COMPLEX_QUEUE, { jobId }, { singletonKey: jobId });
              },
            },
          }
        : {}),
    }),
  });

  api.addHook("onClose", async () => {
    await jobBoss?.stop({ graceful: true, timeout: 5 });
    await database.disconnect();
  });

  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    logger.info({ signal }, "Stopping API");
    await api.close();
  };
  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));

  try {
    await api.listen({ host: config.host, port: config.port });
  } catch (error) {
    logger.error(
      { errorName: error instanceof Error ? error.name : "UnknownError" },
      "API startup failed",
    );
    telemetry.captureException(error);
    await api.close();
    process.exitCode = 1;
  }
}

try {
  await start();
} catch (error) {
  const message =
    error instanceof ConfigValidationError
      ? error.message
      : "API startup failed before structured logging was available.";
  console.error(message);
  process.exitCode = 1;
}
