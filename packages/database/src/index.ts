import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

import { PrismaClient } from "./generated/prisma/client.js";

export { createPrismaProviderSpendStore } from "./provider-spend.js";
export { createPrismaPrivacyCommands } from "./privacy.js";
export { PrismaClient } from "./generated/prisma/client.js";
export {
  AMBLA_COMPLEX_QUEUE,
  GUEST_LIFECYCLE_REPORT_CRON,
  GUEST_LIFECYCLE_REPORT_QUEUE,
  PRIVACY_PURGE_CRON,
  PRIVACY_PURGE_QUEUE,
  registerGuestLifecycleReportWorker,
  registerPrivacyPurgeWorker,
  startAmblaJobBoss,
} from "./ambla-jobs.js";
export { createPrismaTripWorkspace } from "./trip-workspace.js";
export { createPrismaEntryIntentStore } from "./entry-intent.js";
export { createPrismaIdentityUpgradePort } from "./identity-upgrade.js";

export interface DatabaseCorrelation {
  readonly operationId?: string;
  readonly requestId?: string;
}

export interface DatabaseSpan {
  end(): void;
  recordException?(error: unknown): void;
  setStatus(status: { code: number; message?: string }): unknown;
}

export interface DatabaseTracer {
  startSpan(
    name: string,
    options?: { attributes?: Record<string, boolean | number | string> },
  ): DatabaseSpan;
}

export class DatabaseReadinessTimeoutError extends Error {
  public constructor(timeoutMs: number) {
    super(`PostgreSQL readiness probe exceeded its ${timeoutMs}ms budget.`);
    this.name = "DatabaseReadinessTimeoutError";
  }
}

export interface PostgresReadinessProbeOptions {
  readonly query: () => Promise<unknown>;
  readonly timeoutMs: number;
  readonly tracer?: DatabaseTracer;
}

export interface PostgresReadinessProbe {
  check(correlation?: DatabaseCorrelation): Promise<void>;
}

const noOpDatabaseTracer: DatabaseTracer = {
  startSpan() {
    return { end() {}, setStatus() {} };
  },
};

export function createPostgresReadinessProbe(
  options: PostgresReadinessProbeOptions,
): PostgresReadinessProbe {
  return {
    async check(correlation = {}): Promise<void> {
      const span = (options.tracer ?? noOpDatabaseTracer).startSpan("db.readiness", {
        attributes: {
          ...(correlation.operationId ? { "ambla.operation.id": correlation.operationId } : {}),
          ...(correlation.requestId ? { "ambla.request.id": correlation.requestId } : {}),
          "db.operation.name": "SELECT",
          "db.system": "postgresql",
        },
      });
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          options.query(),
          new Promise<never>((_resolve, reject) => {
            timeout = setTimeout(
              () => reject(new DatabaseReadinessTimeoutError(options.timeoutMs)),
              options.timeoutMs,
            );
          }),
        ]);
        span.setStatus({ code: 1 });
      } catch (error) {
        span.recordException?.(error);
        span.setStatus({ code: 2, message: error instanceof Error ? error.name : "UnknownError" });
        throw error;
      } finally {
        if (timeout) {
          clearTimeout(timeout);
        }
        span.end();
      }
    },
  };
}

export interface DatabaseOptions {
  readonly readinessTimeoutMs?: number;
  readonly tracer?: DatabaseTracer;
  readonly url: string;
}

export interface DatabaseRuntime {
  readonly client: PrismaClient;
  check(correlation?: DatabaseCorrelation): Promise<void>;
  disconnect(): Promise<void>;
}

export function createTripChangeListener(url: string) {
  const client = new Pool({
    connectionString: url,
    max: 1,
  });

  return {
    async listen(
      onChange: (signal: { revision: number; tripId: string }) => void,
    ): Promise<() => Promise<void>> {
      const connection = await client.connect();
      connection.on("notification", (message) => {
        if (message.channel !== "ambla_trip_changes" || !message.payload) {
          return;
        }
        try {
          const parsed = JSON.parse(message.payload) as { revision?: unknown; tripId?: unknown };
          if (typeof parsed.revision === "number" && typeof parsed.tripId === "string") {
            onChange({ revision: parsed.revision, tripId: parsed.tripId });
          }
        } catch {
          return;
        }
      });
      await connection.query("LISTEN ambla_trip_changes");
      return async () => {
        connection.release();
        await client.end();
      };
    },
  };
}

export function createDatabase(options: DatabaseOptions): DatabaseRuntime {
  const readinessTimeoutMs = options.readinessTimeoutMs ?? 1_000;
  const pool = new Pool({
    connectionString: options.url,
    connectionTimeoutMillis: readinessTimeoutMs,
    query_timeout: readinessTimeoutMs,
    statement_timeout: readinessTimeoutMs,
  });
  const client = new PrismaClient({
    adapter: new PrismaPg(pool, { disposeExternalPool: false }),
  });
  const readiness = createPostgresReadinessProbe({
    query: async () => pool.query("SELECT 1"),
    timeoutMs: readinessTimeoutMs,
    ...(options.tracer ? { tracer: options.tracer } : {}),
  });

  return {
    client,
    check: readiness.check,
    async disconnect(): Promise<void> {
      await client.$disconnect();
      await pool.end();
    },
  };
}
