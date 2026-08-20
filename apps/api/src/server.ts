import { ConfigValidationError, parseApiConfig } from "@ambla/config";
import { createDatabase } from "@ambla/database";

import { buildApi } from "./app.js";
import { createServiceLogger, initializeTelemetry } from "./observability.js";

async function start(): Promise<void> {
  const config = parseApiConfig(process.env);
  const logger = createServiceLogger({ level: config.logLevel, service: "ambla-api" });
  const telemetry = initializeTelemetry({
    dsn: config.sentryDsn,
    environment: config.sentryEnvironment ?? config.nodeEnv,
    service: "ambla-api",
  });
  const database = createDatabase({ url: config.databaseUrl });
  const api = buildApi({ logger, readiness: database });

  api.addHook("onClose", async () => {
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
