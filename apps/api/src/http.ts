import { DomainError, OwnerInvariantError } from "@ambla/domain";
import {
  ConflictError,
  EntryIntentExpiredError,
  EntryIntentNotFoundError,
  ForbiddenError,
  GUEST_RECOVERY_COOKIE,
  GUEST_SESSION_COOKIE,
  InvitationCapacityError,
  NotFoundError,
  RateLimitedError,
  UnsafeEntryIntentDestinationError,
  UnauthenticatedError,
  type Actor,
  type ActorContext,
  type TripCommands,
  resolveActorContext,
} from "@ambla/application";
import { problemDetails } from "@ambla/contracts";
import type { FastifyReply, FastifyRequest } from "fastify";

import type { AuthRuntime } from "./auth.js";

export class PreconditionRequiredError extends Error {
  public constructor() {
    super("Send the current Trip revision in If-Match before changing existing state.");
    this.name = "PreconditionRequiredError";
  }
}

export async function requireCurrentUser(runtime: AuthRuntime, request: FastifyRequest) {
  const current = await runtime.currentUser(request);
  if (!current.ok) {
    throw new UnauthenticatedError();
  }
  return current.user;
}

export async function requireActor(
  runtime: AuthRuntime,
  trips: TripCommands,
  request: FastifyRequest,
): Promise<Actor> {
  const context = await resolveRequestActorContext(runtime, trips, request);
  if (context.kind !== "visitor") {
    return context.actor;
  }
  throw new UnauthenticatedError();
}

export async function resolveRequestActorContext(
  runtime: AuthRuntime,
  trips: TripCommands,
  request: FastifyRequest,
): Promise<ActorContext> {
  const current = await runtime.currentUser(request);
  const token = readCookie(request, GUEST_SESSION_COOKIE);
  let guestActor: Extract<Actor, { kind: "guest" }> | undefined;
  if (token) {
    const guest = await trips.resolveGuestSession(token);
    if (guest.ok && guest.actor.kind === "guest") {
      guestActor = guest.actor;
    }
  }
  return resolveActorContext({
    ...(guestActor ? { guestActor } : {}),
    ...(current.ok ? { user: current.user } : {}),
  });
}

export function readCookie(request: FastifyRequest, name: string): string | undefined {
  const header = request.headers.cookie;
  if (typeof header !== "string") {
    return undefined;
  }
  for (const part of header.split(";")) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName === name) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return undefined;
}

export function guestSessionCookie(token: string, secure: boolean): string {
  const parts = [
    `${GUEST_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${90 * 24 * 60 * 60}`,
  ];
  if (secure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function expiredGuestSessionCookie(secure: boolean): string {
  const parts = [`${GUEST_SESSION_COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function guestRecoveryCookie(token: string, secure: boolean): string {
  const parts = [
    `${GUEST_RECOVERY_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${90 * 24 * 60 * 60}`,
  ];
  if (secure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function expiredGuestRecoveryCookie(secure: boolean): string {
  const parts = [`${GUEST_RECOVERY_COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function expectedRevision(request: FastifyRequest): number | undefined {
  const header = request.headers["if-match"];
  if (typeof header !== "string" || header.trim().length === 0) {
    return undefined;
  }
  const match = /^(?:"(0|[1-9]\d*)"|(0|[1-9]\d*))$/.exec(header.trim());
  if (!match) {
    throw new DomainError("If-Match must contain one complete non-negative Trip revision.");
  }
  return Number(match[1] ?? match[2]);
}

export function requiredExpectedRevision(request: FastifyRequest): number {
  const revision = expectedRevision(request);
  if (revision === undefined) {
    throw new PreconditionRequiredError();
  }
  return revision;
}

export function idempotencyKey(request: FastifyRequest): string | undefined {
  const header = request.headers["idempotency-key"];
  return typeof header === "string" && header.trim().length > 0 ? header.trim() : undefined;
}

export function sendApplicationError(reply: FastifyReply, error: unknown): FastifyReply {
  if (error instanceof EntryIntentExpiredError) {
    return reply.status(410).send(
      problemDetails({
        detail: error.message,
        status: 410,
        title: "Entry Intent Expired",
        type: "https://ambla.app/problems/entry-intent-expired",
      }),
    );
  }
  if (error instanceof EntryIntentNotFoundError) {
    return reply.status(404).send(
      problemDetails({
        detail: error.message,
        status: 404,
        title: "Entry Intent Not Found",
        type: "https://ambla.app/problems/entry-intent-not-found",
      }),
    );
  }
  if (error instanceof UnsafeEntryIntentDestinationError) {
    return reply.status(400).send(
      problemDetails({
        detail: error.message,
        status: 400,
        title: "Unsafe Entry Intent Destination",
        type: "https://ambla.app/problems/unsafe-entry-intent-destination",
      }),
    );
  }
  if (error instanceof PreconditionRequiredError) {
    return reply.status(428).send(
      problemDetails({
        detail: error.message,
        status: 428,
        title: "Precondition Required",
        type: "https://ambla.app/problems/precondition-required",
      }),
    );
  }
  if (error instanceof UnauthenticatedError) {
    return reply.status(401).send(
      problemDetails({
        detail: error.message,
        status: 401,
        title: "Unauthorized",
        type: "https://ambla.app/problems/unauthenticated",
      }),
    );
  }
  if (error instanceof ForbiddenError) {
    return reply.status(403).send(
      problemDetails({
        detail: error.message,
        status: 403,
        title: "Forbidden",
        type: "https://ambla.app/problems/forbidden",
      }),
    );
  }
  if (error instanceof NotFoundError) {
    return reply.status(404).send(
      problemDetails({
        detail: error.message,
        status: 404,
        title: "Not Found",
        type: "https://ambla.app/problems/not-found",
      }),
    );
  }
  if (error instanceof InvitationCapacityError) {
    return reply.status(409).send(
      problemDetails({
        detail: error.message,
        status: 409,
        title: "Invitation capacity reached",
        type: "https://ambla.app/problems/invitation-capacity",
      }),
    );
  }
  if (error instanceof ConflictError || error instanceof OwnerInvariantError) {
    return reply.status(409).send(
      problemDetails({
        detail: error.message,
        status: 409,
        title: "Conflict",
        type: "https://ambla.app/problems/conflict",
      }),
    );
  }
  if (error instanceof RateLimitedError) {
    void reply.header("retry-after", String(error.retryAfterSeconds));
    return reply.status(429).send(
      problemDetails({
        detail: error.message,
        status: 429,
        title: "Too Many Requests",
        type: "https://ambla.app/problems/rate-limited",
      }),
    );
  }
  if (error instanceof DomainError) {
    return reply.status(400).send(
      problemDetails({
        detail: error.message,
        status: 400,
        title: "Bad Request",
        type: "https://ambla.app/problems/invalid-command",
      }),
    );
  }
  throw error;
}
