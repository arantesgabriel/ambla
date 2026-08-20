import type {
  Trip,
  TripDay,
  TripDestination,
  TripItem,
  TripParticipant,
} from "@ambla/domain";

export interface TripWorkspace {
  findItem(tripId: string, itemId: string): Promise<TripItem | undefined>;
  findParticipantByUser(tripId: string, userId: string): Promise<TripParticipant | undefined>;
  findTrip(tripId: string): Promise<Trip | undefined>;
  listDays(tripId: string): Promise<TripDay[]>;
  listDestinations(tripId: string): Promise<TripDestination[]>;
  listItems(tripId: string): Promise<TripItem[]>;
  listParticipants(tripId: string): Promise<TripParticipant[]>;
  listTripsForUser(userId: string): Promise<Trip[]>;
  saveDay(day: TripDay): Promise<void>;
  saveDestination(destination: TripDestination): Promise<void>;
  saveItem(item: TripItem): Promise<void>;
  saveParticipants(participants: readonly TripParticipant[]): Promise<void>;
  savePrivateTrip(input: { owner: TripParticipant; trip: Trip }): Promise<void>;
  saveTrip(trip: Trip): Promise<void>;
}
