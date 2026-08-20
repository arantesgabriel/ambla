import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";

import Fastify, { type FastifyBaseLogger, type FastifyInstance } from "fastify";

const safeCorrelationId = /^[A-Za-z0-9._:-]{1,128}$/;

export interface ReadinessProbe {
  check(): Promise<void>;
}

export interface BuildApiOptions {
  readonly logger?: false | FastifyBaseLogger;
  readonly readiness: ReadinessProbe;
}

export function buildApi(options: BuildApiOptions): FastifyInstance {
  const commonOptions = {
    genReqId(request: IncomingMessage) {
      const suppliedId = request.headers["x-request-id"];
      return typeof suppliedId === "string" && safeCorrelationId.test(suppliedId)
        ? suppliedId
        : randomUUID();
    },
  };
  const logger = options.logger;
  const api = logger
    ? Fastify({ ...commonOptions, loggerInstance: logger })
    : Fastify({ ...commonOptions, logger: false });

  api.addHook("onRequest", async (request, reply) => {
    void reply.header("x-request-id", request.id);
  });

  api.get("/", async () => ({ service: "ambla-api", status: "ok" }));

  api.get("/health/live", async () => ({ service: "ambla-api", status: "ok" }));

  api.get("/health/ready", async (request, reply) => {
    try {
      await options.readiness.check();
      return { checks: { database: "ok" }, status: "ok" };
    } catch {
      request.log.warn({ event: "database_readiness_failed" }, "Database readiness check failed");
      return reply.status(503).send({ checks: { database: "failed" }, status: "unavailable" });
    }
  });

  return api;
}
