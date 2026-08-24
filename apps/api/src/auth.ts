import {
  MAGIC_LINK_TTL_MS,
  SESSION_IDLE_MS,
  isSessionWithinLifetime,
  type AuthProvider,
} from "@ambla/domain";
import {
  MAGIC_LINK_ACCEPTED_MESSAGE,
  MAGIC_LINK_EMAIL_LIMIT,
  MAGIC_LINK_EMAIL_WINDOW_MS,
  MAGIC_LINK_IP_LIMIT,
  MAGIC_LINK_IP_WINDOW_MS,
  createEstablishRegisteredUser,
  createFixedWindowRateLimiter,
  isLikelyEmail,
  normalizeEmail,
  type UserRepository,
} from "@ambla/application";
import { problemDetails } from "@ambla/contracts";
import type { PrismaClient } from "@ambla/database";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { makeSignature } from "better-auth/crypto";
import { fromNodeHeaders } from "better-auth/node";
import { magicLink } from "better-auth/plugins";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { createHmac } from "node:crypto";

import type { MagicLinkDelivery } from "./auth-email.js";

export interface DevelopmentMailboxMessage {
  readonly sentAt: string;
  readonly to: string;
  readonly url: string;
}

export class DevelopmentMailbox {
  private readonly messages: DevelopmentMailboxMessage[] = [];

  public deliver(message: Omit<DevelopmentMailboxMessage, "sentAt">): void {
    this.messages.unshift({ ...message, sentAt: new Date().toISOString() });
  }

  public latestFor(email: string): DevelopmentMailboxMessage | undefined {
    const normalized = normalizeEmail(email);
    return this.messages.find((message) => message.to === normalized);
  }
}

const PASSWORD_PATHS = new Set([
  "/v1/auth/sign-in/email",
  "/v1/auth/sign-up/email",
  "/v1/auth/reset-password",
  "/v1/auth/forget-password",
  "/v1/auth/change-password",
]);
const BLOCKED_DIRECT_ISSUANCE_PATHS = new Set(["/v1/auth/sign-in/magic-link"]);

export interface CreateAuthRuntimeOptions {
  readonly apiPublicUrl: string;
  readonly authSecret: string;
  readonly corsOrigins: readonly string[];
  readonly database: PrismaClient;
  readonly googleClientId?: string;
  readonly googleClientSecret?: string;
  readonly mailbox?: DevelopmentMailbox;
  readonly magicLinkDelivery?: MagicLinkDelivery;
  readonly nodeEnv: "development" | "test" | "production";
  readonly users: UserRepository;
  readonly webAppUrl?: string;
}

function betterAuthPrisma(client: PrismaClient) {
  return {
    account: client.authAccount,
    session: client.authSession,
    user: client.authUser,
    verification: client.authVerification,
  };
}
function createBetterAuth(
  options: CreateAuthRuntimeOptions,
  magicLinkDelivery: MagicLinkDelivery | undefined,
) {
  const googleEnabled = Boolean(options.googleClientId && options.googleClientSecret);
  return betterAuth({
    advanced: {
      cookiePrefix: "ambla",
      defaultCookieAttributes: {
        httpOnly: true,
        path: "/",
        sameSite: "lax",
        secure: options.nodeEnv === "production",
      },
      useSecureCookies: options.nodeEnv === "production",
    },
    basePath: "/v1/auth",
    baseURL: options.apiPublicUrl,
    database: prismaAdapter(betterAuthPrisma(options.database) as never, {
      provider: "postgresql",
      transaction: false,
    }),
    emailAndPassword: { enabled: false },
    plugins: [
      magicLink({
        expiresIn: MAGIC_LINK_TTL_MS / 1000,
        async sendMagicLink({ email, url }) {
          await magicLinkDelivery?.deliver({ to: normalizeEmail(email), url });
        },
        storeToken: "hashed",
      }),
    ],
    secret: options.authSecret,
    session: {
      cookieCache: { enabled: false },
      expiresIn: SESSION_IDLE_MS / 1000,
      updateAge: 60 * 60 * 12,
    },
    ...(googleEnabled
      ? {
          socialProviders: {
            google: {
              clientId: options.googleClientId ?? "",
              clientSecret: options.googleClientSecret ?? "",
            },
          },
        }
      : {}),
    trustedOrigins: [...options.corsOrigins],
  });
}

export interface AuthRuntime {
  readonly auth: ReturnType<typeof createBetterAuth>;
  readonly googleEnabled: boolean;
  readonly mailbox?: DevelopmentMailbox;
  readonly secureCookies: boolean;
  deriveGuestSessionToken(idempotencyKey: string): string;
  currentUser(request: FastifyRequest): Promise<
    | {
        ok: true;
        provider: AuthProvider;
        user: Awaited<ReturnType<ReturnType<typeof createEstablishRegisteredUser>>>;
      }
    | { ok: false }
  >;
  requestMagicLink(input: { callbackURL?: string; email: string; ip: string }): Promise<{
    retryAfterSeconds?: number;
    status: "accepted" | "rate-limited";
  }>;
}

export function createAuthRuntime(options: CreateAuthRuntimeOptions): AuthRuntime {
  const establishRegisteredUser = createEstablishRegisteredUser({ users: options.users });
  const emailLimiter = createFixedWindowRateLimiter({
    limit: MAGIC_LINK_EMAIL_LIMIT,
    windowMs: MAGIC_LINK_EMAIL_WINDOW_MS,
  });
  const ipLimiter = createFixedWindowRateLimiter({
    limit: MAGIC_LINK_IP_LIMIT,
    windowMs: MAGIC_LINK_IP_WINDOW_MS,
  });
  const mailbox = options.mailbox;
  const defaultCallback = `${options.webAppUrl ?? "http://localhost:3000"}/trips/new`;
  const auth = createBetterAuth(options, options.magicLinkDelivery ?? mailbox);
  const googleEnabled = Boolean(options.googleClientId && options.googleClientSecret);

  return {
    auth,
    deriveGuestSessionToken(idempotencyKey) {
      return createHmac("sha256", options.authSecret)
        .update(`ambla:first-guest-trip:${idempotencyKey}`)
        .digest("base64url");
    },
    googleEnabled,
    secureCookies: options.nodeEnv === "production",
    ...(mailbox ? { mailbox } : {}),
    async currentUser(request) {
      const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
      if (!session?.user || !session.session) {
        return { ok: false };
      }
      if (
        !isSessionWithinLifetime(
          {
            createdAt: new Date(session.session.createdAt),
            lastActiveAt: new Date(session.session.updatedAt),
          },
          new Date(),
        )
      ) {
        return { ok: false };
      }
      const provider: AuthProvider = (await options.database.authAccount.findFirst({
        select: { providerId: true },
        where: { providerId: "google", userId: session.user.id },
      }))
        ? "google"
        : "magic-link";
      const user = await establishRegisteredUser({
        authUserId: session.user.id,
        displayName: session.user.name,
        email: session.user.email,
        provider,
      });
      if (user.purgedAt) {
        return { ok: false };
      }
      return { ok: true, provider, user };
    },
    async requestMagicLink({ callbackURL, email, ip }) {
      const emailDecision = emailLimiter.take(normalizeEmail(email));
      const ipDecision = ipLimiter.take(ip);
      if (!emailDecision.allowed || !ipDecision.allowed) {
        return {
          retryAfterSeconds: Math.max(
            emailDecision.retryAfterSeconds,
            ipDecision.retryAfterSeconds,
          ),
          status: "rate-limited",
        };
      }
      if (isLikelyEmail(email)) {
        await auth.api
          .signInMagicLink({
            body: {
              callbackURL: callbackURL ?? defaultCallback,
              email: normalizeEmail(email),
            },
            headers: new Headers({
              origin: options.webAppUrl ?? "http://localhost:3000",
            }),
          })
          .catch(() => undefined);
      }
      return { status: "accepted" };
    },
  };
}

export async function completeGoogleSignInForTests(
  runtime: AuthRuntime,
  input: { displayName: string; email: string },
): Promise<string> {
  const context = await runtime.auth.$context;
  const created = await context.internalAdapter.createOAuthUser(
    {
      email: normalizeEmail(input.email),
      emailVerified: true,
      name: input.displayName,
    },
    {
      accountId: `google:${normalizeEmail(input.email)}`,
      issuer: "local:oauth:google",
      providerId: "google",
    },
  );
  const session = await context.internalAdapter.createSession(created.user.id);
  const signature = await makeSignature(session.token, context.secret);
  return `ambla.session_token=${session.token}.${encodeURIComponent(signature)}`;
}

export function registerAuthRoutes(api: FastifyInstance, runtime: AuthRuntime): void {
  api.get("/v1/auth/methods", async () => ({
    google: runtime.googleEnabled,
    magicLink: true,
    password: false,
  }));

  api.post("/v1/auth/magic-link", async (request, reply) => {
    const body = (request.body ?? {}) as { callbackURL?: unknown; email?: unknown };
    const email = typeof body.email === "string" ? body.email : "";
    const callbackURL = typeof body.callbackURL === "string" ? body.callbackURL : undefined;
    const result = await runtime.requestMagicLink({
      ...(callbackURL === undefined ? {} : { callbackURL }),
      email,
      ip: request.ip,
    });
    if (result.status === "rate-limited") {
      void reply.header("retry-after", String(result.retryAfterSeconds ?? 60));
      return reply.status(429).send(
        problemDetails({
          detail: "Too many sign-in attempts. Try again later.",
          status: 429,
          title: "Too Many Requests",
          type: "https://ambla.app/problems/rate-limited",
        }),
      );
    }
    return {
      detail: MAGIC_LINK_ACCEPTED_MESSAGE,
      status: "accepted",
    };
  });

  api.get("/v1/me", async (request, reply) => {
    const current = await runtime.currentUser(request);
    if (!current.ok) {
      return reply.status(401).send(
        problemDetails({
          detail: "Sign in to continue.",
          status: 401,
          title: "Unauthorized",
          type: "https://ambla.app/problems/unauthenticated",
        }),
      );
    }
    return {
      authProvider: current.provider,
      createdAt: current.user.createdAt.toISOString(),
      displayName: current.user.displayName,
      id: current.user.id,
    };
  });

  if (runtime.mailbox) {
    api.get("/v1/dev/mailbox", async (request, reply) => {
      const email =
        typeof request.query === "object" && request.query && "email" in request.query
          ? String(request.query.email)
          : "";
      const message = runtime.mailbox?.latestFor(email);
      if (!message) {
        return reply.status(404).send({ status: "empty" });
      }
      return { to: message.to, url: message.url };
    });
  }

  api.route({
    handler: async (request, reply) => {
      const path = request.url.split("?")[0] ?? "";
      if (PASSWORD_PATHS.has(path) || BLOCKED_DIRECT_ISSUANCE_PATHS.has(path)) {
        return reply.status(404).send(
          problemDetails({
            detail: "This authentication route is not available.",
            status: 404,
            title: "Not Found",
            type: "https://ambla.app/problems/not-found",
          }),
        );
      }
      await forwardBetterAuth(runtime, request, reply);
      if (path === "/v1/auth/sign-out") {
        request.log.info({
          event: "registered_logout",
          outcome: reply.statusCode < 400 ? "succeeded" : "failed",
        });
      }
      return reply;
    },
    method: ["GET", "POST"],
    url: "/v1/auth/*",
  });
}

async function forwardBetterAuth(
  runtime: AuthRuntime,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const url = new URL(request.url, `http://${request.headers.host ?? "localhost"}`);
  const headers = fromNodeHeaders(request.headers);
  const method = request.method.toUpperCase();
  const rawBody =
    method === "GET" || method === "HEAD" ? undefined : JSON.stringify(request.body ?? {});
  if (rawBody) {
    headers.set("content-type", "application/json");
  }
  const response = await runtime.auth.handler(
    new Request(url, {
      headers,
      method,
      ...(rawBody === undefined ? {} : { body: rawBody }),
    }),
  );
  reply.status(response.status);
  response.headers.forEach((value, key) => {
    void reply.header(key, value);
  });
  const payload = await response.text();
  if (payload.length > 0) {
    return reply.send(payload);
  }
  return reply.send();
}
