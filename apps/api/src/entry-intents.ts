import {
  GUEST_SESSION_COOKIE,
  EntryIntentExpiredError,
  UnsafeEntryIntentDestinationError,
  hashSecret,
  type ActorContext,
  type EntryIntentCommands,
  type TripCommands,
} from "@ambla/application";
import { preserveAdditionalTripIntentRequestSchema, problemDetails } from "@ambla/contracts";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

import type { AuthRuntime } from "./auth.js";
import { readCookie, resolveRequestActorContext, sendApplicationError } from "./http.js";

function notFound(reply: FastifyReply) {
  return reply.status(404).send(
    problemDetails({
      detail: "This route is not available.",
      status: 404,
      title: "Not Found",
      type: "https://ambla.app/problems/not-found",
    }),
  );
}

function publicIntent(intent: Awaited<ReturnType<EntryIntentCommands["restoreAdditionalTrip"]>>) {
  return {
    action: intent.action,
    destination: intent.destination,
    draft: intent.draft,
    expiresAt: intent.expiresAt.toISOString(),
    kind: intent.kind,
  };
}

async function guestCredential(
  auth: AuthRuntime,
  trips: TripCommands,
  request: FastifyRequest,
): Promise<{
  bindingHash: string;
  guestActor: Extract<ActorContext, { kind: "guest" }> ["actor"];
} | undefined> {
  const token = readCookie(request, GUEST_SESSION_COOKIE);
  if (!token) return undefined;
  const context = await resolveRequestActorContext(auth, trips, request);
  const guestActor =
    context.kind === "guest" ? context.actor : context.kind === "user" ? context.guestActor : undefined;
  if (!guestActor) return undefined;
  return { bindingHash: hashSecret(token), guestActor };
}

export function registerEntryIntentRoutes(
  api: FastifyInstance,
  options: {
    readonly auth: AuthRuntime;
    readonly enabled: boolean;
    readonly entryIntents: EntryIntentCommands;
    readonly trips: TripCommands;
  },
): void {
  api.put("/v1/entry-intents/additional-trip", async (request, reply) => {
    if (!options.enabled) return notFound(reply);
    const parsed = preserveAdditionalTripIntentRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.status(400).send(
        problemDetails({
          detail: parsed.error.issues[0]?.message ?? "The EntryIntent is invalid.",
          status: 400,
          title: "Bad Request",
          type: "https://ambla.app/problems/invalid-entry-intent",
        }),
      );
    }
    try {
      const credential = await guestCredential(options.auth, options.trips, request);
      if (!credential) {
        return reply.status(401).send(
          problemDetails({
            detail: "An active GuestSession is required to preserve this intent.",
            status: 401,
            title: "Unauthorized",
            type: "https://ambla.app/problems/unauthenticated",
          }),
        );
      }
      const capabilities = await options.trips.getExperienceCapabilities({
        actor: credential.guestActor,
        kind: "guest",
      });
      const gate = capabilities.find((capability) => capability.id === "CREATE_TRIP");
      if (
        gate?.state !== "REGISTRATION_REQUIRED" ||
        gate.reason !== "REGISTER_TO_CREATE_ANOTHER_TRIP"
      ) {
        return reply.status(409).send(
          problemDetails({
            detail: "The current GuestIdentity does not require an additional-Trip gate.",
            status: 409,
            title: "Additional Trip Gate Not Required",
            type: "https://ambla.app/problems/additional-trip-gate-not-required",
          }),
        );
      }
      const intent = await options.entryIntents.preserveAdditionalTrip({
        browserBindingHash: credential.bindingHash,
        destination: parsed.data.destination,
        draft: {
          defaultCurrency: parsed.data.draft.defaultCurrency,
          name: parsed.data.draft.name,
          ...(parsed.data.draft.destination
            ? { destination: parsed.data.draft.destination }
            : {}),
          ...(parsed.data.draft.endDate ? { endDate: parsed.data.draft.endDate } : {}),
          ...(parsed.data.draft.startDate ? { startDate: parsed.data.draft.startDate } : {}),
        },
        guestIdentityId: credential.guestActor.guestIdentityId,
      });
      request.log.info(
        { event: "registration_gate_shown", intentKind: intent.kind },
        "Additional-Trip EntryIntent preserved",
      );
      void reply.status(201);
      return publicIntent(intent);
    } catch (error) {
      if (error instanceof UnsafeEntryIntentDestinationError) {
        request.log.warn(
          { event: "registration_gate_invalid", intentKind: "plan-trip" },
          "Unsafe additional-Trip continuation rejected",
        );
      }
      return sendApplicationError(reply, error);
    }
  });

  api.get("/v1/entry-intents/additional-trip", async (request, reply) => {
    if (!options.enabled) return notFound(reply);
    try {
      const credential = await guestCredential(options.auth, options.trips, request);
      if (!credential) {
        return reply.status(401).send(
          problemDetails({
            detail: "An active GuestSession is required to restore this intent.",
            status: 401,
            title: "Unauthorized",
            type: "https://ambla.app/problems/unauthenticated",
          }),
        );
      }
      const intent = await options.entryIntents.restoreAdditionalTrip(credential.bindingHash);
      request.log.info(
        { event: "registration_gate_resumed", intentKind: intent.kind },
        "Additional-Trip EntryIntent restored",
      );
      return publicIntent(intent);
    } catch (error) {
      if (error instanceof EntryIntentExpiredError) {
        request.log.info(
          { event: "registration_gate_expired", intentKind: "plan-trip" },
          "Additional-Trip EntryIntent expired",
        );
      }
      return sendApplicationError(reply, error);
    }
  });

  api.delete("/v1/entry-intents/additional-trip", async (request, reply) => {
    if (!options.enabled) return notFound(reply);
    try {
      const credential = await guestCredential(options.auth, options.trips, request);
      if (!credential) {
        return reply.status(401).send(
          problemDetails({
            detail: "An active GuestSession is required to cancel this intent.",
            status: 401,
            title: "Unauthorized",
            type: "https://ambla.app/problems/unauthenticated",
          }),
        );
      }
      await options.entryIntents.cancelAdditionalTrip(credential.bindingHash);
      request.log.info(
        { event: "registration_gate_abandoned", intentKind: "plan-trip" },
        "Additional-Trip EntryIntent cancelled",
      );
      return reply.status(204).send();
    } catch (error) {
      return sendApplicationError(reply, error);
    }
  });
}
