import type {
  AmblaJob,
  AmblaProposal,
  Booking,
  ChangeRecord,
  GuestIdentity,
  GuestRecoveryCredential,
  GuestSession,
  InboxEntry,
  ParticipantItemPriority,
  ParticipantTripProfile,
  Place,
  RoadJourneyProfile,
  RoutePlan,
  RouteStop,
  TravelConstraint,
  TravelLeg,
  Trip,
  TripDay,
  TripDestination,
  TripItem,
  TripParticipant,
  TripProfile,
  TripShareLink,
  EntryIntent,
  OnboardingProgress,
} from "@ambla/domain";

import type {
  FirstGuestTripGraph,
  IdempotencyRecord,
  InvitationAcceptanceRecord,
  TripMutation,
  TripWorkspace,
} from "./trip-workspace.js";
import { completeOnboardingProgress } from "./onboarding-policy.js";
import { ConflictError } from "./errors.js";

export class MemoryTripWorkspace implements TripWorkspace {
  private readonly guestAiUsed = new Map<string, number>();
  public readonly bookings: Booking[] = [];
  public readonly changes: ChangeRecord[] = [];
  public readonly constraints: TravelConstraint[] = [];
  public readonly days: TripDay[] = [];
  public readonly destinations: TripDestination[] = [];
  public readonly guestIdentities: GuestIdentity[] = [];
  public readonly guestSessions: GuestSession[] = [];
  public readonly lifecycleReports: Array<{
    guestIdentityId: string;
    id: string;
    phase: string;
    wouldReleaseQuota: boolean;
  }> = [];
  public readonly recoveryCredentials: GuestRecoveryCredential[] = [];
  public readonly idempotency: IdempotencyRecord[] = [];
  public readonly inboxEntries: InboxEntry[] = [];
  public readonly invitationAcceptances: InvitationAcceptanceRecord[] = [];
  public readonly items: TripItem[] = [];
  public readonly jobs: AmblaJob[] = [];
  public readonly notifications: Array<{ revision: number; tripId: string }> = [];
  public readonly participantProfiles: ParticipantTripProfile[] = [];
  public readonly participants: TripParticipant[] = [];
  public readonly places: Place[] = [];
  public readonly priorities: ParticipantItemPriority[] = [];
  public readonly proposals: AmblaProposal[] = [];
  public readonly roadJourneyProfiles: RoadJourneyProfile[] = [];
  public readonly routePlans: RoutePlan[] = [];
  public readonly routeStops: RouteStop[] = [];
  public readonly shareLinks: TripShareLink[] = [];
  public readonly travelLegs: TravelLeg[] = [];
  public readonly tripProfiles: TripProfile[] = [];
  public readonly trips: Trip[] = [];

  public async applyMutation(mutation: TripMutation): Promise<void> {
    this.replace(this.trips, mutation.trip);
    this.replace(this.changes, mutation.change);
    mutation.days?.forEach((day) => this.replace(this.days, day));
    mutation.destinations?.forEach((destination) => this.replace(this.destinations, destination));
    mutation.items?.forEach((item) => this.replace(this.items, item));
    mutation.participants?.forEach((participant) => this.replace(this.participants, participant));
    mutation.guestIdentities?.forEach((guest) => this.replace(this.guestIdentities, guest));
    mutation.guestSessions?.forEach((session) => this.replace(this.guestSessions, session));
    mutation.inboxEntries?.forEach((entry) => this.replace(this.inboxEntries, entry));
    mutation.invitationAcceptances?.forEach((acceptance) =>
      this.replace(this.invitationAcceptances, acceptance),
    );
    mutation.shareLinks?.forEach((link) => this.replace(this.shareLinks, link));
    mutation.priorities?.forEach((priority) => this.replacePriority(priority));
    mutation.constraints?.forEach((constraint) => this.replace(this.constraints, constraint));
    mutation.bookings?.forEach((booking) => this.replace(this.bookings, booking));
    mutation.places?.forEach((place) => this.replace(this.places, place));
    mutation.proposals?.forEach((proposal) => this.replace(this.proposals, proposal));
    mutation.routePlans?.forEach((plan) => this.replace(this.routePlans, plan));
    mutation.routeStops?.forEach((stop) => this.replace(this.routeStops, stop));
    mutation.roadJourneyProfiles?.forEach((profile) => this.replaceJourneyProfile(profile));
    mutation.travelLegs?.forEach((leg) => this.replace(this.travelLegs, leg));
    mutation.participantProfiles?.forEach((profile) => this.replaceProfile(profile));
    if (mutation.tripProfile) {
      this.replaceTripProfile(mutation.tripProfile);
    }
    if (mutation.idempotency) {
      this.replaceIdempotency(mutation.idempotency);
    }
    if (mutation.notify !== false) {
      this.notifications.push({ revision: mutation.trip.revision, tripId: mutation.trip.id });
    }
  }

  public async createFirstGuestTrip(
    graph: FirstGuestTripGraph & {
      readonly change: ChangeRecord;
      readonly destination?: TripDestination;
    },
  ): Promise<FirstGuestTripGraph> {
    const existingSession = this.guestSessions.find(
      (session) => session.creationIntentHash === graph.session.creationIntentHash,
    );
    if (existingSession) {
      const existingTrip = this.trips.find((trip) => trip.id === existingSession.tripId);
      const existingGuest = this.guestIdentities.find(
        (guest) => guest.id === existingSession.guestIdentityId,
      );
      const existingOwner = this.participants.find(
        (participant) => participant.id === existingSession.participantId,
      );
      if (existingTrip && existingGuest && existingOwner) {
        return {
          guestIdentity: existingGuest,
          owner: existingOwner,
          session: existingSession,
          trip: existingTrip,
        };
      }
    }
    this.replace(this.trips, graph.trip);
    this.replace(this.guestIdentities, graph.guestIdentity);
    this.replace(this.guestSessions, graph.session);
    if (graph.recoveryCredential) this.replace(this.recoveryCredentials, graph.recoveryCredential);
    this.replace(this.participants, graph.owner);
    this.changes.push(graph.change);
    if (graph.destination) this.destinations.push(graph.destination);
    this.replaceTripProfile({ interests: [], transportPreferences: [], tripId: graph.trip.id });
    return graph;
  }

  public async completeOnboarding(input: {
    completedAt: Date;
    identityId: string;
    identityKind: "guest" | "user";
    intent: EntryIntent;
    version: number;
  }): Promise<OnboardingProgress> {
    if (input.identityKind !== "guest") {
      throw new Error("The memory Trip workspace has no registered User repository.");
    }
    const guest = this.guestIdentities.find((entry) => entry.id === input.identityId);
    if (!guest) throw new Error("GuestIdentity not found.");
    const progress = completeOnboardingProgress(
      guest.onboardingProgress,
      input.intent,
      input.version,
      input.completedAt,
    );
    this.replace(this.guestIdentities, { ...guest, onboardingProgress: progress });
    return progress;
  }

  public async guestAiAvailable(guestIdentityId: string, allowance: number): Promise<boolean> {
    return (this.guestAiUsed.get(guestIdentityId) ?? 0) < allowance;
  }

  public async consumeGuestAi(
    guestIdentityId: string,
    allowance: number,
    at: Date,
  ): Promise<boolean> {
    void at;
    const used = this.guestAiUsed.get(guestIdentityId) ?? 0;
    if (used >= allowance) return false;
    this.guestAiUsed.set(guestIdentityId, used + 1);
    return true;
  }

  public async findBooking(tripId: string, bookingId: string): Promise<Booking | undefined> {
    return this.bookings.find((booking) => booking.tripId === tripId && booking.id === bookingId);
  }

  public async findGuestIdentity(id: string): Promise<GuestIdentity | undefined> {
    return this.guestIdentities.find((guest) => guest.id === id);
  }

  public async findGuestSessionByTokenHash(tokenHash: string): Promise<GuestSession | undefined> {
    return this.guestSessions.find((session) => session.tokenHash === tokenHash);
  }

  public async consumeUnusedRecoveryCredential(
    secretHash: string,
    at: Date,
  ): Promise<GuestRecoveryCredential | undefined> {
    const credential = this.recoveryCredentials.find((entry) => entry.secretHash === secretHash);
    if (!credential || credential.usedAt || credential.revokedAt || at >= credential.expiresAt) {
      return undefined;
    }
    const used = { ...credential, usedAt: at };
    this.replace(this.recoveryCredentials, used);
    return used;
  }

  public async listActiveParticipantsForGuest(
    guestIdentityId: string,
  ): Promise<TripParticipant[]> {
    return this.participants.filter(
      (participant) =>
        participant.guestIdentityId === guestIdentityId && participant.state === "ACTIVE",
    );
  }

  public async listGuestIdentities(): Promise<GuestIdentity[]> {
    return [...this.guestIdentities];
  }

  public async saveGuestLifecycleReport(report: {
    readonly guestIdentityId: string;
    readonly id: string;
    readonly lastSessionEndedAt?: Date;
    readonly phase: string;
    readonly recoveryUntil?: Date;
    readonly reportedAt: Date;
    readonly softExpiryUntil?: Date;
    readonly wouldAnonymizeSharedHistory: boolean;
    readonly wouldPreserveSharedHistory: boolean;
    readonly wouldReleaseQuota: boolean;
  }): Promise<void> {
    this.lifecycleReports.push({
      guestIdentityId: report.guestIdentityId,
      id: report.id,
      phase: report.phase,
      wouldReleaseQuota: report.wouldReleaseQuota,
    });
  }

  public async saveRecoveryCredential(credential: GuestRecoveryCredential): Promise<void> {
    this.replace(this.recoveryCredentials, credential);
  }

  public async findIdempotency(
    participantId: string,
    key: string,
  ): Promise<IdempotencyRecord | undefined> {
    return this.idempotency.find(
      (record) => record.participantId === participantId && record.key === key,
    );
  }

  public async findItem(tripId: string, itemId: string): Promise<TripItem | undefined> {
    return this.items.find((item) => item.tripId === tripId && item.id === itemId);
  }

  public async findInboxEntry(tripId: string, entryId: string): Promise<InboxEntry | undefined> {
    return this.inboxEntries.find((entry) => entry.tripId === tripId && entry.id === entryId);
  }

  public async findJob(jobId: string): Promise<AmblaJob | undefined> {
    return this.jobs.find((job) => job.id === jobId);
  }

  public async findParticipantByGuest(
    tripId: string,
    guestIdentityId: string,
  ): Promise<TripParticipant | undefined> {
    return this.participants.find(
      (participant) =>
        participant.tripId === tripId && participant.guestIdentityId === guestIdentityId,
    );
  }

  public async findParticipantByUser(
    tripId: string,
    userId: string,
  ): Promise<TripParticipant | undefined> {
    return this.participants.find(
      (participant) => participant.tripId === tripId && participant.userId === userId,
    );
  }

  public async findPlace(id: string): Promise<Place | undefined> {
    return this.places.find((place) => place.id === id);
  }

  public async findPlaceByExternalId(
    provider: string,
    externalId: string,
  ): Promise<Place | undefined> {
    return this.places.find((place) =>
      place.externalReferences.some(
        (reference) => reference.provider === provider && reference.externalId === externalId,
      ),
    );
  }

  public async findProposal(
    tripId: string,
    proposalId: string,
  ): Promise<AmblaProposal | undefined> {
    return this.proposals.find(
      (proposal) => proposal.tripId === tripId && proposal.id === proposalId,
    );
  }

  public async findShareByCodeHash(codeHash: string): Promise<TripShareLink | undefined> {
    return this.shareLinks.find((link) => link.codeHash === codeHash);
  }

  public async findShareByTokenHash(tokenHash: string): Promise<TripShareLink | undefined> {
    return this.shareLinks.find((link) => link.tokenHash === tokenHash);
  }

  public async findShareLink(
    tripId: string,
    shareLinkId: string,
  ): Promise<TripShareLink | undefined> {
    return this.shareLinks.find((link) => link.tripId === tripId && link.id === shareLinkId);
  }

  public async findTrip(tripId: string): Promise<Trip | undefined> {
    return this.trips.find((trip) => trip.id === tripId);
  }

  public async findTripProfile(tripId: string): Promise<TripProfile | undefined> {
    return this.tripProfiles.find((profile) => profile.tripId === tripId);
  }

  public async listBookings(tripId: string): Promise<Booking[]> {
    return this.bookings.filter((booking) => booking.tripId === tripId);
  }

  public async listChangeRecords(tripId: string): Promise<ChangeRecord[]> {
    return this.changes
      .filter((change) => change.tripId === tripId)
      .sort((left, right) => right.revision - left.revision);
  }

  public async listConstraints(tripId: string): Promise<TravelConstraint[]> {
    return this.constraints.filter((constraint) => constraint.tripId === tripId);
  }

  public async listDays(tripId: string): Promise<TripDay[]> {
    return this.days.filter((day) => day.tripId === tripId);
  }

  public async listDestinations(tripId: string): Promise<TripDestination[]> {
    return this.destinations.filter((destination) => destination.tripId === tripId);
  }

  public async listDestinationsByTripIds(tripIds: readonly string[]): Promise<TripDestination[]> {
    const allowed = new Set(tripIds);
    return this.destinations.filter((destination) => allowed.has(destination.tripId));
  }

  public async listGuestSessionsByGuest(guestIdentityId: string): Promise<GuestSession[]> {
    return this.guestSessions.filter((session) => session.guestIdentityId === guestIdentityId);
  }

  public async listInboxEntries(tripId: string): Promise<InboxEntry[]> {
    return this.inboxEntries
      .filter((entry) => entry.tripId === tripId)
      .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
  }

  public async listItems(tripId: string): Promise<TripItem[]> {
    return this.items.filter((item) => item.tripId === tripId);
  }

  public async listInvitationAcceptances(
    tripId: string,
  ): Promise<InvitationAcceptanceRecord[]> {
    return this.invitationAcceptances.filter((acceptance) => acceptance.tripId === tripId);
  }

  public async listJobs(tripId: string): Promise<AmblaJob[]> {
    return this.jobs.filter((job) => job.tripId === tripId);
  }

  public async listParticipantProfiles(tripId: string): Promise<ParticipantTripProfile[]> {
    const ids = new Set(
      this.participants
        .filter((participant) => participant.tripId === tripId)
        .map((participant) => participant.id),
    );
    return this.participantProfiles.filter((profile) => ids.has(profile.tripParticipantId));
  }

  public async listParticipants(tripId: string): Promise<TripParticipant[]> {
    return this.participants.filter((participant) => participant.tripId === tripId);
  }

  public async listParticipantsByTripIds(tripIds: readonly string[]): Promise<TripParticipant[]> {
    const allowed = new Set(tripIds);
    return this.participants.filter((participant) => allowed.has(participant.tripId));
  }

  public async listPlaces(ids: readonly string[]): Promise<Place[]> {
    const allowed = new Set(ids);
    return this.places.filter((place) => allowed.has(place.id));
  }

  public async listPriorities(tripId: string): Promise<ParticipantItemPriority[]> {
    const itemIds = new Set(
      this.items.filter((item) => item.tripId === tripId).map((item) => item.id),
    );
    return this.priorities.filter((priority) => itemIds.has(priority.tripItemId));
  }

  public async listProposals(tripId: string): Promise<AmblaProposal[]> {
    return this.proposals.filter((proposal) => proposal.tripId === tripId);
  }

  public async listRoadJourneyProfiles(tripId: string): Promise<RoadJourneyProfile[]> {
    const legIds = new Set(
      this.travelLegs.filter((leg) => leg.tripId === tripId).map((leg) => leg.id),
    );
    return this.roadJourneyProfiles.filter((profile) => legIds.has(profile.travelLegId));
  }

  public async listRoutePlans(tripId: string): Promise<RoutePlan[]> {
    const legIds = new Set(
      this.travelLegs.filter((leg) => leg.tripId === tripId).map((leg) => leg.id),
    );
    return this.routePlans.filter((plan) => legIds.has(plan.travelLegId));
  }

  public async listRouteStops(tripId: string): Promise<RouteStop[]> {
    const legIds = new Set(
      this.travelLegs.filter((leg) => leg.tripId === tripId).map((leg) => leg.id),
    );
    return this.routeStops.filter((stop) => legIds.has(stop.travelLegId));
  }

  public async listShareLinks(tripId: string): Promise<TripShareLink[]> {
    return this.shareLinks.filter((link) => link.tripId === tripId);
  }

  public async listTravelLegs(tripId: string): Promise<TravelLeg[]> {
    return this.travelLegs.filter((leg) => leg.tripId === tripId);
  }

  public async listTripsForGuest(guestIdentityId: string): Promise<Trip[]> {
    return this.tripsFor((participant) => participant.guestIdentityId === guestIdentityId);
  }

  public async listTripsForUser(userId: string): Promise<Trip[]> {
    return this.tripsFor((participant) => participant.userId === userId);
  }

  public async saveInboxEntry(entry: InboxEntry): Promise<void> {
    this.replace(this.inboxEntries, entry);
  }

  public async saveGuestSession(session: GuestSession): Promise<void> {
    this.replace(this.guestSessions, session);
  }

  public async saveGuestOwnedTrip(input: {
    change: ChangeRecord;
    destination?: TripDestination;
    owner: TripParticipant;
    trip: Trip;
  }): Promise<void> {
    if (
      this.trips.some(
        (trip) =>
          trip.guestCreatedByIdentityId === input.trip.guestCreatedByIdentityId &&
          trip.guestClaimable,
      )
    ) {
      throw new ConflictError("Register to create another Trip.");
    }
    this.replace(this.trips, input.trip);
    this.replace(this.participants, input.owner);
    this.changes.push(input.change);
    if (input.destination) this.destinations.push(input.destination);
    this.replaceTripProfile({ interests: [], transportPreferences: [], tripId: input.trip.id });
  }

  public async saveJob(job: AmblaJob): Promise<void> {
    this.replace(this.jobs, job);
  }

  public async savePrivateTrip(input: { owner: TripParticipant; trip: Trip }): Promise<void> {
    this.replace(this.trips, input.trip);
    this.replace(this.participants, input.owner);
    this.replaceTripProfile({
      interests: [],
      transportPreferences: [],
      tripId: input.trip.id,
    });
  }

  public async saveProposal(proposal: AmblaProposal): Promise<void> {
    this.replace(this.proposals, proposal);
  }

  private tripsFor(match: (participant: TripParticipant) => boolean): Trip[] {
    const tripIds = new Set(
      this.participants
        .filter((participant) => participant.state === "ACTIVE" && match(participant))
        .map((participant) => participant.tripId),
    );
    return this.trips.filter((trip) => tripIds.has(trip.id));
  }

  private replaceJourneyProfile(profile: RoadJourneyProfile): void {
    const index = this.roadJourneyProfiles.findIndex(
      (entry) => entry.travelLegId === profile.travelLegId,
    );
    if (index === -1) {
      this.roadJourneyProfiles.push(profile);
      return;
    }
    this.roadJourneyProfiles[index] = profile;
  }

  private replacePriority(priority: ParticipantItemPriority): void {
    const index = this.priorities.findIndex(
      (entry) =>
        entry.tripItemId === priority.tripItemId &&
        entry.tripParticipantId === priority.tripParticipantId,
    );
    if (index === -1) {
      this.priorities.push(priority);
      return;
    }
    this.priorities[index] = priority;
  }

  private replaceProfile(profile: ParticipantTripProfile): void {
    const index = this.participantProfiles.findIndex(
      (entry) => entry.tripParticipantId === profile.tripParticipantId,
    );
    if (index === -1) {
      this.participantProfiles.push(profile);
      return;
    }
    this.participantProfiles[index] = profile;
  }

  private replaceTripProfile(profile: TripProfile): void {
    const index = this.tripProfiles.findIndex((entry) => entry.tripId === profile.tripId);
    if (index === -1) {
      this.tripProfiles.push(profile);
      return;
    }
    this.tripProfiles[index] = profile;
  }

  private replaceIdempotency(record: IdempotencyRecord): void {
    const index = this.idempotency.findIndex(
      (entry) => entry.participantId === record.participantId && entry.key === record.key,
    );
    if (index === -1) {
      this.idempotency.push(record);
      return;
    }
    this.idempotency[index] = record;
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
