import type {
  Trip,
  TripDay,
  TripDestination,
  TripItem,
  TripParticipant,
} from "@ambla/domain";

import type { TripWorkspace } from "./trip-workspace.js";

export class MemoryTripWorkspace implements TripWorkspace {
  public readonly days: TripDay[] = [];
  public readonly destinations: TripDestination[] = [];
  public readonly items: TripItem[] = [];
  public readonly participants: TripParticipant[] = [];
  public readonly trips: Trip[] = [];

  public async findItem(tripId: string, itemId: string): Promise<TripItem | undefined> {
    return this.items.find((item) => item.tripId === tripId && item.id === itemId);
  }

  public async findParticipantByUser(tripId: string, userId: string): Promise<TripParticipant | undefined> {
    return this.participants.find((participant) => participant.tripId === tripId && participant.userId === userId);
  }

  public async findTrip(tripId: string): Promise<Trip | undefined> {
    return this.trips.find((trip) => trip.id === tripId);
  }

  public async listDays(tripId: string): Promise<TripDay[]> {
    return this.days.filter((day) => day.tripId === tripId);
  }

  public async listDestinations(tripId: string): Promise<TripDestination[]> {
    return this.destinations.filter((destination) => destination.tripId === tripId);
  }

  public async listItems(tripId: string): Promise<TripItem[]> {
    return this.items.filter((item) => item.tripId === tripId);
  }

  public async listParticipants(tripId: string): Promise<TripParticipant[]> {
    return this.participants.filter((participant) => participant.tripId === tripId);
  }

  public async listTripsForUser(userId: string): Promise<Trip[]> {
    const tripIds = new Set(
      this.participants
        .filter((participant) => participant.userId === userId && participant.state === "ACTIVE")
        .map((participant) => participant.tripId),
    );
    return this.trips.filter((trip) => tripIds.has(trip.id));
  }

  public async saveDay(day: TripDay): Promise<void> {
    this.replace(this.days, day);
  }

  public async saveDestination(destination: TripDestination): Promise<void> {
    this.replace(this.destinations, destination);
  }

  public async saveItem(item: TripItem): Promise<void> {
    this.replace(this.items, item);
  }

  public async saveParticipants(participants: readonly TripParticipant[]): Promise<void> {
    for (const participant of participants) {
      this.replace(this.participants, participant);
    }
  }

  public async savePrivateTrip(input: { owner: TripParticipant; trip: Trip }): Promise<void> {
    this.replace(this.trips, input.trip);
    this.replace(this.participants, input.owner);
  }

  public async saveTrip(trip: Trip): Promise<void> {
    this.replace(this.trips, trip);
  }

  private replace<T extends { id: string }>(records: T[], next: T): void {
    const index = records.findIndex((record) => record.id === next.id);
    if (index === -1) {
      records.push(next);
      return;
    }
    records[index] = next;
  }
}
