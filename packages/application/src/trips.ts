import {
  archiveTrip,
  bumpTripRevision,
  cancelTrip,
  civilDateUtc,
  createOwnerParticipant,
  createOpaqueId,
  createTripDay,
  createTripDestination,
  createTripDraft,
  createTripItem,
  deleteTripItem,
  deriveTripPhase,
  leaveTrip,
  moveTripItem,
  openPrivateTrip,
  projectTimeline,
  removeParticipant,
  sendTripItemToIdeas,
  skipTripItem,
  updateTripItemDetails,
  type Trip,
  type TripDay,
  type TripDestination,
  type TripDraft,
  type TripItem,
  type TripItemDetailsPatch,
  type TripItemType,
  type TripParticipant,
  type User,
} from "@ambla/domain";

import { ConflictError, ForbiddenError, NotFoundError } from "./errors.js";
import type { Clock } from "./identity.js";
import type { TripWorkspace } from "./trip-workspace.js";

export interface TripAccess {
  readonly participant: TripParticipant;
  readonly trip: Trip;
}

export function createTripCommands(options: { clock?: Clock; workspace: TripWorkspace }) {
  const clock = options.clock ?? { now: () => new Date() };
  const { workspace } = options;

  async function requireTrip(tripId: string, user: User, expectedRevision?: number): Promise<TripAccess> {
    const trip = await workspace.findTrip(tripId);
    if (!trip) {
      throw new NotFoundError();
    }
    const participant = await workspace.findParticipantByUser(tripId, user.id);
    if (!participant || participant.state !== "ACTIVE") {
      throw new ForbiddenError();
    }
    if (expectedRevision !== undefined && expectedRevision !== trip.revision) {
      throw new ConflictError("The trip changed. Refresh and try again.");
    }
    return { participant, trip };
  }

  async function commit(trip: Trip): Promise<Trip> {
    const next = bumpTripRevision(trip, clock.now());
    await workspace.saveTrip(next);
    return next;
  }

  async function summarize(trip: Trip) {
    const [destinations, participants] = await Promise.all([
      workspace.listDestinations(trip.id),
      workspace.listParticipants(trip.id),
    ]);
    const firstDestination = [...destinations].sort((left, right) => left.order - right.order)[0];
    return summarizeTrip(trip, {
      phase: deriveTripPhase(trip, civilDateUtc(clock.now())),
      travelerCount: participants.filter((participant) => participant.state === "ACTIVE").length,
      ...(firstDestination ? { destinationName: firstDestination.name } : {}),
    });
  }

  async function listTripSummaries(user: User) {
    const trips = await workspace.listTripsForUser(user.id);
    return Promise.all(trips.map(async (entry) => summarize(entry)));
  }

  return {
    async archive(input: { expectedRevision?: number; tripId: string; user: User }) {
      const { trip } = await requireTrip(input.tripId, input.user, input.expectedRevision);
      const next = archiveTrip(trip, clock.now());
      await workspace.saveTrip(next);
      return next;
    },

    async cancel(input: { expectedRevision?: number; tripId: string; user: User }) {
      const { trip } = await requireTrip(input.tripId, input.user, input.expectedRevision);
      const next = cancelTrip(trip, clock.now());
      await workspace.saveTrip(next);
      return next;
    },

    async createDay(input: {
      date?: string;
      expectedRevision?: number;
      title?: string;
      tripId: string;
      user: User;
    }) {
      const { trip } = await requireTrip(input.tripId, input.user, input.expectedRevision);
      const days = await workspace.listDays(trip.id);
      const day = createTripDay({
        id: createOpaqueId(clock.now().getTime()),
        ordinal: days.length + 1,
        tripId: trip.id,
        ...(input.date === undefined ? {} : { date: input.date }),
        ...(input.title === undefined ? {} : { title: input.title }),
      });
      await workspace.saveDay(day);
      const next = await commit(trip);
      return { day, trip: next };
    },

    async createDestination(input: {
      expectedRevision?: number;
      name: string;
      placeId?: string;
      tripId: string;
      user: User;
    }) {
      const { trip } = await requireTrip(input.tripId, input.user, input.expectedRevision);
      const destinations = await workspace.listDestinations(trip.id);
      const destination = createTripDestination({
        id: createOpaqueId(clock.now().getTime()),
        name: input.name,
        order: destinations.length + 1,
        tripId: trip.id,
        ...(input.placeId === undefined ? {} : { placeId: input.placeId }),
      });
      await workspace.saveDestination(destination);
      const next = await commit(trip);
      return { destination, trip: next };
    },

    async createItem(input: {
      dayId?: string;
      durationMinutes?: number;
      endTime?: string;
      expectedRevision?: number;
      notes?: string;
      scheduledDate?: string;
      startTime?: string;
      title: string;
      tripId: string;
      type: TripItemType;
      user: User;
    }) {
      const { participant, trip } = await requireTrip(input.tripId, input.user, input.expectedRevision);
      const siblings = (await workspace.listItems(trip.id)).filter((item) => item.dayId === input.dayId);
      const item = createTripItem({
        createdAt: clock.now(),
        createdByParticipantId: participant.id,
        id: createOpaqueId(clock.now().getTime()),
        position: siblings.length,
        title: input.title,
        tripId: trip.id,
        type: input.type,
        ...(input.dayId === undefined ? {} : { dayId: input.dayId }),
        ...(input.durationMinutes === undefined ? {} : { durationMinutes: input.durationMinutes }),
        ...(input.endTime === undefined ? {} : { endTime: input.endTime }),
        ...(input.notes === undefined ? {} : { notes: input.notes }),
        ...(input.scheduledDate === undefined ? {} : { scheduledDate: input.scheduledDate }),
        ...(input.startTime === undefined ? {} : { startTime: input.startTime }),
      });
      await workspace.saveItem(item);
      const next = await commit(trip);
      return { item, trip: next };
    },

    async createPrivateTrip(input: { draft: TripDraft; user: User }) {
      const draft = createTripDraft(input.draft);
      const now = clock.now();
      const tripId = createOpaqueId(now.getTime());
      const ownerId = createOpaqueId(now.getTime() + 1);
      const owner = createOwnerParticipant({
        displayName: input.user.displayName,
        id: ownerId,
        joinedAt: now,
        tripId,
        userId: input.user.id,
      });
      const trip = openPrivateTrip({
        createdAt: now,
        defaultCurrency: draft.defaultCurrency,
        id: tripId,
        name: draft.name,
        ownerParticipantId: ownerId,
        ...(draft.endDate === undefined ? {} : { endDate: draft.endDate }),
        ...(draft.startDate === undefined ? {} : { startDate: draft.startDate }),
      });
      await workspace.savePrivateTrip({ owner, trip });
      if (draft.destination) {
        await workspace.saveDestination(
          createTripDestination({
            id: createOpaqueId(now.getTime() + 2),
            name: draft.destination,
            order: 1,
            tripId,
          }),
        );
      }
      return trip;
    },

    async deleteItem(input: { expectedRevision?: number; itemId: string; tripId: string; user: User }) {
      const { trip } = await requireTrip(input.tripId, input.user, input.expectedRevision);
      const item = await workspace.findItem(trip.id, input.itemId);
      if (!item || item.deletedAt) {
        throw new NotFoundError("The itinerary item was not found.");
      }
      await workspace.saveItem(deleteTripItem(item, clock.now()));
      const next = await commit(trip);
      return { trip: next };
    },

    async getTimeline(input: { tripId: string; user: User }) {
      await requireTrip(input.tripId, input.user);
      const [days, destinations, items] = await Promise.all([
        workspace.listDays(input.tripId),
        workspace.listDestinations(input.tripId),
        workspace.listItems(input.tripId),
      ]);
      return projectTimeline({ days, destinations, items });
    },

    async getTrip(input: { tripId: string; user: User }) {
      const access = await requireTrip(input.tripId, input.user);
      const [days, destinations, items, participants] = await Promise.all([
        workspace.listDays(input.tripId),
        workspace.listDestinations(input.tripId),
        workspace.listItems(input.tripId),
        workspace.listParticipants(input.tripId),
      ]);
      return {
        ...access,
        days,
        destinations,
        items,
        participants,
        phase: deriveTripPhase(access.trip, civilDateUtc(clock.now())),
        timeline: projectTimeline({ days, destinations, items }),
      };
    },

    async home(input: { user: User }) {
      const listed = await listTripSummaries(input.user);
      const ranked = listed
        .filter((entry) => entry.administrativeState === "OPEN")
        .sort((left, right) => {
          const order = { ACTIVE: 0, UPCOMING: 1, PLANNING: 2, PAST: 3 } as const;
          return order[left.phase] - order[right.phase];
        });
      const trip = ranked[0];
      if (!trip) {
        return { context: "empty" as const };
      }
      return {
        context: trip.phase.toLowerCase() as "planning" | "upcoming" | "active" | "past",
        trip,
      };
    },

    async leave(input: { expectedRevision?: number; tripId: string; user: User }) {
      const { participant, trip } = await requireTrip(input.tripId, input.user, input.expectedRevision);
      const participants = await workspace.listParticipants(trip.id);
      await workspace.saveParticipants(leaveTrip(participants, participant.id, clock.now()));
      return commit(trip);
    },

    async listTrips(input: { user: User }) {
      return listTripSummaries(input.user);
    },

    async moveItem(input: {
      dayId?: string | null;
      direction?: "down" | "up";
      expectedRevision?: number;
      itemId: string;
      tripId: string;
      user: User;
    }) {
      const { trip } = await requireTrip(input.tripId, input.user, input.expectedRevision);
      const items = await workspace.listItems(trip.id);
      const item = items.find((entry) => entry.id === input.itemId && entry.deletedAt === undefined);
      if (!item) {
        throw new NotFoundError("The itinerary item was not found.");
      }
      const targetDayId =
        input.dayId === undefined ? item.dayId : input.dayId === null ? undefined : input.dayId;
      const group = items
        .filter((entry) => entry.deletedAt === undefined && entry.dayId === targetDayId)
        .sort((left, right) => left.position - right.position);
      const without = group.filter((entry) => entry.id !== item.id);
      let insertAt = without.length;
      if (input.direction && targetDayId === item.dayId) {
        const currentIndex = group.findIndex((entry) => entry.id === item.id);
        insertAt =
          input.direction === "up"
            ? Math.max(0, currentIndex - 1)
            : Math.min(without.length, currentIndex + 1);
      }
      const moved = moveTripItem(item, {
        position: insertAt,
        updatedAt: clock.now(),
        ...(targetDayId === undefined ? {} : { dayId: targetDayId }),
      });
      const reordered = [...without.slice(0, insertAt), moved, ...without.slice(insertAt)].map(
        (entry, index) => ({ ...entry, position: index }),
      );
      await Promise.all(reordered.map(async (entry) => workspace.saveItem(entry)));
      const next = await commit(trip);
      return { item: moved, trip: next };
    },

    async removeParticipant(input: {
      expectedRevision?: number;
      participantId: string;
      tripId: string;
      user: User;
    }) {
      const { trip } = await requireTrip(input.tripId, input.user, input.expectedRevision);
      const participants = await workspace.listParticipants(trip.id);
      await workspace.saveParticipants(removeParticipant(participants, input.participantId, clock.now()));
      return commit(trip);
    },

    async sendItemToIdeas(input: { expectedRevision?: number; itemId: string; tripId: string; user: User }) {
      const { trip } = await requireTrip(input.tripId, input.user, input.expectedRevision);
      const item = await workspace.findItem(trip.id, input.itemId);
      if (!item || item.deletedAt) {
        throw new NotFoundError("The itinerary item was not found.");
      }
      const nextItem = sendTripItemToIdeas(item, clock.now());
      await workspace.saveItem(nextItem);
      const next = await commit(trip);
      return { item: nextItem, trip: next };
    },

    async skipItem(input: { expectedRevision?: number; itemId: string; tripId: string; user: User }) {
      const { trip } = await requireTrip(input.tripId, input.user, input.expectedRevision);
      const item = await workspace.findItem(trip.id, input.itemId);
      if (!item || item.deletedAt) {
        throw new NotFoundError("The itinerary item was not found.");
      }
      const nextItem = skipTripItem(item, clock.now());
      await workspace.saveItem(nextItem);
      const next = await commit(trip);
      return { item: nextItem, trip: next };
    },

    async updateItem(input: {
      expectedRevision?: number;
      itemId: string;
      patch: TripItemDetailsPatch;
      tripId: string;
      user: User;
    }) {
      const { trip } = await requireTrip(input.tripId, input.user, input.expectedRevision);
      const item = await workspace.findItem(trip.id, input.itemId);
      if (!item || item.deletedAt) {
        throw new NotFoundError("The itinerary item was not found.");
      }
      const nextItem = updateTripItemDetails(item, input.patch, clock.now());
      await workspace.saveItem(nextItem);
      const next = await commit(trip);
      return { item: nextItem, trip: next };
    },
  };
}

export type TripCommands = ReturnType<typeof createTripCommands>;

export function summarizeTrip(
  trip: Trip,
  extras: {
    destinationName?: string;
    phase: ReturnType<typeof deriveTripPhase>;
    travelerCount: number;
  },
) {
  return {
    administrativeState: trip.administrativeState,
    defaultCurrency: trip.defaultCurrency,
    id: trip.id,
    name: trip.name,
    phase: extras.phase,
    revision: trip.revision,
    travelerCount: extras.travelerCount,
    ...(extras.destinationName === undefined ? {} : { destinationName: extras.destinationName }),
    ...(trip.endDate === undefined ? {} : { endDate: trip.endDate }),
    ...(trip.startDate === undefined ? {} : { startDate: trip.startDate }),
  };
}

export function toItemContract(item: TripItem) {
  return {
    id: item.id,
    position: item.position,
    status: item.status,
    title: item.title,
    type: item.type,
    ...(item.dayId === undefined ? {} : { dayId: item.dayId }),
    ...(item.destinationId === undefined ? {} : { destinationId: item.destinationId }),
    ...(item.durationMinutes === undefined ? {} : { durationMinutes: item.durationMinutes }),
    ...(item.endTime === undefined ? {} : { endTime: item.endTime }),
    ...(item.notes === undefined ? {} : { notes: item.notes }),
    ...(item.scheduledDate === undefined ? {} : { scheduledDate: item.scheduledDate }),
    ...(item.startTime === undefined ? {} : { startTime: item.startTime }),
  };
}

export function toDayContract(day: TripDay) {
  return {
    id: day.id,
    ordinal: day.ordinal,
    ...(day.date === undefined ? {} : { date: day.date }),
    ...(day.primaryDestinationId === undefined ? {} : { primaryDestinationId: day.primaryDestinationId }),
    ...(day.title === undefined ? {} : { title: day.title }),
  };
}

export function toDestinationContract(destination: TripDestination) {
  return {
    id: destination.id,
    name: destination.name,
    order: destination.order,
    ...(destination.placeId === undefined ? {} : { placeId: destination.placeId }),
  };
}
