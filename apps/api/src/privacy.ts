import { type PrivacyCommands } from "@ambla/application";
import { correctProfileRequestSchema, problemDetails } from "@ambla/contracts";
import type { FastifyInstance } from "fastify";

import type { AuthRuntime } from "./auth.js";
import { requireCurrentUser, sendApplicationError } from "./http.js";

export function registerPrivacyRoutes(
  api: FastifyInstance,
  options: { auth: AuthRuntime; privacy: PrivacyCommands },
): void {
  api.get("/v1/privacy/inventory", async () => ({
    categories: options.privacy.inventory(),
  }));

  api.get("/v1/me/export", async (request, reply) => {
    try {
      const user = await requireCurrentUser(options.auth, request);
      return await options.privacy.exportMyData(user);
    } catch (error) {
      return sendApplicationError(reply, error);
    }
  });

  api.patch("/v1/me", async (request, reply) => {
    try {
      const parsed = correctProfileRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "Display name cannot be empty.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const user = await requireCurrentUser(options.auth, request);
      const updated = await options.privacy.correctMyProfile(user, parsed.data.displayName);
      return {
        createdAt: updated.createdAt.toISOString(),
        displayName: updated.displayName,
        id: updated.id,
      };
    } catch (error) {
      return sendApplicationError(reply, error);
    }
  });

  api.post("/v1/me/deletion-requests", async (request, reply) => {
    try {
      const user = await requireCurrentUser(options.auth, request);
      const deletion = await options.privacy.requestDeletion(user);
      return {
        kind: deletion.kind,
        purgeDueAt: deletion.purgeDueAt?.toISOString(),
        requestedAt: deletion.requestedAt.toISOString(),
        status: deletion.status,
      };
    } catch (error) {
      return sendApplicationError(reply, error);
    }
  });
}
