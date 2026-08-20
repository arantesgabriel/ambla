import type {
  Trip,
  TripDay,
  TripDestination,
  TripItem,
  TripItemStatus,
  TripItemType,
  TripParticipant,
} from "@ambla/domain";
import type { PrismaClient } from "@ambla/database";

import type { TripWorkspace } from "@ambla/application";

function civilFromDate(value: Date | null): string | undefined {
  if (!value) {
    return undefined;
  }
  return value.toISOString().slice(0, 10);
}

function dateFromCivil(value: string | undefined): Date | undefined {
  if (!value) {
    return undefined;
  }
  return new Date(`${value}T00:00:00.000Z`);
}

function toTrip(record: {
  administrativeState: Trip["administrativeState"];
  archivedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  defaultCurrency: string;
  endDate: Date | null;
  id: string;
  name: string;
  ownerParticipantId: string;
  revision: number;
  startDate: Date | null;
  updatedAt: Date;
}): Trip {
  const endDate = civilFromDate(record.endDate);
  const startDate = civilFromDate(record.startDate);
  return {
    administrativeState: record.administrativeState,
    createdAt: record.createdAt,
    defaultCurrency: record.defaultCurrency,
    id: record.id,
    name: record.name,
    ownerParticipantId: record.ownerParticipantId,
    revision: record.revision,
    updatedAt: record.updatedAt,
    ...(record.archivedAt ? { archivedAt: record.archivedAt } : {}),
    ...(record.cancelledAt ? { cancelledAt: record.cancelledAt } : {}),
    ...(endDate === undefined ? {} : { endDate }),
    ...(startDate === undefined ? {} : { startDate }),
  };
}

function toParticipant(record: {
  accessLevel: TripParticipant["accessLevel"];
  displayName: string;
  id: string;
  isOwner: boolean;
  joinedAt: Date;
  leftAt: Date | null;
  removedAt: Date | null;
  state: TripParticipant["state"];
  tripId: string;
  userId: string;
}): TripParticipant {
  return {
    accessLevel: record.accessLevel,
    displayName: record.displayName,
    id: record.id,
    isOwner: record.isOwner,
    joinedAt: record.joinedAt,
    state: record.state,
    tripId: record.tripId,
    userId: record.userId,
    ...(record.leftAt ? { leftAt: record.leftAt } : {}),
    ...(record.removedAt ? { removedAt: record.removedAt } : {}),
  };
}

function toDay(record: {
  date: Date | null;
  id: string;
  notes: string | null;
  ordinal: number;
  primaryDestinationId: string | null;
  title: string | null;
  tripId: string;
}): TripDay {
  const date = civilFromDate(record.date);
  return {
    id: record.id,
    ordinal: record.ordinal,
    tripId: record.tripId,
    ...(date === undefined ? {} : { date }),
    ...(record.notes ? { notes: record.notes } : {}),
    ...(record.primaryDestinationId ? { primaryDestinationId: record.primaryDestinationId } : {}),
    ...(record.title ? { title: record.title } : {}),
  };
}

function toDestination(record: {
  arrivalDate: Date | null;
  departureDate: Date | null;
  id: string;
  name: string;
  notes: string | null;
  order: number;
  placeId: string | null;
  tripId: string;
}): TripDestination {
  const arrivalDate = civilFromDate(record.arrivalDate);
  const departureDate = civilFromDate(record.departureDate);
  return {
    id: record.id,
    name: record.name,
    order: record.order,
    tripId: record.tripId,
    ...(arrivalDate === undefined ? {} : { arrivalDate }),
    ...(departureDate === undefined ? {} : { departureDate }),
    ...(record.notes ? { notes: record.notes } : {}),
    ...(record.placeId ? { placeId: record.placeId } : {}),
  };
}

function toItem(record: {
  createdAt: Date;
  createdByParticipantId: string;
  dayId: string | null;
  deletedAt: Date | null;
  destinationId: string | null;
  durationMinutes: number | null;
  endTime: string | null;
  id: string;
  notes: string | null;
  placeId: string | null;
  position: number;
  scheduledDate: Date | null;
  startTime: string | null;
  status: TripItemStatus;
  title: string;
  tripId: string;
  type: TripItemType;
  updatedAt: Date;
}): TripItem {
  const scheduledDate = civilFromDate(record.scheduledDate);
  return {
    createdAt: record.createdAt,
    createdByParticipantId: record.createdByParticipantId,
    id: record.id,
    position: record.position,
    status: record.status,
    title: record.title,
    tripId: record.tripId,
    type: record.type,
    updatedAt: record.updatedAt,
    ...(record.dayId ? { dayId: record.dayId } : {}),
    ...(record.deletedAt ? { deletedAt: record.deletedAt } : {}),
    ...(record.destinationId ? { destinationId: record.destinationId } : {}),
    ...(record.durationMinutes === null ? {} : { durationMinutes: record.durationMinutes }),
    ...(record.endTime ? { endTime: record.endTime.trim() } : {}),
    ...(record.notes ? { notes: record.notes } : {}),
    ...(record.placeId ? { placeId: record.placeId } : {}),
    ...(scheduledDate === undefined ? {} : { scheduledDate }),
    ...(record.startTime ? { startTime: record.startTime.trim() } : {}),
  };
}

export function createPrismaTripWorkspace(client: PrismaClient): TripWorkspace {
  return {
    async findItem(tripId, itemId) {
      const record = await client.tripItem.findFirst({ where: { id: itemId, tripId } });
      return record ? toItem(record) : undefined;
    },
    async findParticipantByUser(tripId, userId) {
      const record = await client.tripParticipant.findUnique({
        where: { tripId_userId: { tripId, userId } },
      });
      return record ? toParticipant(record) : undefined;
    },
    async findTrip(tripId) {
      const record = await client.trip.findUnique({ where: { id: tripId } });
      return record ? toTrip(record) : undefined;
    },
    async listDays(tripId) {
      const records = await client.tripDay.findMany({ orderBy: { ordinal: "asc" }, where: { tripId } });
      return records.map(toDay);
    },
    async listDestinations(tripId) {
      const records = await client.tripDestination.findMany({ orderBy: { order: "asc" }, where: { tripId } });
      return records.map(toDestination);
    },
    async listItems(tripId) {
      const records = await client.tripItem.findMany({
        orderBy: [{ position: "asc" }],
        where: { tripId },
      });
      return records.map(toItem);
    },
    async listParticipants(tripId) {
      const records = await client.tripParticipant.findMany({ where: { tripId } });
      return records.map(toParticipant);
    },
    async listTripsForUser(userId) {
      const records = await client.trip.findMany({
        orderBy: { updatedAt: "desc" },
        where: { participants: { some: { state: "ACTIVE", userId } } },
      });
      return records.map(toTrip);
    },
    async saveDay(day) {
      const date = dateFromCivil(day.date);
      await client.tripDay.upsert({
        create: {
          id: day.id,
          ordinal: day.ordinal,
          tripId: day.tripId,
          ...(date === undefined ? {} : { date }),
          ...(day.notes === undefined ? {} : { notes: day.notes }),
          ...(day.primaryDestinationId === undefined ? {} : { primaryDestinationId: day.primaryDestinationId }),
          ...(day.title === undefined ? {} : { title: day.title }),
        },
        update: {
          date: date ?? null,
          ordinal: day.ordinal,
          notes: day.notes ?? null,
          primaryDestinationId: day.primaryDestinationId ?? null,
          title: day.title ?? null,
        },
        where: { id: day.id },
      });
    },
    async saveDestination(destination) {
      const arrivalDate = dateFromCivil(destination.arrivalDate);
      const departureDate = dateFromCivil(destination.departureDate);
      await client.tripDestination.upsert({
        create: {
          id: destination.id,
          name: destination.name,
          order: destination.order,
          tripId: destination.tripId,
          ...(arrivalDate === undefined ? {} : { arrivalDate }),
          ...(departureDate === undefined ? {} : { departureDate }),
          ...(destination.notes === undefined ? {} : { notes: destination.notes }),
          ...(destination.placeId === undefined ? {} : { placeId: destination.placeId }),
        },
        update: {
          name: destination.name,
          notes: destination.notes ?? null,
          order: destination.order,
          placeId: destination.placeId ?? null,
        },
        where: { id: destination.id },
      });
    },
    async saveItem(item) {
      const data = {
        createdByParticipantId: item.createdByParticipantId,
        dayId: item.dayId ?? null,
        deletedAt: item.deletedAt ?? null,
        destinationId: item.destinationId ?? null,
        durationMinutes: item.durationMinutes ?? null,
        endTime: item.endTime ?? null,
        notes: item.notes ?? null,
        placeId: item.placeId ?? null,
        position: item.position,
        scheduledDate: dateFromCivil(item.scheduledDate) ?? null,
        startTime: item.startTime ?? null,
        status: item.status,
        title: item.title,
        type: item.type,
        updatedAt: item.updatedAt,
      };
      await client.tripItem.upsert({
        create: {
          ...data,
          createdAt: item.createdAt,
          id: item.id,
          tripId: item.tripId,
        },
        update: data,
        where: { id: item.id },
      });
    },
    async saveParticipants(participants) {
      await Promise.all(
        participants.map(async (participant) =>
          client.tripParticipant.update({
            data: {
              accessLevel: participant.accessLevel,
              displayName: participant.displayName,
              isOwner: participant.isOwner,
              leftAt: participant.leftAt ?? null,
              removedAt: participant.removedAt ?? null,
              state: participant.state,
            },
            where: { id: participant.id },
          }),
        ),
      );
    },
    async savePrivateTrip(input) {
      const endDate = dateFromCivil(input.trip.endDate);
      const startDate = dateFromCivil(input.trip.startDate);
      await client.$transaction([
        client.trip.create({
          data: {
            administrativeState: input.trip.administrativeState,
            createdAt: input.trip.createdAt,
            defaultCurrency: input.trip.defaultCurrency,
            id: input.trip.id,
            name: input.trip.name,
            ownerParticipantId: input.trip.ownerParticipantId,
            revision: input.trip.revision,
            updatedAt: input.trip.updatedAt,
            ...(endDate === undefined ? {} : { endDate }),
            ...(startDate === undefined ? {} : { startDate }),
          },
        }),
        client.tripParticipant.create({
          data: {
            accessLevel: input.owner.accessLevel,
            displayName: input.owner.displayName,
            id: input.owner.id,
            isOwner: input.owner.isOwner,
            joinedAt: input.owner.joinedAt,
            state: input.owner.state,
            tripId: input.owner.tripId,
            userId: input.owner.userId,
          },
        }),
      ]);
    },
    async saveTrip(trip) {
      await client.trip.update({
        data: {
          administrativeState: trip.administrativeState,
          archivedAt: trip.archivedAt ?? null,
          cancelledAt: trip.cancelledAt ?? null,
          endDate: dateFromCivil(trip.endDate) ?? null,
          name: trip.name,
          revision: trip.revision,
          startDate: dateFromCivil(trip.startDate) ?? null,
          updatedAt: trip.updatedAt,
        },
        where: { id: trip.id },
      });
    },
  };
}
