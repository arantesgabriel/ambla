import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

import { PrismaClient } from "./generated/prisma/client.js";

export { PrismaClient } from "./generated/prisma/client.js";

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
