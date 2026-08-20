import { DomainError, OwnerInvariantError } from "@ambla/domain";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthenticatedError,
} from "@ambla/application";
import { problemDetails } from "@ambla/contracts";
import type { FastifyReply, FastifyRequest } from "fastify";

import type { AuthRuntime } from "./auth.js";

export async function requireCurrentUser(runtime: AuthRuntime, request: FastifyRequest) {
  const current = await runtime.currentUser(request);
  if (!current.ok) {
    throw new UnauthenticatedError();
  }
  return current.user;
}

export function expectedRevision(request: FastifyRequest): number | undefined {
  const header = request.headers["if-match"];
  if (typeof header !== "string" || header.trim().length === 0) {
    return undefined;
  }
  const value = header.replaceAll('"', "");
  const revision = Number.parseInt(value, 10);
  return Number.isInteger(revision) ? revision : undefined;
}

export function sendApplicationError(reply: FastifyReply, error: unknown): FastifyReply {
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
