import {
  GUEST_SESSION_COOKIE,
  UnauthenticatedError,
  type Actor,
  type IdentityUpgradePort,
  type TripCommands,
} from "@ambla/application";
import {
  changeAccessRequestSchema,
  createBookingRequestSchema,
  createConstraintRequestSchema,
  createDayRequestSchema,
  createDestinationRequestSchema,
  createItemRequestSchema,
  createShareLinkRequestSchema,
  createTravelLegRequestSchema,
  createRoadJourneyRequestSchema,
  updateJourneyProfileRequestSchema,
  acceptSmartStopRequestSchema,
  enqueueAmblaJobRequestSchema,
  joinTripRequestSchema,
  moveItemRequestSchema,
  planWithAmblaRequestSchema,
  problemDetails,
  searchPlacesRequestSchema,
  setPriorityRequestSchema,
  tripDraftSchema,
  updateFlexibilityRequestSchema,
  updateItemRequestSchema,
  updateProfileRequestSchema,
  adjustProposalRequestSchema,
  askAmblaRequestSchema,
  acceptInboxRequestSchema,
  captureInboxRequestSchema,
  createIdeaRequestSchema,
  createFirstGuestTripRequestSchema,
  createProposalRequestSchema,
  delayRequestSchema,
  locationContextRequestSchema,
  pasteInboxLinkRequestSchema,
  updateInboxCandidateRequestSchema,
} from "@ambla/contracts";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

import type { AuthRuntime } from "./auth.js";
import {
  guestRecoveryCookie,
  guestSessionCookie,
  expiredGuestSessionCookie,
  idempotencyKey,
  readCookie,
  requireActor,
  requireCurrentUser,
  resolveRequestActorContext,
  requiredExpectedRevision,
  sendApplicationError,
} from "./http.js";
import {
  summarizeTrip,
  toDayContract,
  toDestinationContract,
  toItemContract,
  toShareLinkContract,
} from "@ambla/application";
import {
  civilDateUtc,
  deriveTripPhase,
  type ChangeSet,
  type TripItemDetailsPatch,
} from "@ambla/domain";

function revisionFields(request: FastifyRequest): { expectedRevision: number } {
  return { expectedRevision: requiredExpectedRevision(request) };
}

function mutationHeaders(request: FastifyRequest) {
  const key = idempotencyKey(request);
  return {
    ...revisionFields(request),
    ...(key === undefined ? {} : { idempotencyKey: key }),
  };
}

function compactJourneyProfile(profile: {
  detourTolerance?: "MINIMAL" | "MODERATE" | "FLEXIBLE" | undefined;
  interestingStopsPreference?: "NONE" | "OCCASIONAL" | "OPEN" | undefined;
  nightDrivingPreference?: "AVOID" | "ACCEPT" | "UNSPECIFIED" | undefined;
  stopPreference?: "FEW" | "BALANCED" | "FREQUENT" | undefined;
}) {
  return {
    ...(profile.detourTolerance === undefined ? {} : { detourTolerance: profile.detourTolerance }),
    ...(profile.interestingStopsPreference === undefined
      ? {}
      : { interestingStopsPreference: profile.interestingStopsPreference }),
    ...(profile.nightDrivingPreference === undefined
      ? {}
      : { nightDrivingPreference: profile.nightDrivingPreference }),
    ...(profile.stopPreference === undefined ? {} : { stopPreference: profile.stopPreference }),
  };
}

function toChangeSet(input: {
  impact: string;
  operations: ReadonlyArray<{
    itemId?: string | undefined;
    payload?: Record<string, unknown> | undefined;
    summary: string;
    type: ChangeSet["operations"][number]["type"];
  }>;
  summary: string;
}): ChangeSet {
  return {
    impact: input.impact,
    operations: input.operations.map((operation) => ({
      summary: operation.summary,
      type: operation.type,
      ...(operation.itemId === undefined ? {} : { itemId: operation.itemId }),
      ...(operation.payload === undefined ? {} : { payload: operation.payload }),
    })),
    summary: input.summary,
  };
}

export function registerTripRoutes(
  api: FastifyInstance,
  options: {
    auth: AuthRuntime;
    enableProgressiveIdentity: boolean;
    identityUpgrade?: IdentityUpgradePort["upgrade"];
    trips: TripCommands;
  },
): void {
  const { auth, trips } = options;

  async function withActor<T>(
    request: FastifyRequest,
    reply: FastifyReply,
    run: (actor: Actor) => Promise<T>,
  ): Promise<T | FastifyReply> {
    try {
      const actor = await requireActor(auth, trips, request);
      return await run(actor);
    } catch (error) {
      return sendApplicationError(reply, error);
    }
  }

  api.get("/v1/home", async (request, reply) =>
    withActor(request, reply, async (actor) => trips.home({ actor })),
  );

  api.get("/v1/trips", async (request, reply) =>
    withActor(request, reply, async (actor) => ({ trips: await trips.listTrips({ actor }) })),
  );

  api.post("/v1/guest/trips", async (request, reply) => {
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
    const key = idempotencyKey(request);
    if (!key || key.length < 16 || key.length > 128) {
      return reply.status(400).send(
        problemDetails({
          detail: "A valid Idempotency-Key is required.",
          status: 400,
          title: "Bad Request",
          type: "https://ambla.app/problems/idempotency-key-required",
        }),
      );
    }
    const parsed = createFirstGuestTripRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.status(400).send(
        problemDetails({
          detail: parsed.error.issues[0]?.message ?? "The guest Trip draft is invalid.",
          status: 400,
          title: "Bad Request",
          type: "https://ambla.app/problems/invalid-command",
        }),
      );
    }
    try {
      const context = await resolveRequestActorContext(auth, trips, request);
      if (context.kind !== "visitor") {
        return reply.status(409).send(
          problemDetails({
            detail: "The current identity cannot create another Guest-created Trip.",
            status: 409,
            title: "Guest Trip Limit Reached",
            type: "https://ambla.app/problems/guest-trip-limit",
          }),
        );
      }
      const created = await trips.createFirstGuestTrip({
        displayName: parsed.data.displayName,
        draft: {
          defaultCurrency: parsed.data.defaultCurrency,
          name: parsed.data.name,
          ...(parsed.data.destination ? { destination: parsed.data.destination } : {}),
          ...(parsed.data.endDate ? { endDate: parsed.data.endDate } : {}),
          ...(parsed.data.startDate ? { startDate: parsed.data.startDate } : {}),
        },
        idempotencyKey: key,
        sessionToken: auth.deriveGuestSessionToken(key),
      });
      request.log.info(
        { event: "guest_trip_graph_created", outcome: "created_or_replayed" },
        "Guest Trip graph persisted",
      );
      void reply.header(
        "set-cookie",
        guestSessionCookie(created.guestSessionToken, auth.secureCookies),
      );
      if (created.guestRecoveryToken) {
        void reply.header(
          "set-cookie",
          guestRecoveryCookie(created.guestRecoveryToken, auth.secureCookies),
        );
      }
      void reply.status(201);
      return summarizeTrip(created.trip, {
        phase: deriveTripPhase(created.trip, civilDateUtc(new Date())),
        travelerCount: 1,
        ...(parsed.data.destination ? { destinationName: parsed.data.destination } : {}),
      });
    } catch (error) {
      request.log.warn(
        { event: "guest_trip_graph_created", outcome: "rolled_back" },
        "Guest Trip graph persistence failed",
      );
      return sendApplicationError(reply, error);
    }
  });

  api.post("/v1/trips", async (request, reply) => {
    try {
      const parsed = tripDraftSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: parsed.error.issues[0]?.message ?? "The trip draft is invalid.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const draft = {
          defaultCurrency: parsed.data.defaultCurrency,
          name: parsed.data.name,
          ...(parsed.data.destination ? { destination: parsed.data.destination } : {}),
          ...(parsed.data.endDate ? { endDate: parsed.data.endDate } : {}),
          ...(parsed.data.startDate ? { startDate: parsed.data.startDate } : {}),
      };
      const context = await resolveRequestActorContext(auth, trips, request);
      if (context.kind === "visitor") {
        throw new UnauthenticatedError();
      }
      if (context.kind === "guest" && !options.enableProgressiveIdentity) {
        throw new UnauthenticatedError();
      }
      if (context.kind === "guest") {
        const capabilities = await trips.getExperienceCapabilities({
          actor: context.actor,
          kind: "guest",
        });
        const createTrip = capabilities.find((capability) => capability.id === "CREATE_TRIP");
        if (
          createTrip?.state === "REGISTRATION_REQUIRED" &&
          createTrip.reason === "REGISTER_TO_CREATE_ANOTHER_TRIP"
        ) {
          request.log.info(
            { event: "registration_gate_required", intentKind: "plan-trip" },
            "Additional Guest Trip denied by ExperiencePolicy",
          );
          return reply.status(409).send(
            problemDetails({
              detail: "Register to create another Trip. Your existing Trip remains unchanged.",
              status: 409,
              title: "Registration Required",
              type: "https://ambla.app/problems/registration-required-additional-trip",
            }),
          );
        }
      }
      const trip =
        context.kind === "user"
          ? await trips.createPrivateTrip({ draft, user: context.actor.user })
          : await trips.createGuestOwnedTrip({ actor: context.actor, draft });
      void reply.status(201);
      return summarizeTrip(trip, {
        phase: deriveTripPhase(trip, civilDateUtc(new Date())),
        travelerCount: 1,
        ...(parsed.data.destination ? { destinationName: parsed.data.destination } : {}),
      });
    } catch (error) {
      return sendApplicationError(reply, error);
    }
  });

  api.get("/v1/trips/:tripId", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      const loaded = await trips.getTrip({ actor, tripId });
      void reply.header("etag", `"${loaded.trip.revision}"`);
      return {
        bookings: loaded.bookings.map((booking) => ({
          components: booking.components.map((component) => ({
            id: component.id,
            type: component.type,
            ...(component.startLocalDate === undefined
              ? {}
              : { startLocalDate: component.startLocalDate }),
            ...(component.startLocalTime === undefined
              ? {}
              : { startLocalTime: component.startLocalTime }),
            ...(component.timezone === undefined ? {} : { timezone: component.timezone }),
            ...(component.tripItemId === undefined ? {} : { tripItemId: component.tripItemId }),
          })),
          id: booking.id,
          status: booking.status,
          type: booking.type,
          ...(booking.confirmationCode === undefined
            ? {}
            : { confirmationCode: booking.confirmationCode }),
          ...(booking.provider === undefined ? {} : { provider: booking.provider }),
          ...(booking.totalPrice === undefined ? {} : { totalPrice: booking.totalPrice }),
        })),
        currentParticipantId: loaded.participant.id,
        days: loaded.days.map(toDayContract),
        destinations: loaded.destinations.map(toDestinationContract),
        items: loaded.items.filter((item) => item.deletedAt === undefined).map(toItemContract),
        mismatches: loaded.mismatches,
        participants: loaded.participants.map((participant) => ({
          accessLevel: participant.accessLevel,
          displayName: participant.displayName,
          id: participant.id,
          isOwner: participant.isOwner,
          kind: participant.userId ? "user" : "guest",
          state: participant.state,
        })),
        permissions: loaded.permissions,
        phase: loaded.phase,
        priorities: loaded.priorities,
        revision: loaded.trip.revision,
        timeline: loaded.timeline,
        places: loaded.places.map((place) => ({
          id: place.id,
          name: place.name,
          ...(place.address === undefined ? {} : { address: place.address }),
          ...(place.category === undefined ? {} : { category: place.category }),
          ...(place.latitude === undefined ? {} : { latitude: place.latitude }),
          ...(place.longitude === undefined ? {} : { longitude: place.longitude }),
          ...(place.timezone === undefined ? {} : { timezone: place.timezone }),
        })),
        travelLegs: loaded.travelLegs.map((leg) => ({
          destinationItemId: leg.destinationItemId,
          id: leg.id,
          mode: leg.mode,
          originItemId: leg.originItemId,
          provenanceLabel:
            leg.estimate?.live === false
              ? "Saved estimate"
              : leg.estimate
                ? "Estimated"
                : "Unverified",
          state: leg.state,
          ...(leg.estimate
            ? {
                distanceLabel: `${(leg.estimate.distanceMeters / 1000).toFixed(1)} km`,
                durationLabel: `${Math.round(leg.estimate.durationSeconds / 60)} min`,
              }
            : {}),
          ...(leg.originalCost === undefined ? {} : { originalCost: leg.originalCost }),
          ...(leg.fxQuote
            ? {
                fxQuote: {
                  amount: leg.fxQuote.amount,
                  currency: leg.fxQuote.currency,
                  observedAt: leg.fxQuote.observedAt.toISOString(),
                  source: leg.fxQuote.source,
                },
              }
            : {}),
        })),
        trip: summarizeTrip(loaded.trip, {
          phase: loaded.phase,
          travelerCount: loaded.participants.filter((participant) => participant.state === "ACTIVE")
            .length,
          ...(loaded.destinations[0] ? { destinationName: loaded.destinations[0].name } : {}),
        }),
        overview: loaded.overview,
      };
    }),
  );

  api.get("/v1/trips/:tripId/timeline", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      return trips.getTimeline({ actor, tripId });
    }),
  );

  api.post("/v1/trips/:tripId/archive", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      const trip = await trips.archive({
        tripId,
        actor,
        ...revisionFields(request),
      });
      return { administrativeState: trip.administrativeState, id: trip.id };
    }),
  );

  api.post("/v1/trips/:tripId/cancel", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      const trip = await trips.cancel({
        tripId,
        actor,
        ...revisionFields(request),
      });
      return { administrativeState: trip.administrativeState, id: trip.id };
    }),
  );

  api.post("/v1/trips/:tripId/leave", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      await trips.leave({
        tripId,
        actor,
        ...revisionFields(request),
      });
      return { status: "left" };
    }),
  );

  api.post("/v1/trips/:tripId/days", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = createDayRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: parsed.error.issues[0]?.message ?? "The day is invalid.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const tripId = String((request.params as { tripId: string }).tripId);
      const created = await trips.createDay({
        tripId,
        actor,
        ...revisionFields(request),
        ...(parsed.data.date === undefined ? {} : { date: parsed.data.date }),
        ...(parsed.data.title === undefined ? {} : { title: parsed.data.title }),
      });
      void reply.status(201);
      return { day: toDayContract(created.day), revision: created.trip.revision };
    }),
  );

  api.post("/v1/trips/:tripId/destinations", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = createDestinationRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: parsed.error.issues[0]?.message ?? "The destination is invalid.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const tripId = String((request.params as { tripId: string }).tripId);
      const created = await trips.createDestination({
        name: parsed.data.name,
        tripId,
        actor,
        ...revisionFields(request),
        ...(parsed.data.placeId === undefined ? {} : { placeId: parsed.data.placeId }),
      });
      void reply.status(201);
      return {
        destination: toDestinationContract(created.destination),
        revision: created.trip.revision,
      };
    }),
  );

  api.post("/v1/trips/:tripId/items", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = createItemRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: parsed.error.issues[0]?.message ?? "The itinerary item is invalid.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const tripId = String((request.params as { tripId: string }).tripId);
      const created = await trips.createItem({
        title: parsed.data.title,
        tripId,
        type: parsed.data.type,
        actor,
        ...revisionFields(request),
        ...(parsed.data.dayId === undefined ? {} : { dayId: parsed.data.dayId }),
        ...(parsed.data.durationMinutes === undefined
          ? {}
          : { durationMinutes: parsed.data.durationMinutes }),
        ...(parsed.data.endTime === undefined ? {} : { endTime: parsed.data.endTime }),
        ...(parsed.data.notes === undefined ? {} : { notes: parsed.data.notes }),
        ...(parsed.data.scheduledDate === undefined
          ? {}
          : { scheduledDate: parsed.data.scheduledDate }),
        ...(parsed.data.startTime === undefined ? {} : { startTime: parsed.data.startTime }),
        ...(parsed.data.placeCandidate === undefined
          ? {}
          : {
              placeCandidate: {
                confidence: parsed.data.placeCandidate.confidence,
                externalId: parsed.data.placeCandidate.externalId,
                name: parsed.data.placeCandidate.name,
                provider: parsed.data.placeCandidate.provider,
                source: {
                  observedAt: new Date(),
                  provider: parsed.data.placeCandidate.provider,
                  sourceType: "OFFICIAL_PROVIDER" as const,
                },
                ...(parsed.data.placeCandidate.address === undefined
                  ? {}
                  : { address: parsed.data.placeCandidate.address }),
                ...(parsed.data.placeCandidate.category === undefined
                  ? {}
                  : { category: parsed.data.placeCandidate.category }),
                ...(parsed.data.placeCandidate.latitude === undefined
                  ? {}
                  : { latitude: parsed.data.placeCandidate.latitude }),
                ...(parsed.data.placeCandidate.longitude === undefined
                  ? {}
                  : { longitude: parsed.data.placeCandidate.longitude }),
              },
            }),
      });
      void reply.status(201);
      return { item: toItemContract(created.item), revision: created.trip.revision };
    }),
  );

  api.patch("/v1/trips/:tripId/items/:itemId", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = updateItemRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: parsed.error.issues[0]?.message ?? "The itinerary item is invalid.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const params = request.params as { itemId: string; tripId: string };
      const {
        dayId,
        destinationId,
        durationMinutes,
        endTime,
        notes,
        scheduledDate,
        startTime,
        title,
        type,
      } = parsed.data;
      const patch: TripItemDetailsPatch = {
        ...(dayId === undefined ? {} : { dayId }),
        ...(destinationId === undefined ? {} : { destinationId }),
        ...(durationMinutes === undefined ? {} : { durationMinutes }),
        ...(endTime === undefined ? {} : { endTime }),
        ...(notes === undefined ? {} : { notes }),
        ...(scheduledDate === undefined ? {} : { scheduledDate }),
        ...(startTime === undefined ? {} : { startTime }),
        ...(title === undefined ? {} : { title }),
        ...(type === undefined ? {} : { type }),
      };
      const updated = await trips.updateItem({
        itemId: params.itemId,
        patch,
        tripId: params.tripId,
        actor,
        ...revisionFields(request),
      });
      return { item: toItemContract(updated.item), revision: updated.trip.revision };
    }),
  );

  api.post("/v1/trips/:tripId/items/:itemId/skip", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const params = request.params as { itemId: string; tripId: string };
      const updated = await trips.skipItem({
        itemId: params.itemId,
        tripId: params.tripId,
        actor,
        ...revisionFields(request),
      });
      return { item: toItemContract(updated.item), revision: updated.trip.revision };
    }),
  );

  api.post("/v1/trips/:tripId/items/:itemId/ideas", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const params = request.params as { itemId: string; tripId: string };
      const updated = await trips.sendItemToIdeas({
        itemId: params.itemId,
        tripId: params.tripId,
        actor,
        ...revisionFields(request),
      });
      return { item: toItemContract(updated.item), revision: updated.trip.revision };
    }),
  );

  api.post("/v1/trips/:tripId/items/:itemId/move", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = moveItemRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: parsed.error.issues[0]?.message ?? "The move is invalid.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const params = request.params as { itemId: string; tripId: string };
      const updated = await trips.moveItem({
        itemId: params.itemId,
        tripId: params.tripId,
        actor,
        ...revisionFields(request),
        ...(parsed.data.dayId === undefined ? {} : { dayId: parsed.data.dayId }),
        ...(parsed.data.direction === undefined ? {} : { direction: parsed.data.direction }),
      });
      return { item: toItemContract(updated.item), revision: updated.trip.revision };
    }),
  );

  api.delete("/v1/trips/:tripId/items/:itemId", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const params = request.params as { itemId: string; tripId: string };
      const updated = await trips.deleteItem({
        itemId: params.itemId,
        tripId: params.tripId,
        actor,
        ...revisionFields(request),
      });
      return { revision: updated.trip.revision, status: "deleted" };
    }),
  );

  api.post("/v1/trips/:tripId/share-links", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = createShareLinkRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: parsed.error.issues[0]?.message ?? "The share link is invalid.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const tripId = String((request.params as { tripId: string }).tripId);
      const created = await trips.createShareLink({
        actor,
        tripId,
        ...revisionFields(request),
        ...(parsed.data.expiresAt ? { expiresAt: new Date(parsed.data.expiresAt) } : {}),
      });
      void reply.status(201);
      return {
        code: created.code,
        link: toShareLinkContract(created.link),
        token: created.token,
      };
    }),
  );

  api.get("/v1/trips/:tripId/share-links", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      return { links: (await trips.listShareLinks({ actor, tripId })).map(toShareLinkContract) };
    }),
  );

  api.post("/v1/trips/:tripId/share-links/:shareLinkId/revoke", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const params = request.params as { shareLinkId: string; tripId: string };
      const revoked = await trips.revokeShareLink({
        actor,
        shareLinkId: params.shareLinkId,
        tripId: params.tripId,
        ...revisionFields(request),
      });
      return toShareLinkContract(revoked);
    }),
  );

  api.post("/v1/join", async (request, reply) => {
    try {
      const parsed = joinTripRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success || (!parsed.data.code && !parsed.data.token)) {
        return reply.status(400).send(
          problemDetails({
            detail: "Provide a share code or link token.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      let actor: Actor | undefined;
      try {
        actor = await requireActor(auth, trips, request);
      } catch {
        actor = undefined;
      }
      const joined = await trips.joinTrip({
        ip: request.ip,
        ...(actor === undefined ? {} : { actor }),
        ...(parsed.data.code === undefined ? {} : { code: parsed.data.code }),
        ...(parsed.data.displayName === undefined ? {} : { displayName: parsed.data.displayName }),
        ...(parsed.data.token === undefined ? {} : { token: parsed.data.token }),
      });
      const guestSessionToken =
        "guestSessionToken" in joined ? joined.guestSessionToken : undefined;
      if (guestSessionToken) {
        void reply.header(
          "set-cookie",
          guestSessionCookie(guestSessionToken, auth.secureCookies),
        );
      }
      void reply.status(201);
      return {
        identity: actor?.kind === "user" ? "REGISTERED" : "GUEST",
        outcome: joined.outcome,
        participantId: joined.participant.id,
        sessionEstablished: Boolean(guestSessionToken),
        tripId: joined.trip.id,
      };
    } catch (error) {
      return sendApplicationError(reply, error);
    }
  });

  api.post("/v1/trips/:tripId/claim", async (request, reply) => {
    try {
      if (!options.identityUpgrade) {
        throw new Error("IdentityUpgrade is not configured.");
      }
      const user = await requireCurrentUser(auth, request);
      const token = readCookie(request, GUEST_SESSION_COOKIE);
      const guest = token ? await trips.resolveGuestSession(token) : { ok: false as const };
      if (!guest.ok || guest.actor.kind !== "guest") {
        return { status: "no-guest-session" };
      }
      const tripId = String((request.params as { tripId: string }).tripId);
      const bound = await trips.getTrip({ actor: guest.actor, tripId });
      const result = await options.identityUpgrade({
        guestIdentityId: guest.actor.guestIdentityId,
        guestSessionId: guest.session.id,
        idempotencyKey:
          idempotencyKey(request) ?? `legacy-claim:${guest.actor.guestIdentityId}:${user.id}`,
        userId: user.id,
      });
      void reply.header("set-cookie", expiredGuestSessionCookie(auth.secureCookies));
      return {
        affectedTripIds: result.participants.map((participant) => participant.tripId),
        participantId: bound.participant.id,
        status: "claimed",
        upgradeOutcome: result.outcome,
      };
    } catch (error) {
      return sendApplicationError(reply, error);
    }
  });

  api.get("/v1/trips/:tripId/travelers", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      const collaboration = await trips.getCollaboration({ actor, tripId });
      const duplicateCounts = new Map<string, number>();
      for (const participant of collaboration.participants) {
        duplicateCounts.set(
          participant.displayName,
          (duplicateCounts.get(participant.displayName) ?? 0) + 1,
        );
      }
      const occurrences = new Map<string, number>();
      return {
        constraints: collaboration.constraints,
        disagreements: collaboration.group.disagreements,
        participants: collaboration.participants.map((participant) => {
          const occurrence = (occurrences.get(participant.displayName) ?? 0) + 1;
          occurrences.set(participant.displayName, occurrence);
          return {
            accessLevel: participant.accessLevel,
            displayName: participant.displayName,
            displayLabel:
              (duplicateCounts.get(participant.displayName) ?? 0) > 1
                ? `${participant.displayName} (${String(occurrence)})`
                : participant.displayName,
            id: participant.id,
            isOwner: participant.isOwner,
            kind: participant.userId ? "user" : "guest",
            state: participant.state,
          };
        }),
        tripProfile: collaboration.tripProfile,
      };
    }),
  );

  api.post("/v1/trips/:tripId/participants/:participantId/access", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = changeAccessRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "Choose View, Participate or Edit.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const params = request.params as { participantId: string; tripId: string };
      await trips.changeAccess({
        accessLevel: parsed.data.accessLevel,
        actor,
        participantId: params.participantId,
        tripId: params.tripId,
        ...revisionFields(request),
      });
      return { status: "updated" };
    }),
  );

  api.post("/v1/trips/:tripId/items/:itemId/priority", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = setPriorityRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "Choose Must see, Interested or If there's time.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const params = request.params as { itemId: string; tripId: string };
      const priority = await trips.setPriority({
        actor,
        ...revisionFields(request),
        itemId: params.itemId,
        level: parsed.data.level,
        tripId: params.tripId,
      });
      return priority;
    }),
  );

  api.patch("/v1/trips/:tripId/items/:itemId/flexibility", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = updateFlexibilityRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "Each dimension must be Fixed, Flexible or Not set.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const params = request.params as { itemId: string; tripId: string };
      const { date, duration, endTime, participants, place, startTime } = parsed.data;
      const updated = await trips.updateItem({
        actor,
        itemId: params.itemId,
        patch: {
          flexibility: {
            ...(date === undefined ? {} : { date }),
            ...(duration === undefined ? {} : { duration }),
            ...(endTime === undefined ? {} : { endTime }),
            ...(participants === undefined ? {} : { participants }),
            ...(place === undefined ? {} : { place }),
            ...(startTime === undefined ? {} : { startTime }),
          },
        },
        tripId: params.tripId,
        ...revisionFields(request),
      });
      return { flexibility: updated.item.flexibility, revision: updated.trip.revision };
    }),
  );

  api.post("/v1/trips/:tripId/bookings", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = createBookingRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: parsed.error.issues[0]?.message ?? "The booking is invalid.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const tripId = String((request.params as { tripId: string }).tripId);
      const key = idempotencyKey(request);
      const created = await trips.createBooking({
        actor,
        components: parsed.data.components.map((component) => ({
          ...(component.destinationPlaceId === undefined
            ? {}
            : { destinationPlaceId: component.destinationPlaceId }),
          ...(component.endLocalDate === undefined ? {} : { endLocalDate: component.endLocalDate }),
          ...(component.endLocalTime === undefined ? {} : { endLocalTime: component.endLocalTime }),
          ...(component.originPlaceId === undefined
            ? {}
            : { originPlaceId: component.originPlaceId }),
          ...(component.placeId === undefined ? {} : { placeId: component.placeId }),
          ...(component.startLocalDate === undefined
            ? {}
            : { startLocalDate: component.startLocalDate }),
          ...(component.startLocalTime === undefined
            ? {}
            : { startLocalTime: component.startLocalTime }),
          ...(component.timezone === undefined ? {} : { timezone: component.timezone }),
          ...(component.tripItemId === undefined ? {} : { tripItemId: component.tripItemId }),
          ...(component.type === undefined ? {} : { type: component.type }),
        })),
        tripId,
        type: parsed.data.type,
        ...revisionFields(request),
        ...(key === undefined ? {} : { idempotencyKey: key }),
        ...(parsed.data.confirmationCode === undefined
          ? {}
          : { confirmationCode: parsed.data.confirmationCode }),
        ...(parsed.data.provider === undefined ? {} : { provider: parsed.data.provider }),
        ...(parsed.data.status === undefined ? {} : { status: parsed.data.status }),
      });
      void reply.status(201);
      return { bookingId: created.booking.id, revision: created.trip.revision };
    }),
  );

  api.get("/v1/trips/:tripId/bookings", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      return trips.listBookings({ actor, tripId });
    }),
  );

  api.get("/v1/trips/:tripId/history", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      const records = await trips.getHistory({ actor, tripId });
      return {
        records: records.map((record) => ({
          actorParticipantId: record.actorParticipantId,
          createdAt: record.createdAt.toISOString(),
          executionSource: record.executionSource,
          id: record.id,
          revision: record.revision,
          summary: record.summary,
        })),
      };
    }),
  );

  api.patch("/v1/trips/:tripId/profile", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = updateProfileRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "Those preferences are invalid.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const tripId = String((request.params as { tripId: string }).tripId);
      const profile = await trips.updateTripProfile({
        actor,
        profile: {
          interests: parsed.data.interests ?? [],
          transportPreferences: parsed.data.transportPreferences ?? [],
          ...(parsed.data.budgetSensitivity === undefined
            ? {}
            : { budgetSensitivity: parsed.data.budgetSensitivity }),
          ...(parsed.data.pace === undefined ? {} : { pace: parsed.data.pace }),
          ...(parsed.data.walkingPreference === undefined
            ? {}
            : { walkingPreference: parsed.data.walkingPreference }),
        },
        tripId,
        ...revisionFields(request),
      });
      return profile;
    }),
  );

  api.patch("/v1/trips/:tripId/me/profile", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = updateProfileRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "Those preferences are invalid.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const tripId = String((request.params as { tripId: string }).tripId);
      return trips.updateParticipantProfile({
        actor,
        profile: {
          interests: parsed.data.interests ?? [],
          transportPreferences: parsed.data.transportPreferences ?? [],
          ...(parsed.data.budgetSensitivity === undefined
            ? {}
            : { budgetSensitivity: parsed.data.budgetSensitivity }),
          ...(parsed.data.pace === undefined ? {} : { pace: parsed.data.pace }),
          ...(parsed.data.walkingPreference === undefined
            ? {}
            : { walkingPreference: parsed.data.walkingPreference }),
        },
        tripId,
        ...revisionFields(request),
      });
    }),
  );

  api.post("/v1/trips/:tripId/constraints", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = createConstraintRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: parsed.error.issues[0]?.message ?? "The constraint is invalid.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const tripId = String((request.params as { tripId: string }).tripId);
      const constraint = await trips.createConstraint({
        actor,
        scope: parsed.data.scope,
        tripId,
        type: parsed.data.type,
        value: parsed.data.value,
        ...revisionFields(request),
        ...(parsed.data.targetId === undefined ? {} : { targetId: parsed.data.targetId }),
      });
      void reply.status(201);
      return constraint;
    }),
  );

  api.post("/v1/trips/:tripId/places/search", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = searchPlacesRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "A search query is required.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const tripId = String((request.params as { tripId: string }).tripId);
      return trips.searchPlaces({ actor, query: parsed.data.query, tripId });
    }),
  );

  api.post("/v1/trips/:tripId/travel-legs", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = createTravelLegRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: parsed.error.issues[0]?.message ?? "The travel leg is invalid.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const tripId = String((request.params as { tripId: string }).tripId);
      const created = await trips.createTravelLeg({
        actor,
        destinationItemId: parsed.data.destinationItemId,
        originItemId: parsed.data.originItemId,
        tripId,
        ...revisionFields(request),
        ...(parsed.data.mode === undefined ? {} : { mode: parsed.data.mode }),
        ...(parsed.data.originalCost === undefined
          ? {}
          : { originalCost: parsed.data.originalCost }),
      });
      void reply.status(201);
      return { revision: created.trip.revision, travelLeg: created.travelLeg };
    }),
  );

  api.post("/v1/trips/:tripId/travel-legs/:legId/estimate", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      const travelLegId = String((request.params as { legId: string }).legId);
      const estimated = await trips.estimateTravelLeg({
        actor,
        travelLegId,
        tripId,
        ...revisionFields(request),
      });
      return { revision: estimated.trip.revision, travelLeg: estimated.travelLeg };
    }),
  );

  api.post("/v1/trips/:tripId/journey", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = createRoadJourneyRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "A road journey needs origin and destination stops.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const created = await trips.createRoadJourney({
        actor,
        destinationItemId: parsed.data.destinationItemId,
        originItemId: parsed.data.originItemId,
        tripId: String((request.params as { tripId: string }).tripId),
        ...(parsed.data.activate === undefined ? {} : { activate: parsed.data.activate }),
        ...(parsed.data.plannedDeparture === undefined
          ? {}
          : { plannedDeparture: parsed.data.plannedDeparture }),
        ...(parsed.data.profile === undefined
          ? {}
          : { profile: compactJourneyProfile(parsed.data.profile) }),
        ...(parsed.data.stops === undefined
          ? {}
          : {
              stops: parsed.data.stops.map((stop) => ({
                itemId: stop.itemId,
                ...(stop.purposes === undefined ? {} : { purposes: stop.purposes }),
              })),
            }),
        ...revisionFields(request),
      });
      void reply.status(201);
      return created;
    }),
  );

  api.get("/v1/trips/:tripId/journey", async (request, reply) =>
    withActor(request, reply, async (actor) =>
      trips.getJourney({
        actor,
        tripId: String((request.params as { tripId: string }).tripId),
        ...((request.query as { travelLegId?: string }).travelLegId
          ? { travelLegId: String((request.query as { travelLegId?: string }).travelLegId) }
          : {}),
      }),
    ),
  );

  api.post("/v1/trips/:tripId/journey/:legId/activate", async (request, reply) =>
    withActor(request, reply, async (actor) =>
      trips.activateRoadJourney({
        actor,
        travelLegId: String((request.params as { legId: string }).legId),
        tripId: String((request.params as { tripId: string }).tripId),
        ...revisionFields(request),
      }),
    ),
  );

  api.post("/v1/trips/:tripId/journey/:legId/replan", async (request, reply) =>
    withActor(request, reply, async (actor) =>
      trips.replanRoadJourney({
        actor,
        travelLegId: String((request.params as { legId: string }).legId),
        tripId: String((request.params as { tripId: string }).tripId),
        ...revisionFields(request),
      }),
    ),
  );

  api.patch("/v1/trips/:tripId/journey/:legId/profile", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = updateJourneyProfileRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "Journey preferences are invalid.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      return trips.updateRoadJourneyProfile({
        actor,
        profile: compactJourneyProfile(parsed.data),
        travelLegId: String((request.params as { legId: string }).legId),
        tripId: String((request.params as { tripId: string }).tripId),
        ...revisionFields(request),
      });
    }),
  );

  api.get("/v1/trips/:tripId/journey/:legId/stops", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const need = (request.query as { need?: string }).need;
      return trips.listSmartStops({
        actor,
        travelLegId: String((request.params as { legId: string }).legId),
        tripId: String((request.params as { tripId: string }).tripId),
        ...(need ? { needs: [need as "COFFEE"] } : {}),
      });
    }),
  );

  api.post("/v1/trips/:tripId/journey/:legId/stops/preview", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = acceptSmartStopRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "A stop candidate is required.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      return trips.previewSmartStop({
        actor,
        candidateId: parsed.data.candidateId,
        travelLegId: String((request.params as { legId: string }).legId),
        tripId: String((request.params as { tripId: string }).tripId),
      });
    }),
  );

  api.post("/v1/trips/:tripId/journey/:legId/stops/accept", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = acceptSmartStopRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "A stop candidate is required.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      return trips.acceptSmartStop({
        actor,
        candidateId: parsed.data.candidateId,
        travelLegId: String((request.params as { legId: string }).legId),
        tripId: String((request.params as { tripId: string }).tripId),
        ...revisionFields(request),
      });
    }),
  );

  api.post("/v1/ambla/plan", async (request, reply) => {
    try {
      const parsed = planWithAmblaRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "Describe the trip before Ambla can plan.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      return await trips.planWithAmbla({ intent: parsed.data.intent, ip: request.ip });
    } catch (error) {
      return sendApplicationError(reply, error);
    }
  });

  api.post("/v1/trips/:tripId/ambla/ask", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = askAmblaRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "Ask a question about this trip.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const asked = await trips.askAmbla({
        actor,
        question: parsed.data.question,
        tripId: String((request.params as { tripId: string }).tripId),
      });
      return {
        revision: asked.revision,
        status: asked.status,
        ...(asked.detail === undefined ? {} : { detail: asked.detail }),
        ...(asked.output === undefined ? {} : { output: asked.output }),
      };
    }),
  );

  api.post("/v1/trips/:tripId/ambla/review", async (request, reply) =>
    withActor(request, reply, async (actor) =>
      trips.reviewWithAmbla({
        actor,
        tripId: String((request.params as { tripId: string }).tripId),
      }),
    ),
  );

  api.post("/v1/trips/:tripId/ambla/suggest", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = askAmblaRequestSchema.safeParse(
        request.body ?? { question: "Improve this day." },
      );
      const suggested = await trips.suggestWithAmbla({
        actor,
        tripId: String((request.params as { tripId: string }).tripId),
        ...(parsed.success ? { question: parsed.data.question } : {}),
      });
      return {
        revision: suggested.revision,
        status: suggested.status,
        ...(suggested.detail === undefined ? {} : { detail: suggested.detail }),
        ...(suggested.output === undefined ? {} : { output: suggested.output }),
        ...("proposal" in suggested && suggested.proposal
          ? { diff: suggested.diff, proposal: suggested.proposal, validation: suggested.validation }
          : {}),
      };
    }),
  );

  api.get("/v1/trips/:tripId/proposals", async (request, reply) =>
    withActor(request, reply, async (actor) =>
      trips.listProposals({
        actor,
        tripId: String((request.params as { tripId: string }).tripId),
      }),
    ),
  );

  api.post("/v1/trips/:tripId/proposals", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = createProposalRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "A structured change set is required.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const created = await trips.createProposal({
        actor,
        changeSet: toChangeSet(parsed.data.changeSet),
        tripId: String((request.params as { tripId: string }).tripId),
      });
      void reply.status(201);
      return created;
    }),
  );

  api.get("/v1/trips/:tripId/proposals/:proposalId", async (request, reply) =>
    withActor(request, reply, async (actor) =>
      trips.getProposal({
        actor,
        proposalId: String((request.params as { proposalId: string }).proposalId),
        tripId: String((request.params as { tripId: string }).tripId),
      }),
    ),
  );

  api.post("/v1/trips/:tripId/proposals/:proposalId/dismiss", async (request, reply) =>
    withActor(request, reply, async (actor) =>
      trips.dismissProposal({
        actor,
        proposalId: String((request.params as { proposalId: string }).proposalId),
        tripId: String((request.params as { tripId: string }).tripId),
      }),
    ),
  );

  api.post("/v1/trips/:tripId/proposals/:proposalId/adjust", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = adjustProposalRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "A structured change set is required.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      return trips.adjustProposal({
        actor,
        changeSet: toChangeSet(parsed.data.changeSet),
        proposalId: String((request.params as { proposalId: string }).proposalId),
        tripId: String((request.params as { tripId: string }).tripId),
      });
    }),
  );

  api.post("/v1/trips/:tripId/proposals/:proposalId/apply", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const applied = await trips.applyProposal({
        actor,
        proposalId: String((request.params as { proposalId: string }).proposalId),
        tripId: String((request.params as { tripId: string }).tripId),
        ...mutationHeaders(request),
      });
      return { proposal: applied.proposal, revision: applied.trip.revision };
    }),
  );

  api.post("/v1/trips/:tripId/proposals/:proposalId/undo", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const undone = await trips.undoProposal({
        actor,
        proposalId: String((request.params as { proposalId: string }).proposalId),
        tripId: String((request.params as { tripId: string }).tripId),
        ...mutationHeaders(request),
      });
      return { proposal: undone.proposal, revision: undone.trip.revision };
    }),
  );

  api.post("/v1/trips/:tripId/ambla/jobs", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = enqueueAmblaJobRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "A job kind is required.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const operationHeader = request.headers["x-operation-id"];
      const fromHeader =
        typeof operationHeader === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(operationHeader)
          ? operationHeader
          : undefined;
      const job = await trips.enqueueAmblaJob({
        actor,
        kind: parsed.data.kind,
        tripId: String((request.params as { tripId: string }).tripId),
        correlationId: parsed.data.correlationId ?? fromHeader ?? request.id,
      });
      void reply.status(202);
      return job;
    }),
  );

  api.get("/v1/trips/:tripId/ambla/jobs/:jobId", async (request, reply) =>
    withActor(request, reply, async (actor) =>
      trips.getAmblaJob({
        actor,
        jobId: String((request.params as { jobId: string }).jobId),
        tripId: String((request.params as { tripId: string }).tripId),
      }),
    ),
  );

  api.get("/v1/trips/:tripId/overview", async (request, reply) =>
    withActor(request, reply, async (actor) =>
      trips.getOverview({
        actor,
        tripId: String((request.params as { tripId: string }).tripId),
      }),
    ),
  );

  api.get("/v1/trips/:tripId/today", async (request, reply) =>
    withActor(request, reply, async (actor) =>
      trips.getToday({
        actor,
        tripId: String((request.params as { tripId: string }).tripId),
      }),
    ),
  );

  api.post("/v1/trips/:tripId/today/context", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = locationContextRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "Location context is invalid.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      return trips.assessForegroundLocation({
        accuracyMeters: parsed.data.accuracyMeters,
        actor,
        latitude: parsed.data.latitude,
        longitude: parsed.data.longitude,
        tripId: String((request.params as { tripId: string }).tripId),
        ...(parsed.data.observedAt === undefined
          ? {}
          : { observedAt: new Date(parsed.data.observedAt) }),
      });
    }),
  );

  api.post("/v1/trips/:tripId/today/delay", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = delayRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "Delay minutes are required.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const created = await trips.proposeDelay({
        actor,
        delayMinutes: parsed.data.delayMinutes,
        tripId: String((request.params as { tripId: string }).tripId),
      });
      void reply.status(201);
      return created;
    }),
  );

  api.get("/v1/trips/:tripId/ideas", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const listed = await trips.listIdeas({
        actor,
        tripId: String((request.params as { tripId: string }).tripId),
      });
      return { ideas: listed.ideas.map(toItemContract), revision: listed.revision };
    }),
  );

  api.post("/v1/trips/:tripId/ideas", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = createIdeaRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "An idea needs a title.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const created = await trips.createIdea({
        actor,
        title: parsed.data.title,
        tripId: String((request.params as { tripId: string }).tripId),
        ...revisionFields(request),
        ...(parsed.data.notes === undefined ? {} : { notes: parsed.data.notes }),
        ...(parsed.data.type === undefined ? {} : { type: parsed.data.type }),
      });
      void reply.status(201);
      return { item: toItemContract(created.item), revision: created.trip.revision };
    }),
  );

  api.get("/v1/trips/:tripId/inbox", async (request, reply) =>
    withActor(request, reply, async (actor) => ({
      entries: (
        await trips.listInbox({
          actor,
          tripId: String((request.params as { tripId: string }).tripId),
        })
      ).map(toInboxContract),
    })),
  );

  api.post("/v1/trips/:tripId/inbox", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = captureInboxRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success || (!parsed.data.text && !parsed.data.url)) {
        return reply.status(400).send(
          problemDetails({
            detail: "Paste some text or a link.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const captured = await trips.captureInbox({
        actor,
        ...revisionFields(request),
        tripId: String((request.params as { tripId: string }).tripId),
        ...(parsed.data.text === undefined ? {} : { text: parsed.data.text }),
        ...(parsed.data.url === undefined ? {} : { url: parsed.data.url }),
      });
      void reply.status(201);
      return toInboxContract(captured);
    }),
  );

  api.post("/v1/trips/:tripId/inbox/paste-link", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = pasteInboxLinkRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "Paste an http or https link.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const captured = await trips.captureInbox({
        actor,
        ...revisionFields(request),
        tripId: String((request.params as { tripId: string }).tripId),
        url: parsed.data.url,
      });
      void reply.status(201);
      return toInboxContract(captured);
    }),
  );

  api.patch("/v1/trips/:tripId/inbox/:entryId", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = updateInboxCandidateRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "Review the candidate before saving.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const updated = await trips.updateInboxCandidate({
        actor,
        ...revisionFields(request),
        entryId: String((request.params as { entryId: string }).entryId),
        tripId: String((request.params as { tripId: string }).tripId),
        ...(parsed.data.bookingType === undefined ? {} : { bookingType: parsed.data.bookingType }),
        ...(parsed.data.itemType === undefined ? {} : { itemType: parsed.data.itemType }),
        ...(parsed.data.kind === undefined ? {} : { kind: parsed.data.kind }),
        ...(parsed.data.notes === undefined ? {} : { notes: parsed.data.notes }),
        ...(parsed.data.title === undefined ? {} : { title: parsed.data.title }),
      });
      return toInboxContract(updated);
    }),
  );

  api.post("/v1/trips/:tripId/inbox/:entryId/dismiss", async (request, reply) =>
    withActor(request, reply, async (actor) =>
      toInboxContract(
        await trips.dismissInbox({
          actor,
          ...revisionFields(request),
          entryId: String((request.params as { entryId: string }).entryId),
          tripId: String((request.params as { tripId: string }).tripId),
        }),
      ),
    ),
  );

  api.post("/v1/trips/:tripId/inbox/:entryId/accept", async (request, reply) =>
    withActor(request, reply, async (actor) => {
      const parsed = acceptInboxRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send(
          problemDetails({
            detail: "Choose whether this becomes an idea, itinerary item, or booking.",
            status: 400,
            title: "Bad Request",
            type: "https://ambla.app/problems/invalid-command",
          }),
        );
      }
      const accepted = await trips.acceptInbox({
        actor,
        entryId: String((request.params as { entryId: string }).entryId),
        target: parsed.data.target,
        tripId: String((request.params as { tripId: string }).tripId),
        ...mutationHeaders(request),
        ...(parsed.data.dayId === undefined ? {} : { dayId: parsed.data.dayId }),
      });
      return {
        entry: toInboxContract(accepted.entry),
        revision: accepted.revision,
        ...(accepted.item ? { item: toItemContract(accepted.item) } : {}),
        ...(accepted.booking ? { booking: { id: accepted.booking.id } } : {}),
      };
    }),
  );
}

function toInboxContract(entry: {
  candidate?: {
    extractionFailed?: boolean;
    kind: string;
    notes?: string;
    title: string;
  };
  contentType: string;
  createdAt: Date;
  id: string;
  rawContent: string;
  sourceUrl?: string;
  status: string;
}) {
  return {
    contentType: entry.contentType,
    createdAt: entry.createdAt.toISOString(),
    id: entry.id,
    rawContent: entry.rawContent,
    status: entry.status,
    ...(entry.candidate === undefined ? {} : { candidate: entry.candidate }),
    ...(entry.sourceUrl === undefined ? {} : { sourceUrl: entry.sourceUrl }),
  };
}
