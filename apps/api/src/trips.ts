import type { TripCommands } from "@ambla/application";
import {
  createDayRequestSchema,
  createDestinationRequestSchema,
  createItemRequestSchema,
  moveItemRequestSchema,
  problemDetails,
  tripDraftSchema,
  updateItemRequestSchema,
} from "@ambla/contracts";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

import type { AuthRuntime } from "./auth.js";
import { expectedRevision, requireCurrentUser, sendApplicationError } from "./http.js";
import { summarizeTrip, toDayContract, toDestinationContract, toItemContract } from "@ambla/application";
import { civilDateUtc, deriveTripPhase, type TripItemDetailsPatch } from "@ambla/domain";

function revisionFields(request: FastifyRequest): { expectedRevision: number } | Record<string, never> {
  const revision = expectedRevision(request);
  return revision === undefined ? {} : { expectedRevision: revision };
}

export function registerTripRoutes(
  api: FastifyInstance,
  options: { auth: AuthRuntime; trips: TripCommands },
): void {
  const { auth, trips } = options;

  async function withUser<T>(
    request: FastifyRequest,
    reply: FastifyReply,
    run: (user: Awaited<ReturnType<typeof requireCurrentUser>>) => Promise<T>,
  ): Promise<T | FastifyReply> {
    try {
      const user = await requireCurrentUser(auth, request);
      return await run(user);
    } catch (error) {
      return sendApplicationError(reply, error);
    }
  }

  api.get("/v1/home", async (request, reply) =>
    withUser(request, reply, async (user) => trips.home({ user })),
  );

  api.get("/v1/trips", async (request, reply) =>
    withUser(request, reply, async (user) => ({ trips: await trips.listTrips({ user }) })),
  );

  api.post("/v1/trips", async (request, reply) =>
    withUser(request, reply, async (user) => {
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
      const trip = await trips.createPrivateTrip({
        draft: {
          defaultCurrency: parsed.data.defaultCurrency,
          name: parsed.data.name,
          ...(parsed.data.destination ? { destination: parsed.data.destination } : {}),
          ...(parsed.data.endDate ? { endDate: parsed.data.endDate } : {}),
          ...(parsed.data.startDate ? { startDate: parsed.data.startDate } : {}),
        },
        user,
      });
      void reply.status(201);
      return summarizeTrip(trip, {
        phase: deriveTripPhase(trip, civilDateUtc(new Date())),
        travelerCount: 1,
        ...(parsed.data.destination ? { destinationName: parsed.data.destination } : {}),
      });
    }),
  );

  api.get("/v1/trips/:tripId", async (request, reply) =>
    withUser(request, reply, async (user) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      const loaded = await trips.getTrip({ tripId, user });
      void reply.header("etag", `"${loaded.trip.revision}"`);
      return {
        days: loaded.days.map(toDayContract),
        destinations: loaded.destinations.map(toDestinationContract),
        items: loaded.items.filter((item) => item.deletedAt === undefined).map(toItemContract),
        phase: loaded.phase,
        revision: loaded.trip.revision,
        timeline: loaded.timeline,
        trip: summarizeTrip(loaded.trip, {
          phase: loaded.phase,
          travelerCount: loaded.participants.filter((participant) => participant.state === "ACTIVE").length,
          ...(loaded.destinations[0] ? { destinationName: loaded.destinations[0].name } : {}),
        }),
      };
    }),
  );

  api.get("/v1/trips/:tripId/timeline", async (request, reply) =>
    withUser(request, reply, async (user) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      return trips.getTimeline({ tripId, user });
    }),
  );

  api.post("/v1/trips/:tripId/archive", async (request, reply) =>
    withUser(request, reply, async (user) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      const trip = await trips.archive({
        tripId,
        user,
        ...revisionFields(request),
      });
      return { administrativeState: trip.administrativeState, id: trip.id };
    }),
  );

  api.post("/v1/trips/:tripId/cancel", async (request, reply) =>
    withUser(request, reply, async (user) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      const trip = await trips.cancel({
        tripId,
        user,
        ...revisionFields(request),
      });
      return { administrativeState: trip.administrativeState, id: trip.id };
    }),
  );

  api.post("/v1/trips/:tripId/leave", async (request, reply) =>
    withUser(request, reply, async (user) => {
      const tripId = String((request.params as { tripId: string }).tripId);
      await trips.leave({
        tripId,
        user,
        ...revisionFields(request),
      });
      return { status: "left" };
    }),
  );

  api.post("/v1/trips/:tripId/days", async (request, reply) =>
    withUser(request, reply, async (user) => {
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
        user,
        ...revisionFields(request),
        ...(parsed.data.date === undefined ? {} : { date: parsed.data.date }),
        ...(parsed.data.title === undefined ? {} : { title: parsed.data.title }),
      });
      void reply.status(201);
      return { day: toDayContract(created.day), revision: created.trip.revision };
    }),
  );

  api.post("/v1/trips/:tripId/destinations", async (request, reply) =>
    withUser(request, reply, async (user) => {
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
        user,
        ...revisionFields(request),
        ...(parsed.data.placeId === undefined ? {} : { placeId: parsed.data.placeId }),
      });
      void reply.status(201);
      return { destination: toDestinationContract(created.destination), revision: created.trip.revision };
    }),
  );

  api.post("/v1/trips/:tripId/items", async (request, reply) =>
    withUser(request, reply, async (user) => {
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
        user,
        ...revisionFields(request),
        ...(parsed.data.dayId === undefined ? {} : { dayId: parsed.data.dayId }),
        ...(parsed.data.durationMinutes === undefined ? {} : { durationMinutes: parsed.data.durationMinutes }),
        ...(parsed.data.endTime === undefined ? {} : { endTime: parsed.data.endTime }),
        ...(parsed.data.notes === undefined ? {} : { notes: parsed.data.notes }),
        ...(parsed.data.scheduledDate === undefined ? {} : { scheduledDate: parsed.data.scheduledDate }),
        ...(parsed.data.startTime === undefined ? {} : { startTime: parsed.data.startTime }),
      });
      void reply.status(201);
      return { item: toItemContract(created.item), revision: created.trip.revision };
    }),
  );

  api.patch("/v1/trips/:tripId/items/:itemId", async (request, reply) =>
    withUser(request, reply, async (user) => {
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
      const { dayId, destinationId, durationMinutes, endTime, notes, scheduledDate, startTime, title, type } =
        parsed.data;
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
        user,
        ...revisionFields(request),
      });
      return { item: toItemContract(updated.item), revision: updated.trip.revision };
    }),
  );

  api.post("/v1/trips/:tripId/items/:itemId/skip", async (request, reply) =>
    withUser(request, reply, async (user) => {
      const params = request.params as { itemId: string; tripId: string };
      const updated = await trips.skipItem({
        itemId: params.itemId,
        tripId: params.tripId,
        user,
        ...revisionFields(request),
      });
      return { item: toItemContract(updated.item), revision: updated.trip.revision };
    }),
  );

  api.post("/v1/trips/:tripId/items/:itemId/ideas", async (request, reply) =>
    withUser(request, reply, async (user) => {
      const params = request.params as { itemId: string; tripId: string };
      const updated = await trips.sendItemToIdeas({
        itemId: params.itemId,
        tripId: params.tripId,
        user,
        ...revisionFields(request),
      });
      return { item: toItemContract(updated.item), revision: updated.trip.revision };
    }),
  );

  api.post("/v1/trips/:tripId/items/:itemId/move", async (request, reply) =>
    withUser(request, reply, async (user) => {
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
        user,
        ...revisionFields(request),
        ...(parsed.data.dayId === undefined ? {} : { dayId: parsed.data.dayId }),
        ...(parsed.data.direction === undefined ? {} : { direction: parsed.data.direction }),
      });
      return { item: toItemContract(updated.item), revision: updated.trip.revision };
    }),
  );

  api.delete("/v1/trips/:tripId/items/:itemId", async (request, reply) =>
    withUser(request, reply, async (user) => {
      const params = request.params as { itemId: string; tripId: string };
      const updated = await trips.deleteItem({
        itemId: params.itemId,
        tripId: params.tripId,
        user,
        ...revisionFields(request),
      });
      return { revision: updated.trip.revision, status: "deleted" };
    }),
  );
}
