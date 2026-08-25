import {
  createFixedWindowRateLimiter,
  createEntryIntentCommands,
  createIdentityUpgrade,
  createProviderBudgetGate,
  createTripCommands,
} from "@ambla/application";
import { ConfigValidationError, parseApiConfig } from "@ambla/config";
import { getRuntimeTracer } from "@ambla/config/observability";
import {
  AMBLA_COMPLEX_QUEUE,
  createDatabase,
  createPrismaEntryIntentStore,
  createPrismaIdentityUpgradePort,
  createPrismaProviderSpendStore,
  createTripChangeListener,
  startAmblaJobBoss,
  type DatabaseTracer,
} from "@ambla/database";
import { FEATURE_GATES, createOpaqueId, recordOperationalMetric } from "@ambla/domain";
import {
  APPROVED_OPENROUTER_PROVIDERS,
  createEcbFxAdapter,
  createFuelPriceAdapter,
  createGooglePlacesAdapter,
  createGoogleRoutesAdapter,
  createGoogleWeatherAdapter,
  createInboxUrlFetcher,
  createOpenRouterAmblaAdapter,
  createProviderCircuit,
  fetchProviderJson,
} from "@ambla/integrations";

import { buildApi } from "./app.js";
import { createAuthRuntime, DevelopmentMailbox } from "./auth.js";
import { createResendMagicLinkMailer } from "./auth-email.js";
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
    ...(config.resendApiKey && config.magicLinkEmailFrom
      ? {
          magicLinkDelivery: createResendMagicLinkMailer({
            apiKey: config.resendApiKey,
            from: config.magicLinkEmailFrom,
          }),
        }
      : {}),
    nodeEnv: config.nodeEnv,
    users: createPrismaUserRepository(database.client),
    ...(config.webAppUrl ? { webAppUrl: config.webAppUrl } : {}),
  });
  const listener = createTripChangeListener(config.databaseUrl);
  const jobBoss = config.enableAmblaComplex
    ? await startAmblaJobBoss(config.databaseUrl)
    : undefined;
  const providerCircuit = createProviderCircuit();
  const fetchJson: typeof fetchProviderJson = (input) =>
    fetchProviderJson({ ...input, circuit: providerCircuit });
  const approvedProviders = config.openRouterApprovedProviders.filter((provider) =>
    (APPROVED_OPENROUTER_PROVIDERS as readonly string[]).includes(provider),
  );
  const budget = createProviderBudgetGate({
    environment: config.deploymentEnvironment,
    gates: {
      [FEATURE_GATES.amblaComplex]: config.enableAmblaComplex,
      [FEATURE_GATES.fuelPriceEnrichment]: config.enableFuelPriceEnrichment,
      [FEATURE_GATES.smartStopEnrichment]: config.enableSmartStopEnrichment,
      [FEATURE_GATES.weatherEnrichment]: config.enableWeatherEnrichment,
    },
    onAction: (event) => {
      logger.warn(
        {
          environment: event.environment,
          event: `provider_budget_${event.action}`,
          percent: event.percent,
          spentUsd: event.spentUsd,
        },
        "Provider budget threshold reached",
      );
      if (event.action !== "none") {
        telemetry.captureMessage("provider-spend-near-limit", "warning", {
          environment: event.environment,
          percent: String(event.percent),
          runbook: "docs/ops/SLO_Alerts_Runbook.md#provider-spend-near-limit",
        });
      }
    },
    store: createPrismaProviderSpendStore(database.client),
    thresholds: {
      alert: config.providerAlertPercent,
      block: config.providerBlockPercent,
      degrade: config.providerDegradePercent,
      review: config.providerReviewPercent,
    },
    ...(config.monthlyProviderBudgetUsd === undefined
      ? {}
      : { limitUsd: config.monthlyProviderBudgetUsd }),
  });
  const api = buildApi({
    auth,
    authenticatedRateLimiter: createFixedWindowRateLimiter({
      limit: config.authenticatedApiRateLimitPerMinute,
      windowMs: 60_000,
    }),
    corsOrigins: config.corsOrigins,
    enableRealtime: config.enableRealtime,
    enableProgressiveIdentity: config.enableProgressiveIdentity,
    entryIntents: createEntryIntentCommands({
      createId: createOpaqueId,
      store: createPrismaEntryIntentStore(database.client),
    }),
    identityUpgrade: createIdentityUpgrade({
      onCommitted: (signal) => {
        logger.info(
          { event: "identity_upgrade_committed", revision: signal.revision, tripId: signal.tripId },
          "Identity upgrade committed",
        );
      },
      port: createPrismaIdentityUpgradePort(database.client, {
        observer: {
          attempt: () =>
            logger.info({ event: "identity_upgrade_attempt" }, "Identity upgrade attempted"),
          replay: ({ affectedCount }) =>
            logger.info(
              { affectedCount, event: "identity_upgrade_replay" },
              "Identity upgrade replayed",
            ),
          rollback: ({ category }) =>
            logger.warn(
              { category, event: "identity_upgrade_rollback" },
              "Identity upgrade rolled back",
            ),
          success: ({ affectedCount }) =>
            logger.info(
              { affectedCount, event: "identity_upgrade_success" },
              "Identity upgrade succeeded",
            ),
        },
      }),
    }),
    logger,
    maxWebSocketsPerUser: config.maxWebSocketsPerUser,
    onActorContextResolved: (kind) => {
      logger.info({ event: "actor_context_resolved", kind }, "ActorContext resolved");
    },
    onGuestLogout: (outcome) => {
      logger.info({ event: "guest_device_logout", outcome }, "Guest device session ended");
    },
    onOperationalAlert: (alert) => {
      telemetry.captureMessage(alert.id, "error", {
        operationId: alert.operationId,
        requestId: alert.requestId,
        runbook: `docs/ops/SLO_Alerts_Runbook.md#${alert.id}`,
      });
    },
    onRateLimit: (event) => {
      logger.warn(
        {
          event: "rate_limit_denied",
          retryAfterSeconds: event.retryAfterSeconds,
          scope: event.scope,
        },
        "API rate limit denied a request",
      );
    },
    privacy: createApiPrivacyCommands(database.client),
    publicRateLimiter: createFixedWindowRateLimiter({
      limit: config.publicApiRateLimitPerMinute,
      windowMs: 60_000,
    }),
    readiness: database,
    readinessTimeoutMs: config.databaseReadinessTimeoutMs,
    subscribeTripChanges: async (onChange) => listener.listen(onChange),
    tracer,
    trustedProxyCidrs: config.trustedProxyCidrs,
    trips: createTripCommands({
      budget,
      enableProgressiveIdentity: config.enableProgressiveIdentity,
      enableFuelPriceEnrichment: config.enableFuelPriceEnrichment,
      enableSmartStopEnrichment: config.enableSmartStopEnrichment,
      enableWeatherEnrichment: config.enableWeatherEnrichment,
      guestAiAllowance: config.guestAiAllowance,
      fuel: createFuelPriceAdapter({
        enabled: config.enableFuelPriceEnrichment,
        fetchJson,
        ...(config.googleMapsServerKey ? { apiKey: config.googleMapsServerKey } : {}),
      }),
      fx: createEcbFxAdapter(),
      inbox: createInboxUrlFetcher(),
      onAmblaUsage: (telemetry) => {
        logger.info(
          {
            metric: recordOperationalMetric({
              correlation: {
                capability: telemetry.capability,
                provider: telemetry.provider,
              },
              kind: "ambla_ai",
              outcome: telemetry.errorCategory ? "degraded" : "success",
            }),
          },
          "ambla.metric",
        );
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
      onInvitationAcceptance: (event) => {
        logger.info(
          {
            actorKind: event.actorKind,
            event: "invitation_acceptance",
            outcome: event.outcome,
          },
          "Invitation acceptance evaluated",
        );
      },
      places: createGooglePlacesAdapter({
        fetchJson,
        ...(config.googleMapsServerKey ? { apiKey: config.googleMapsServerKey } : {}),
      }),
      routes: createGoogleRoutesAdapter({
        fetchJson,
        ...(config.googleMapsServerKey ? { apiKey: config.googleMapsServerKey } : {}),
      }),
      weather: createGoogleWeatherAdapter({
        fetchJson,
        ...(config.googleMapsServerKey ? { apiKey: config.googleMapsServerKey } : {}),
      }),
      workspace: createPrismaTripWorkspace(database.client),
      ...(config.openRouterApiKey && approvedProviders.length > 0
        ? {
            ambla: createOpenRouterAmblaAdapter({
              apiKey: config.openRouterApiKey,
              approvedProviders,
              fetchJson,
            }),
          }
        : {}),
      ...(jobBoss
        ? {
            jobs: {
              publish: async (jobId) => {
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
