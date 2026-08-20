import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";

import {
  SpanStatusCode,
  getRuntimeTracer,
  type RuntimeSpan,
  type RuntimeTracer,
} from "@ambla/config/observability";
import cors from "@fastify/cors";
import Fastify, { type FastifyBaseLogger, type FastifyInstance } from "fastify";

import { registerAuthRoutes, type AuthRuntime } from "./auth.js";
import { registerRealtime } from "./realtime.js";
import { registerTripRoutes } from "./trips.js";
import type { TripCommands } from "@ambla/application";

const safeCorrelationId = /^[A-Za-z0-9._:-]{1,128}$/;

function requestPathname(url: string): string {
  const path = url.split("?")[0] ?? "/";
  return path.length > 0 ? path : "/";
}

export interface ReadinessProbe {
  check(correlation?: { operationId?: string; requestId?: string }): Promise<void>;
}

export interface BuildApiOptions {
  readonly auth?: AuthRuntime;
  readonly corsOrigins?: readonly string[];
  readonly enableRealtime?: boolean;
  readonly logger?: false | FastifyBaseLogger;
  readonly maxWebSocketsPerUser?: number;
  readonly readiness: ReadinessProbe;
  readonly readinessTimeoutMs?: number;
  readonly subscribeTripChanges?: (
    listener: (signal: { revision: number; tripId: string }) => void,
  ) => Promise<() => Promise<void>>;
  readonly tracer?: RuntimeTracer;
  readonly trips?: TripCommands;
}

export function buildApi(options: BuildApiOptions): FastifyInstance {
  const tracer = options.tracer ?? getRuntimeTracer("ambla-api");
  const spans = new WeakMap<object, { ended: boolean; operationId: string; span: RuntimeSpan }>();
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

  void api.register(cors, {
    credentials: true,
    methods: ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST"],
    origin: [...(options.corsOrigins ?? [])],
  });

  api.addHook("onRequest", async (request, reply) => {
    const suppliedOperationId = request.headers["x-operation-id"];
    const operationId =
      typeof suppliedOperationId === "string" && safeCorrelationId.test(suppliedOperationId)
        ? suppliedOperationId
        : request.id;
    const span = tracer.startSpan("http.server.request", {
      attributes: {
        "ambla.operation.id": operationId,
        "ambla.request.id": request.id,
        "http.request.method": request.method,
        "url.path": requestPathname(request.url),
      },
    });
    spans.set(request, { ended: false, operationId, span });
    void reply.header("x-request-id", request.id);
    void reply.header("x-operation-id", operationId);
  });

  api.addHook("onError", async (request, _reply, error) => {
    const state = spans.get(request);
    state?.span.recordException(error);
    state?.span.setStatus({ code: SpanStatusCode.ERROR, message: error.name });
  });

  api.addHook("onSend", async (request, reply, payload) => {
    const state = spans.get(request);
    if (!state || state.ended) {
      return payload;
    }
    state.span.setAttribute("http.response.status_code", reply.statusCode);
    state.span.setStatus({
      code: reply.statusCode >= 500 ? SpanStatusCode.ERROR : SpanStatusCode.OK,
    });
    state.span.end();
    state.ended = true;
    return payload;
  });

  api.get("/", async () => ({ service: "ambla-api", status: "ok" }));

  api.get("/health/live", async () => ({ service: "ambla-api", status: "ok" }));

  api.get("/health/ready", async (request, reply) => {
    try {
      const state = spans.get(request);
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          options.readiness.check({
            ...(state?.operationId ? { operationId: state.operationId } : {}),
            requestId: request.id,
          }),
          new Promise<never>((_resolve, reject) => {
            timeout = setTimeout(
              () => reject(new Error("Database readiness probe timed out")),
              options.readinessTimeoutMs ?? 1_000,
            );
          }),
        ]);
      } finally {
        if (timeout) {
          clearTimeout(timeout);
        }
      }
      return { checks: { database: "ok" }, status: "ok" };
    } catch {
      request.log.warn({ event: "database_readiness_failed" }, "Database readiness check failed");
      return reply.status(503).send({ checks: { database: "failed" }, status: "unavailable" });
    }
  });

  if (options.auth) {
    registerAuthRoutes(api, options.auth);
    if (options.trips) {
      registerTripRoutes(api, { auth: options.auth, trips: options.trips });
      if (options.enableRealtime && options.subscribeTripChanges) {
        const realtime = registerRealtime({
          api,
          auth: options.auth,
          enabled: true,
          maxSocketsPerUser: options.maxWebSocketsPerUser ?? 5,
          subscribe: options.subscribeTripChanges,
          trips: options.trips,
        });
        api.addHook("onClose", async () => {
          await realtime.close();
        });
      }
    }
  }

  return api;
}
