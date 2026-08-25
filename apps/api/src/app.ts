import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";

import {
  AUTHENTICATED_API_LIMIT,
  AUTHENTICATED_API_WINDOW_MS,
  PUBLIC_API_LIMIT,
  PUBLIC_API_WINDOW_MS,
  createFixedWindowRateLimiter,
  type PrivacyCommands,
  type RateLimiter,
  type EntryIntentCommands,
  type IdentityUpgradePort,
  type TripCommands,
  GUEST_RECOVERY_COOKIE,
  GUEST_SESSION_COOKIE,
  hashSecret,
  UnauthenticatedError,
} from "@ambla/application";
import {
  SpanStatusCode,
  getRuntimeTracer,
  type RuntimeSpan,
  type RuntimeTracer,
} from "@ambla/config/observability";
import {
  completeOnboardingRequestSchema,
  entryIntentSchema,
  openApiDocument,
  problemDetails,
} from "@ambla/contracts";
import cors from "@fastify/cors";
import Fastify, { type FastifyBaseLogger, type FastifyInstance } from "fastify";

import { registerAuthRoutes, type AuthRuntime } from "./auth.js";
import { registerEntryIntentRoutes } from "./entry-intents.js";
import { registerPrivacyRoutes } from "./privacy.js";
import { registerRealtime } from "./realtime.js";
import {
  SECURITY_HEADERS,
  cookieHasAmblaSession,
  createCredentialValidationRateLimiter,
  isCsrfBlocked,
  isRateLimitExemptPath,
  requestOrigin,
  type CredentialValidationRateLimiter,
} from "./security.js";
import { registerTripRoutes } from "./trips.js";
import {
  expiredGuestRecoveryCookie,
  expiredGuestSessionCookie,
  guestRecoveryCookie,
  guestSessionCookie,
  idempotencyKey,
  readCookie,
  resolveRequestActorContext,
  sendApplicationError,
} from "./http.js";

const safeCorrelationId = /^[A-Za-z0-9._:-]{1,128}$/;
// This is a coarse DB-amplification ceiling, not the user's API budget. Keeping
// it above the per-user contract avoids turning shared NAT into a 60/min cap.
export const CREDENTIAL_VALIDATION_IP_LIMIT = AUTHENTICATED_API_LIMIT * 10;

function requestPathname(url: string): string {
  const path = url.split("?")[0] ?? "/";
  return path.length > 0 ? path : "/";
}

export interface ReadinessProbe {
  check(correlation?: { operationId?: string; requestId?: string }): Promise<void>;
}

export interface BuildApiOptions {
  readonly auth?: AuthRuntime;
  readonly authenticatedRateLimiter?: RateLimiter;
  readonly corsOrigins?: readonly string[];
  readonly credentialValidationRateLimiter?: CredentialValidationRateLimiter;
  readonly enableRealtime?: boolean;
  readonly enableProgressiveIdentity?: boolean;
  readonly entryIntents?: EntryIntentCommands;
  readonly identityUpgrade?: IdentityUpgradePort["upgrade"];
  readonly logger?: false | FastifyBaseLogger;
  readonly maxWebSocketsPerUser?: number;
  readonly onActorContextResolved?: (kind: "guest" | "user" | "visitor") => void;
  readonly onGuestLogout?: (outcome: "already-unauthenticated" | "revoked") => void;
  readonly onOperationalAlert?: (alert: {
    id: "core-5xx" | "db-unavailable";
    operationId: string;
    requestId: string;
  }) => void;
  readonly onRateLimit?: (event: {
    readonly retryAfterSeconds: number;
    readonly scope: "authenticated" | "credential-validation" | "public";
  }) => void;
  readonly privacy?: PrivacyCommands;
  readonly publicRateLimiter?: RateLimiter;
  readonly readiness: ReadinessProbe;
  readonly readinessTimeoutMs?: number;
  readonly subscribeTripChanges?: (
    listener: (signal: { revision: number; tripId: string }) => void,
  ) => Promise<() => Promise<void>>;
  readonly tracer?: RuntimeTracer;
  readonly trustedProxyCidrs?: readonly string[];
  readonly trips?: TripCommands;
}

export function buildApi(options: BuildApiOptions): FastifyInstance {
  const tracer = options.tracer ?? getRuntimeTracer("ambla-api");
  const spans = new WeakMap<object, { ended: boolean; operationId: string; span: RuntimeSpan }>();
  const corsOrigins = options.corsOrigins ?? [];
  const publicRateLimiter =
    options.publicRateLimiter ??
    createFixedWindowRateLimiter({
      limit: PUBLIC_API_LIMIT,
      windowMs: PUBLIC_API_WINDOW_MS,
    });
  const authenticatedRateLimiter =
    options.authenticatedRateLimiter ??
    createFixedWindowRateLimiter({
      limit: AUTHENTICATED_API_LIMIT,
      windowMs: AUTHENTICATED_API_WINDOW_MS,
    });
  const credentialValidationRateLimiter =
    options.credentialValidationRateLimiter ??
    createCredentialValidationRateLimiter({
      limit: CREDENTIAL_VALIDATION_IP_LIMIT,
      windowMs: AUTHENTICATED_API_WINDOW_MS,
    });
  const commonOptions = {
    genReqId(request: IncomingMessage) {
      const suppliedId = request.headers["x-request-id"];
      return typeof suppliedId === "string" && safeCorrelationId.test(suppliedId)
        ? suppliedId
        : randomUUID();
    },
    trustProxy:
      options.trustedProxyCidrs && options.trustedProxyCidrs.length > 0
        ? [...options.trustedProxyCidrs]
        : false,
  };
  const logger = options.logger;
  const api = logger
    ? Fastify({ ...commonOptions, loggerInstance: logger })
    : Fastify({ ...commonOptions, logger: false });

  void api.register(cors, {
    credentials: true,
    methods: ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST"],
    origin: [...corsOrigins],
  });

  api.addHook("onRequest", async (request, reply) => {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      void reply.header(name, value);
    }
    if (
      isCsrfBlocked({
        allowlist: corsOrigins,
        cookie: typeof request.headers.cookie === "string" ? request.headers.cookie : undefined,
        method: request.method,
        origin: requestOrigin({
          origin: request.headers.origin,
          referer: request.headers.referer,
        }),
      })
    ) {
      return reply.status(403).send(
        problemDetails({
          detail: "This request could not be verified.",
          status: 403,
          title: "Forbidden",
          type: "https://ambla.app/problems/csrf",
        }),
      );
    }
    const path = requestPathname(request.url);
    if (!isRateLimitExemptPath(path) && request.method !== "OPTIONS") {
      const cookie =
        typeof request.headers.cookie === "string" ? request.headers.cookie : undefined;
      let authenticatedIdentity: string | undefined;
      if (cookieHasAmblaSession(cookie) && options.auth) {
        const credentialDecision = credentialValidationRateLimiter.take(request.ip);
        if (!credentialDecision.allowed) {
          options.onRateLimit?.({
            retryAfterSeconds: credentialDecision.retryAfterSeconds,
            scope: "credential-validation",
          });
          void reply.header("retry-after", String(credentialDecision.retryAfterSeconds));
          return reply.status(429).send(
            problemDetails({
              detail: "Too many requests. Try again shortly.",
              status: 429,
              title: "Too Many Requests",
              type: "https://ambla.app/problems/rate-limited",
            }),
          );
        }
        const current = await options.auth
          .currentUser(request)
          .catch(() => ({ ok: false as const }));
        if (current.ok) {
          authenticatedIdentity = `user:${current.user.id}`;
        } else if (options.trips) {
          const guestToken = readCookie(request, GUEST_SESSION_COOKIE);
          if (guestToken) {
            const guest = await options.trips
              .resolveGuestSession(guestToken)
              .catch(() => ({ ok: false as const }));
            if (guest.ok) {
              authenticatedIdentity =
                guest.actor.kind === "guest"
                  ? `guest:${guest.actor.guestIdentityId}`
                  : `user:${guest.actor.user.id}`;
            }
          }
        }
      }
      const limiter = authenticatedIdentity ? authenticatedRateLimiter : publicRateLimiter;
      const key = authenticatedIdentity ?? request.ip;
      const decision = limiter.take(key);
      if (!decision.allowed) {
        options.onRateLimit?.({
          retryAfterSeconds: decision.retryAfterSeconds,
          scope: authenticatedIdentity ? "authenticated" : "public",
        });
        void reply.header("retry-after", String(decision.retryAfterSeconds));
        return reply.status(429).send(
          problemDetails({
            detail: "Too many requests. Try again shortly.",
            status: 429,
            title: "Too Many Requests",
            type: "https://ambla.app/problems/rate-limited",
          }),
        );
      }
    }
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
        "url.path": path,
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
    if (reply.statusCode >= 500) {
      options.onOperationalAlert?.({
        id: requestPathname(request.url) === "/health/ready" ? "db-unavailable" : "core-5xx",
        operationId: state.operationId,
        requestId: request.id,
      });
    }
    return payload;
  });

  api.get("/", async () => ({ service: "ambla-api", status: "ok" }));

  api.get("/health/live", async () => ({ service: "ambla-api", status: "ok" }));
  api.get("/openapi.json", async () => openApiDocument);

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
    if (options.privacy) {
      registerPrivacyRoutes(api, { auth: options.auth, privacy: options.privacy });
    }
    if (options.trips) {
      if (options.entryIntents) {
        registerEntryIntentRoutes(api, {
          auth: options.auth,
          enabled: options.enableProgressiveIdentity ?? false,
          entryIntents: options.entryIntents,
          trips: options.trips,
        });
      }
      api.get("/v1/experience", async (request) => {
        const context = await resolveRequestActorContext(options.auth!, options.trips!, request);
        options.onActorContextResolved?.(context.kind);
        const query = request.query as { intent?: unknown };
        const parsedIntent = entryIntentSchema.safeParse(query.intent);
        const intent = parsedIntent.success ? parsedIntent.data : "return-to-product";
        const capabilities = await options.trips!.getExperienceCapabilities({
          kind: context.kind,
          ...(context.kind === "visitor" ? {} : { actor: context.actor }),
        });
        request.log.info(
          {
            actorKind: context.kind,
            available: capabilities.filter((capability) => capability.state === "AVAILABLE").length,
            event: "experience_capabilities_resolved",
            registrationRequired: capabilities.filter(
              (capability) => capability.state === "REGISTRATION_REQUIRED",
            ).length,
          },
          "Experience capabilities resolved",
        );
        const common = {
          capabilities,
          destination: "/home",
          onboarding: { currentVersion: 1, required: false, requiredSteps: [] as string[] },
        };
        if (context.kind === "visitor") {
          return {
            ...common,
            actor: { kind: "visitor" as const },
            registration: "VISITOR" as const,
          };
        }
        if (context.kind === "guest") {
          const guestTrips = await options.trips!.listTrips({ actor: context.actor });
          const onboarding = await options.trips!.getOnboarding({ actor: context.actor, intent });
          return {
            ...common,
            actor: {
              guestIdentityId: context.actor.guestIdentityId,
              kind: "guest" as const,
            },
            destination: guestTrips[0] ? `/trips/${guestTrips[0].id}/itinerary` : "/home",
            onboarding,
            registration: "GUEST" as const,
          };
        }
        const onboarding = await options.trips!.getOnboarding({ actor: context.actor, intent });
        return {
          ...common,
          actor: {
            kind: "user" as const,
            user: {
              createdAt: context.actor.user.createdAt.toISOString(),
              displayName: context.actor.user.displayName,
              id: context.actor.user.id,
            },
          },
          registration: "REGISTERED" as const,
          onboarding,
        };
      });
      api.post("/v1/identity/guest/sign-out", async (request, reply) => {
        if (!options.enableProgressiveIdentity) {
          return reply.status(404).send(
            problemDetails({
              detail: "This route is not available.",
              status: 404,
              title: "Not Found",
              type: "https://ambla.app/problems/not-found",
            }),
          );
        }
        const token = readCookie(request, GUEST_SESSION_COOKIE);
        const result = token
          ? await options.trips!.signOutCurrentGuest(token)
          : { outcome: "already-unauthenticated" as const };
        void reply.header("set-cookie", expiredGuestSessionCookie(options.auth!.secureCookies));
        options.onGuestLogout?.(result.outcome);
        return reply.status(204).send();
      });
      api.post("/v1/identity/guest/recover", async (request, reply) => {
        if (!options.enableProgressiveIdentity) {
          return reply.status(404).send(
            problemDetails({
              detail: "This route is not available.",
              status: 404,
              title: "Not Found",
              type: "https://ambla.app/problems/not-found",
            }),
          );
        }
        try {
          const token = readCookie(request, GUEST_RECOVERY_COOKIE);
          if (!token) {
            throw new UnauthenticatedError("This recovery request could not be completed.");
          }
          const recovered = await options.trips!.recoverGuestIdentity({
            ip: request.ip,
            recoveryToken: token,
          });
          void reply.header(
            "set-cookie",
            guestSessionCookie(recovered.guestSessionToken, options.auth!.secureCookies),
          );
          void reply.header(
            "set-cookie",
            guestRecoveryCookie(recovered.guestRecoveryToken, options.auth!.secureCookies),
          );
          request.log.info({ event: "guest_identity_recovered" }, "Guest identity recovered");
          return reply.status(204).send();
        } catch (error) {
          void reply.header(
            "set-cookie",
            expiredGuestRecoveryCookie(options.auth!.secureCookies),
          );
          return sendApplicationError(reply, error);
        }
      });
      api.post("/v1/identity/upgrade", async (request, reply) => {
        if (!options.enableProgressiveIdentity || !options.identityUpgrade) {
          return reply.status(404).send(
            problemDetails({
              detail: "This route is not available.",
              status: 404,
              title: "Not Found",
              type: "https://ambla.app/problems/not-found",
            }),
          );
        }
        try {
          const token = readCookie(request, GUEST_SESSION_COOKIE);
          if (!token) {
            throw new UnauthenticatedError("Missing simultaneous Guest credential.");
          }
          const context = await resolveRequestActorContext(options.auth!, options.trips!, request);
          const proof = await options.trips!.resolveGuestUpgradeProof(token);
          if (
            context.kind !== "user" ||
            !proof ||
            (context.guestActor && context.guestActor.guestIdentityId !== proof.guestIdentityId)
          ) {
            throw new UnauthenticatedError(
              "Registration requires both User and Guest credentials.",
            );
          }
          const current = await options.auth!.currentUser(request);
          if (!current.ok) throw new UnauthenticatedError("Registered session is unavailable.");
          const result = await options.identityUpgrade({
            entryIntentBindingHash: hashSecret(token),
            guestIdentityId: proof.guestIdentityId,
            guestSessionId: proof.sessionId,
            idempotencyKey:
              idempotencyKey(request) ??
              `registration:${proof.guestIdentityId}:${context.actor.user.id}`,
            userId: context.actor.user.id,
          });
          void reply.header("set-cookie", expiredGuestSessionCookie(options.auth!.secureCookies));
          request.log.info(
            {
              event: "progressive_registration_completed",
              outcome: result.outcome,
              provider: current.provider,
              resumed: Boolean(result.continuation),
            },
            "Progressive registration completed",
          );
          return {
            affectedTripIds: result.participants.map((participant) => participant.tripId),
            ...(result.continuation
              ? {
                  continuation: {
                    action: result.continuation.action,
                    destination: result.continuation.destination,
                    tripId: result.continuation.tripId,
                  },
                }
              : {}),
            outcome: result.outcome,
            status: "registered",
          };
        } catch (error) {
          request.log.warn(
            { event: "progressive_registration_failed" },
            "Progressive registration failed",
          );
          return sendApplicationError(reply, error);
        }
      });
      api.post("/v1/onboarding/complete", async (request, reply) => {
        const parsed = completeOnboardingRequestSchema.safeParse(request.body ?? {});
        if (!parsed.success) {
          return reply.status(400).send(
            problemDetails({
              detail: parsed.error.issues[0]?.message ?? "The onboarding completion is invalid.",
              status: 400,
              title: "Bad Request",
              type: "https://ambla.app/problems/invalid-command",
            }),
          );
        }
        try {
          const context = await resolveRequestActorContext(options.auth!, options.trips!, request);
          if (context.kind === "visitor") {
            return reply.status(401).send(
              problemDetails({
                detail: "Sign in or continue as a guest first.",
                status: 401,
                title: "Unauthorized",
                type: "https://ambla.app/problems/unauthenticated",
              }),
            );
          }
          const progress = await options.trips!.completeOnboarding({
            actor: context.actor,
            intent: parsed.data.intent,
            version: parsed.data.version,
          });
          request.log.info(
            {
              event: "onboarding_completed",
              intent: parsed.data.intent,
              version: progress.completedVersion,
            },
            "Contextual onboarding completed",
          );
          return progress;
        } catch (error) {
          return sendApplicationError(reply, error);
        }
      });
      registerTripRoutes(api, {
        auth: options.auth,
        enableProgressiveIdentity: options.enableProgressiveIdentity ?? false,
        ...(options.identityUpgrade ? { identityUpgrade: options.identityUpgrade } : {}),
        trips: options.trips,
      });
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
