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

export interface IdempotencyRecord {
  readonly key: string;
  readonly participantId: string;
  readonly responseJson: string;
  readonly tripId: string;
}

export interface InvitationAcceptanceRecord {
  readonly acceptedAt: Date;
  readonly id: string;
  readonly participantId: string;
  readonly quotaScoped: boolean;
  readonly shareLinkId: string;
  readonly tripId: string;
}

export interface TripMutation {
  readonly bookings?: readonly Booking[];
  readonly change: ChangeRecord;
  readonly constraints?: readonly TravelConstraint[];
  readonly days?: readonly TripDay[];
  readonly destinations?: readonly TripDestination[];
  readonly guestIdentities?: readonly GuestIdentity[];
  readonly guestSessions?: readonly GuestSession[];
  readonly idempotency?: IdempotencyRecord;
  readonly inboxEntries?: readonly InboxEntry[];
  readonly invitationAcceptances?: readonly InvitationAcceptanceRecord[];
  readonly items?: readonly TripItem[];
  readonly notify?: boolean;
  readonly participantProfiles?: readonly ParticipantTripProfile[];
  readonly participants?: readonly TripParticipant[];
  readonly places?: readonly Place[];
  readonly priorities?: readonly ParticipantItemPriority[];
  readonly proposals?: readonly AmblaProposal[];
  readonly roadJourneyProfiles?: readonly RoadJourneyProfile[];
  readonly routePlans?: readonly RoutePlan[];
  readonly routeStops?: readonly RouteStop[];
  readonly shareLinks?: readonly TripShareLink[];
  readonly travelLegs?: readonly TravelLeg[];
  readonly trip: Trip;
  readonly tripProfile?: TripProfile;
}

export interface TripChangeSignal {
  readonly revision: number;
  readonly tripId: string;
}

export interface FirstGuestTripGraph {
  readonly guestIdentity: GuestIdentity;
  readonly owner: TripParticipant;
  readonly recoveryCredential?: GuestRecoveryCredential;
  readonly session: GuestSession;
  readonly trip: Trip;
}

export interface TripWorkspace {
  applyMutation(mutation: TripMutation): Promise<void>;
  completeOnboarding(input: {
    readonly completedAt: Date;
    readonly identityId: string;
    readonly identityKind: "guest" | "user";
    readonly intent: EntryIntent;
    readonly version: number;
  }): Promise<OnboardingProgress>;
  createFirstGuestTrip(
    graph: FirstGuestTripGraph & {
      readonly change: ChangeRecord;
      readonly destination?: TripDestination;
    },
  ): Promise<FirstGuestTripGraph>;
  saveGuestOwnedTrip(input: {
    readonly change: ChangeRecord;
    readonly destination?: TripDestination;
    readonly owner: TripParticipant;
    readonly trip: Trip;
  }): Promise<void>;
  findBooking(tripId: string, bookingId: string): Promise<Booking | undefined>;
  findGuestIdentity(id: string): Promise<GuestIdentity | undefined>;
  findGuestSessionByTokenHash(tokenHash: string): Promise<GuestSession | undefined>;
  consumeUnusedRecoveryCredential(
    secretHash: string,
    at: Date,
  ): Promise<GuestRecoveryCredential | undefined>;
  listActiveParticipantsForGuest(guestIdentityId: string): Promise<TripParticipant[]>;
  listGuestIdentities(): Promise<GuestIdentity[]>;
  saveGuestLifecycleReport(report: {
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
  }): Promise<void>;
  saveRecoveryCredential(credential: GuestRecoveryCredential): Promise<void>;
  guestAiAvailable(guestIdentityId: string, allowance: number): Promise<boolean>;
  consumeGuestAi(guestIdentityId: string, allowance: number, at: Date): Promise<boolean>;
  findIdempotency(participantId: string, key: string): Promise<IdempotencyRecord | undefined>;
  findItem(tripId: string, itemId: string): Promise<TripItem | undefined>;
  findInboxEntry(tripId: string, entryId: string): Promise<InboxEntry | undefined>;
  findJob(jobId: string): Promise<AmblaJob | undefined>;
  findParticipantByGuest(
    tripId: string,
    guestIdentityId: string,
  ): Promise<TripParticipant | undefined>;
  findParticipantByUser(tripId: string, userId: string): Promise<TripParticipant | undefined>;
  findPlace(id: string): Promise<Place | undefined>;
  findPlaceByExternalId(provider: string, externalId: string): Promise<Place | undefined>;
  findProposal(tripId: string, proposalId: string): Promise<AmblaProposal | undefined>;
  findShareByCodeHash(codeHash: string): Promise<TripShareLink | undefined>;
  findShareByTokenHash(tokenHash: string): Promise<TripShareLink | undefined>;
  findShareLink(tripId: string, shareLinkId: string): Promise<TripShareLink | undefined>;
  findTrip(tripId: string): Promise<Trip | undefined>;
  findTripProfile(tripId: string): Promise<TripProfile | undefined>;
  listBookings(tripId: string): Promise<Booking[]>;
  listDestinationsByTripIds(tripIds: readonly string[]): Promise<TripDestination[]>;
  listParticipantsByTripIds(tripIds: readonly string[]): Promise<TripParticipant[]>;
  listPlaces(ids: readonly string[]): Promise<Place[]>;
  listChangeRecords(tripId: string): Promise<ChangeRecord[]>;
  listConstraints(tripId: string): Promise<TravelConstraint[]>;
  listDays(tripId: string): Promise<TripDay[]>;
  listDestinations(tripId: string): Promise<TripDestination[]>;
  listGuestSessionsByGuest(guestIdentityId: string): Promise<GuestSession[]>;
  listInboxEntries(tripId: string): Promise<InboxEntry[]>;
  listInvitationAcceptances(tripId: string): Promise<InvitationAcceptanceRecord[]>;
  listItems(tripId: string): Promise<TripItem[]>;
  listJobs(tripId: string): Promise<AmblaJob[]>;
  listParticipantProfiles(tripId: string): Promise<ParticipantTripProfile[]>;
  listParticipants(tripId: string): Promise<TripParticipant[]>;
  listPriorities(tripId: string): Promise<ParticipantItemPriority[]>;
  listProposals(tripId: string): Promise<AmblaProposal[]>;
  listRoadJourneyProfiles(tripId: string): Promise<RoadJourneyProfile[]>;
  listRoutePlans(tripId: string): Promise<RoutePlan[]>;
  listRouteStops(tripId: string): Promise<RouteStop[]>;
  listShareLinks(tripId: string): Promise<TripShareLink[]>;
  listTravelLegs(tripId: string): Promise<TravelLeg[]>;
  listTripsForGuest(guestIdentityId: string): Promise<Trip[]>;
  listTripsForUser(userId: string): Promise<Trip[]>;
  saveInboxEntry(entry: InboxEntry): Promise<void>;
  saveGuestSession(session: GuestSession): Promise<void>;
  saveJob(job: AmblaJob): Promise<void>;
  savePrivateTrip(input: { owner: TripParticipant; trip: Trip }): Promise<void>;
  saveProposal(proposal: AmblaProposal): Promise<void>;
}
