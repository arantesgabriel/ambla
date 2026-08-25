import {
  archiveTrip,
  assertCanPerform,
  bookingConfirmedButFlexible,
  bumpTripRevision,
  canPerform,
  cancelTrip,
  claimGuestIdentity,
  classifyGuestLifecycle,
  claimParticipant,
  changeParticipantAccess,
  civilDateUtc,
  createBooking,
  createBookingComponent,
  createChangeRecord,
  createAmblaProposal,
  createGuestIdentity,
  createGuestRecoveryCredential,
  createGuestSession,
  createInboxEntry,
  createOpaqueId,
  createOwnerParticipant,
  createParticipantTripProfile,
  createTravelConstraint,
  createTripDay,
  createTripDestination,
  createTripDraft,
  createTripItem,
  createTripParticipant,
  createTripProfile,
  createTripShareLink,
  createTravelLeg,
  createMoney,
  deleteTripItem,
  deriveTripPhase,
  detectBookingMismatch,
  dismissInboxEntry,
  dropLivePrecision,
  ForbiddenCollaborationError,
  InactiveShareError,
  isActiveGuestSession,
  isIdeaItem,
  shareLinkState,
  leaveTrip,
  markInboxProcessed,
  markInboxRecognized,
  moveTripItem,
  openPrivateTrip,
  permissionsFor,
  placeFromCandidate,
  projectEffectiveTravelContext,
  projectGroupItemPriority,
  projectGroupTravelContext,
  projectTimeline,
  projectToday,
  projectTripOverview,
  recognizeInboxCandidate,
  removeParticipant,
  revokeGuestSession,
  revokeShareLink,
  sendTripItemToIdeas,
  setParticipantItemPriority,
  skipTripItem,
  touchGuestSession,
  transferOwnership,
  applyRouteEstimate,
  assessCurrentPosition,
  attachFxQuote,
  attachOriginalCost,
  buildDelayChangeSet,
  copyStopsToPlan,
  createCurrentPositionContext,
  createRoadJourneyProfile,
  createRoutePlan,
  createRouteStop,
  projectJourney,
  rankSmartStops,
  replanRoutePlan,
  selectActiveRoutePlan,
  smartStopImpact,
  transitionTravelLegState,
  updateInboxCandidate,
  updateTripItemDetails,
  FEATURE_GATES,
  PROVIDER_FALLBACKS,
  allowProviderCall,
  type AmblaJobKind,
  type AmblaProposal,
  type Booking,
  type BookingComponent,
  type ChangeSet,
  type ExecutionSource,
  type EntryIntent,
  type InboxAcceptTarget,
  type InboxCandidate,
  type InboxEntry,
  type FlexibilityProfile,
  type GuestSession,
  type ItemPriorityLevel,
  type ParticipantAccessLevel,
  type ParticipantTripProfile,
  type Place,
  type PlaceCandidate,
  type RoadJourneyProfile,
  type RouteStopPurpose,
  type TravelMode,
  type Trip,
  type TripAction,
  type TripDay,
  type TripDestination,
  type TripDraft,
  type TripItem,
  type TripItemDetailsPatch,
  type TripItemType,
  type TripParticipant,
  type TripProfile,
  type TripShareLink,
  type User,
  type ProviderCapability,
} from "@ambla/domain";

import {
  applyProposalItems,
  beginJob,
  completeStructuredAmbla,
  contextInstructions,
  createDraftProposalFromOutput,
  dismissLoadedProposal,
  enqueueComplexJob,
  failJob,
  finishJob,
  loadAmblaTripFacts,
  markAppliedProposal,
  markUndoneProposal,
  planIntentFromText,
  presentLoadedProposal,
  previewProposal,
  reviewLoadedTrip,
} from "./ambla.js";
import { resolveActor, type Actor } from "./actor.js";
import {
  ConflictError,
  ForbiddenError,
  InvitationCapacityError,
  NotFoundError,
  RateLimitedError,
  UnauthenticatedError,
} from "./errors.js";
import type { Clock } from "./identity.js";
import {
  JOIN_SHARE_LIMIT,
  JOIN_SHARE_WINDOW_MS,
  createFixedWindowRateLimiter,
} from "./rate-limit.js";
import {
  generateSecretToken,
  generateShareCode,
  hashSecret,
  normalizeShareCode,
} from "./secrets.js";
import type { TripMutation, TripWorkspace } from "./trip-workspace.js";
import { createFeatureGates, type ProviderBudgetGate } from "./provider-budget.js";
import type {
  AmblaModelProvider,
  FuelPriceProvider,
  FxProvider,
  InboxUrlFetcher,
  PlaceDetailsProvider,
  PlaceSearchProvider,
  RoutingProvider,
  WeatherProvider,
} from "./provider-ports.js";
import { convertAmount, unavailableFuelPrice } from "./provider-ports.js";
import { CURRENT_ONBOARDING_VERSION, resolveOnboarding } from "./onboarding-policy.js";
import { evaluateExperiencePolicy } from "./experience-policy.js";
import { evaluateInvitationAcceptance } from "./invitation-acceptance.js";

export const JOIN_IP_LIMIT = JOIN_SHARE_LIMIT;
export const JOIN_IP_WINDOW_MS = JOIN_SHARE_WINDOW_MS;
export const GUEST_SESSION_COOKIE = "ambla.guest_session";
export const GUEST_RECOVERY_COOKIE = "ambla.guest_recovery";
export const GUEST_RECOVERY_IP_LIMIT = 10;
export const GUEST_RECOVERY_IP_WINDOW_MS = 15 * 60 * 1000;
export const AMBLA_QUICK_LIMIT = 20;
export const AMBLA_QUICK_WINDOW_MS = 60 * 1000;
export const AMBLA_PREAUTH_LIMIT = 20;
export const AMBLA_PREAUTH_WINDOW_MS = 60 * 1000;
export const AMBLA_COMPLEX_CONCURRENT_LIMIT = 3;
export const LOCATION_LIMIT = 60;
export const LOCATION_WINDOW_MS = 60 * 1000;

export interface TripAccess {
  readonly actor: Actor;
  readonly participant: TripParticipant;
  readonly trip: Trip;
}

export interface AmblaJobQueue {
  publish(jobId: string): Promise<void>;
}

export interface CreateTripCommandsOptions {
  readonly ambla?: AmblaModelProvider;
  readonly budget?: ProviderBudgetGate;
  readonly clock?: Clock;
  readonly enableAmblaComplex?: boolean;
  readonly enableFuelPriceEnrichment?: boolean;
  readonly enableProgressiveIdentity?: boolean;
  readonly enableSmartStopEnrichment?: boolean;
  readonly enableWeatherEnrichment?: boolean;
  readonly fuel?: FuelPriceProvider;
  readonly guestAiAllowance?: number;
  readonly fx?: FxProvider;
  readonly inbox?: InboxUrlFetcher;
  readonly jobs?: AmblaJobQueue;
  readonly onAmblaUsage?: (telemetry: {
    capability: string;
    errorCategory?: string;
    inputTokens?: number;
    latencyMs: number;
    model: string;
    outputTokens?: number;
    provider: string;
    structuredOutputValid: boolean;
  }) => void;
  readonly onCommitted?: (signal: { revision: number; tripId: string }) => Promise<void> | void;
  readonly onInvitationAcceptance?: (event: {
    readonly actorKind: "guest" | "user" | "visitor";
    readonly outcome: "created" | "expired" | "invalid" | "quota_denied" | "reused" | "revoked";
  }) => void;
  readonly places?: PlaceSearchProvider & Partial<PlaceDetailsProvider>;
  readonly routes?: RoutingProvider;
  readonly weather?: WeatherProvider;
  readonly workspace: TripWorkspace;
}

function isProviderUnavailable(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "ProviderUnavailableError" || error.name === "ProviderTimeoutError")
  );
}

function asForbidden(error: unknown): never {
  if (error instanceof ForbiddenCollaborationError || error instanceof InactiveShareError) {
    throw new ForbiddenError(error.message);
  }
  throw error;
}

function purposesFromCategory(category?: string): RouteStopPurpose[] {
  const value = category?.toLowerCase() ?? "";
  if (value.includes("fuel") || value.includes("gas")) {
    return ["FUEL"];
  }
  if (value.includes("coffee") || value.includes("cafe")) {
    return ["COFFEE", "BATHROOM"];
  }
  if (value.includes("food") || value.includes("meal") || value.includes("restaurant")) {
    return ["MEAL"];
  }
  if (value.includes("rest") || value.includes("toilet")) {
    return ["BATHROOM"];
  }
  return ["CUSTOM"];
}

export function createTripCommands(options: CreateTripCommandsOptions) {
  const clock = options.clock ?? { now: () => new Date() };
  const { workspace } = options;
  const guestAiAllowance = options.guestAiAllowance ?? 2;
  const joinLimiter = createFixedWindowRateLimiter({
    limit: JOIN_IP_LIMIT,
    windowMs: JOIN_IP_WINDOW_MS,
  });
  const amblaLimiter = createFixedWindowRateLimiter({
    limit: AMBLA_QUICK_LIMIT,
    windowMs: AMBLA_QUICK_WINDOW_MS,
  });
  const preauthLimiter = createFixedWindowRateLimiter({
    limit: AMBLA_PREAUTH_LIMIT,
    windowMs: AMBLA_PREAUTH_WINDOW_MS,
  });
  const locationLimiter = createFixedWindowRateLimiter({
    limit: LOCATION_LIMIT,
    windowMs: LOCATION_WINDOW_MS,
  });
  const recoveryLimiter = createFixedWindowRateLimiter({
    limit: GUEST_RECOVERY_IP_LIMIT,
    windowMs: GUEST_RECOVERY_IP_WINDOW_MS,
  });
  const featureGates = createFeatureGates({
    [FEATURE_GATES.amblaComplex]: options.enableAmblaComplex ?? false,
    [FEATURE_GATES.fuelPriceEnrichment]: options.enableFuelPriceEnrichment ?? false,
    [FEATURE_GATES.smartStopEnrichment]: options.enableSmartStopEnrichment ?? false,
    [FEATURE_GATES.weatherEnrichment]: options.enableWeatherEnrichment ?? false,
  });

  async function providerAllowed(capability: ProviderCapability): Promise<boolean> {
    if (options.budget) {
      return (await options.budget.authorize(capability)).allowed;
    }
    return allowProviderCall({ action: "none", capability, gates: featureGates }).allowed;
  }

  async function recordProviderSpend(input: {
    capability: ProviderCapability;
    estimatedCostUsd?: string;
    provider: string;
    success: boolean;
    tripId?: string;
  }): Promise<void> {
    await options.budget?.record({
      capability: input.capability,
      estimatedCostUsd: input.estimatedCostUsd ?? "0.00",
      provider: input.provider,
      success: input.success,
      ...(input.tripId === undefined ? {} : { tripId: input.tripId }),
    });
  }

  async function observeWeather(places: readonly Place[]) {
    if (!(await providerAllowed("weather")) || !options.weather) {
      return undefined;
    }
    const located = places.find(
      (place) => place.latitude !== undefined && place.longitude !== undefined,
    );
    if (!located || located.latitude === undefined || located.longitude === undefined) {
      return undefined;
    }
    try {
      const observation = await options.weather.observe({
        latitude: located.latitude,
        longitude: located.longitude,
      });
      await recordProviderSpend({
        capability: "weather",
        provider: observation.source.provider,
        success: true,
      });
      return {
        confidence: observation.confidence,
        observedAt: observation.observedAt,
        source: observation.source.provider,
        summary: observation.summary,
      };
    } catch {
      return undefined;
    }
  }

  async function observeFuel(places: readonly Place[]) {
    if (!(await providerAllowed("fuel")) || !options.fuel) {
      return unavailableFuelPrice(PROVIDER_FALLBACKS.fuel);
    }
    const located = places.find(
      (place) => place.latitude !== undefined && place.longitude !== undefined,
    );
    if (!located || located.latitude === undefined || located.longitude === undefined) {
      return unavailableFuelPrice(PROVIDER_FALLBACKS.fuel);
    }
    try {
      const observation = await options.fuel.observe({
        latitude: located.latitude,
        longitude: located.longitude,
      });
      if (observation.available) {
        await recordProviderSpend({
          capability: "fuel",
          provider: observation.source?.provider ?? "FUEL",
          success: true,
        });
      }
      return observation;
    } catch {
      return unavailableFuelPrice(PROVIDER_FALLBACKS.fuel);
    }
  }

  function actorLimitKey(actor: Actor): string {
    return actor.kind === "user" ? `user:${actor.user.id}` : `guest:${actor.guestIdentityId}`;
  }

  function takeAmblaLimit(key: string): void {
    const decision = amblaLimiter.take(key);
    if (!decision.allowed) {
      throw new RateLimitedError(
        "Too many Ambla requests. Try again shortly.",
        decision.retryAfterSeconds,
      );
    }
  }

  function canEditOfficial(participant: TripParticipant): boolean {
    return canPerform(participant, "editOfficialPlan");
  }

  async function fetchInboxSource(url: string): Promise<{
    excerpt?: string;
    extractionFailed?: boolean;
    title?: string;
  }> {
    if (!options.inbox) {
      return { extractionFailed: true };
    }
    try {
      const result = await options.inbox.fetchUrl(url);
      if (!result) {
        return { extractionFailed: true };
      }
      return result;
    } catch (error) {
      if (error instanceof Error && error.name === "BlockedInboxUrlError") {
        throw new ForbiddenError(error.message);
      }
      if (isProviderUnavailable(error)) {
        return { extractionFailed: true };
      }
      throw error;
    }
  }

  async function requireAccess(input: {
    action: TripAction;
    actor?: Actor;
    expectedRevision?: number;
    tripId: string;
    user?: User;
  }): Promise<TripAccess> {
    const trip = await workspace.findTrip(input.tripId);
    if (!trip) {
      throw new NotFoundError();
    }
    const actor = resolveActor(input);
    const participant =
      actor.kind === "user"
        ? await workspace.findParticipantByUser(trip.id, actor.user.id)
        : await workspace.findParticipantByGuest(trip.id, actor.guestIdentityId);
    if (!participant || participant.state !== "ACTIVE") {
      throw new ForbiddenError();
    }
    try {
      assertCanPerform(participant, input.action);
    } catch (error) {
      asForbidden(error);
    }
    if (input.expectedRevision !== undefined && input.expectedRevision !== trip.revision) {
      throw new ConflictError("The trip changed. Refresh and try again.");
    }
    return { actor, participant, trip };
  }

  async function replayIdempotent<T>(participantId: string, key?: string): Promise<T | undefined> {
    if (!key) {
      return undefined;
    }
    const replay = await workspace.findIdempotency(participantId, key);
    return replay ? (JSON.parse(replay.responseJson) as T) : undefined;
  }

  async function mutate<T>(
    access: TripAccess,
    summary: string,
    build: (nextTrip: Trip) => Promise<{
      payload?: Omit<TripMutation, "change" | "trip">;
      result: T;
      trip?: Trip;
    }>,
    idempotencyKey?: string,
    extras?: { executionSource?: ExecutionSource },
  ): Promise<T> {
    const replayed = await replayIdempotent<T>(access.participant.id, idempotencyKey);
    if (replayed !== undefined) {
      return replayed;
    }
    const nextTrip = bumpTripRevision(access.trip, clock.now());
    const built = await build(nextTrip);
    const savedTrip = built.trip ?? nextTrip;
    const change = createChangeRecord({
      actorParticipantId: access.participant.id,
      createdAt: clock.now(),
      executionSource: extras?.executionSource ?? "MANUAL",
      id: createOpaqueId(clock.now().getTime()),
      revision: savedTrip.revision,
      summary,
      tripId: savedTrip.id,
    });
    await workspace.applyMutation({
      ...built.payload,
      change,
      trip: savedTrip,
      ...(idempotencyKey
        ? {
            idempotency: {
              key: idempotencyKey,
              participantId: access.participant.id,
              responseJson: JSON.stringify(built.result),
              tripId: savedTrip.id,
            },
          }
        : {}),
    });
    await options.onCommitted?.({ revision: savedTrip.revision, tripId: savedTrip.id });
    return built.result;
  }

  const guestInviteCapacityError = (actorKind: "guest" | "user" | "visitor") => {
    options.onInvitationAcceptance?.({ actorKind, outcome: "quota_denied" });
    return new InvitationCapacityError();
  };

  async function applyInvitationMutation(
    mutation: TripMutation,
    link: TripShareLink,
    quotaScoped: boolean,
    actorKind: "guest" | "user" | "visitor",
  ): Promise<void> {
    try {
      await workspace.applyMutation(mutation);
    } catch (error) {
      if (!(error instanceof ConflictError)) throw error;
      const currentLink = await workspace.findShareLink(link.tripId, link.id);
      if (!currentLink || shareLinkState(currentLink, clock.now()) !== "ACTIVE") {
        throw new ForbiddenError("This invite is no longer available.");
      }
      if (
        quotaScoped &&
        (await workspace.listInvitationAcceptances(link.tripId)).some(
          (acceptance) => acceptance.quotaScoped,
        )
      ) {
        throw guestInviteCapacityError(actorKind);
      }
      throw error;
    }
  }

  async function resolvePlace(
    candidate?: PlaceCandidate,
    placeId?: string,
  ): Promise<Place | undefined> {
    if (placeId) {
      return workspace.findPlace(placeId);
    }
    if (!candidate) {
      return undefined;
    }
    const existing = await workspace.findPlaceByExternalId(
      candidate.provider,
      candidate.externalId,
    );
    if (existing) {
      return existing;
    }
    const details = options.places?.lookup
      ? await options.places.lookup(candidate.externalId).catch(() => undefined)
      : undefined;
    return placeFromCandidate(createOpaqueId(clock.now().getTime()), candidate, details?.timezone);
  }

  function summarize(
    trip: Trip,
    destinations: readonly TripDestination[],
    participants: readonly TripParticipant[],
  ) {
    const firstDestination = [...destinations].sort((left, right) => left.order - right.order)[0];
    return summarizeTrip(trip, {
      phase: deriveTripPhase(trip, civilDateUtc(clock.now())),
      travelerCount: participants.filter((participant) => participant.state === "ACTIVE").length,
      ...(firstDestination ? { destinationName: firstDestination.name } : {}),
    });
  }

  async function listTripSummaries(actor: Actor) {
    const trips =
      actor.kind === "user"
        ? await workspace.listTripsForUser(actor.user.id)
        : await workspace.listTripsForGuest(actor.guestIdentityId);
    const tripIds = trips.map((trip) => trip.id);
    const [destinations, participants] = await Promise.all([
      workspace.listDestinationsByTripIds(tripIds),
      workspace.listParticipantsByTripIds(tripIds),
    ]);
    return trips.map((trip) =>
      summarize(
        trip,
        destinations.filter((destination) => destination.tripId === trip.id),
        participants.filter((participant) => participant.tripId === trip.id),
      ),
    );
  }

  async function collaborationView(tripId: string) {
    const [participants, tripProfile, participantProfiles, constraints, priorities, items] =
      await Promise.all([
        workspace.listParticipants(tripId),
        workspace.findTripProfile(tripId),
        workspace.listParticipantProfiles(tripId),
        workspace.listConstraints(tripId),
        workspace.listPriorities(tripId),
        workspace.listItems(tripId),
      ]);
    const profile = tripProfile ?? createTripProfile({ tripId });
    const group = projectGroupTravelContext({
      constraints,
      participantProfiles,
      tripProfile: profile,
    });
    return {
      constraints,
      effective: projectEffectiveTravelContext(group),
      group,
      participantProfiles,
      participants,
      priorities,
      priorityProjections: items
        .filter((item) => item.deletedAt === undefined)
        .map((item) =>
          projectGroupItemPriority({
            itemId: item.id,
            participants,
            priorities,
          }),
        ),
      tripProfile: profile,
    };
  }

  async function loadJourney(tripId: string, travelLegId?: string) {
    const [legs, plans, stops, profiles, items] = await Promise.all([
      workspace.listTravelLegs(tripId),
      workspace.listRoutePlans(tripId),
      workspace.listRouteStops(tripId),
      workspace.listRoadJourneyProfiles(tripId),
      workspace.listItems(tripId),
    ]);
    const travelLeg = travelLegId
      ? legs.find((leg) => leg.id === travelLegId)
      : legs.find((leg) => profiles.some((profile) => profile.travelLegId === leg.id));
    if (!travelLeg) {
      throw new NotFoundError("The road journey was not found.");
    }
    const profile = profiles.find((entry) => entry.travelLegId === travelLeg.id);
    const plan = selectActiveRoutePlan(plans.filter((entry) => entry.travelLegId === travelLeg.id));
    if (!profile || !plan) {
      throw new NotFoundError("The road journey was not found.");
    }
    const planStops = stops.filter((stop) => stop.routePlanId === plan.id);
    const origin = items.find((item) => item.id === travelLeg.originItemId);
    const destination = items.find((item) => item.id === travelLeg.destinationItemId);
    const placeIds = [
      ...new Set(
        [...planStops, origin, destination]
          .map((entry) => entry?.placeId)
          .filter((placeId): placeId is string => Boolean(placeId)),
      ),
    ];
    const places = await workspace.listPlaces(placeIds);
    const [weather, fuel] = await Promise.all([observeWeather(places), observeFuel(places)]);
    return {
      ...projectJourney({
        destinationTitle: destination?.title ?? "Destination",
        originTitle: origin?.title ?? "Origin",
        plan,
        profile,
        providersAvailable: { routes: Boolean(options.routes) },
        stops: planStops,
        travelLeg,
      }),
      fuel,
      ...(weather === undefined ? {} : { weather }),
    };
  }

  return {
    async getExperienceCapabilities(actorContext: {
      actor?: Actor;
      kind: "guest" | "user" | "visitor";
    }) {
      if (actorContext.kind === "visitor") {
        return evaluateExperiencePolicy({
          actorKind: "visitor",
          progressiveIdentityEnabled: options.enableProgressiveIdentity !== false,
        });
      }
      const actor = actorContext.actor;
      if (!actor) throw new Error("ActorContext is incomplete.");
      if (actor.kind === "user") {
        return evaluateExperiencePolicy({ actorKind: "user" });
      }
      const trips = await workspace.listTripsForGuest(actor.guestIdentityId);
      return evaluateExperiencePolicy({
        actorKind: "guest",
        guestAiAvailable: await workspace.guestAiAvailable(
          actor.guestIdentityId,
          guestAiAllowance,
        ),
        guestCreatedTripOccupied: trips.some(
          (trip) =>
            trip.guestCreatedByIdentityId === actor.guestIdentityId && trip.guestClaimable === true,
        ),
      });
    },

    async getOnboarding(input: { actor: Actor; intent: EntryIntent }) {
      const progress =
        input.actor.kind === "user"
          ? input.actor.user.onboardingProgress
          : (await workspace.findGuestIdentity(input.actor.guestIdentityId))?.onboardingProgress;
      return resolveOnboarding({
        intent: input.intent,
        ...(progress ? { progress } : {}),
      });
    },

    async completeOnboarding(input: { actor: Actor; intent: EntryIntent; version: number }) {
      if (input.version !== CURRENT_ONBOARDING_VERSION) {
        throw new ConflictError("Only the current onboarding version can be completed.");
      }
      return workspace.completeOnboarding({
        completedAt: clock.now(),
        identityId: input.actor.kind === "user" ? input.actor.user.id : input.actor.guestIdentityId,
        identityKind: input.actor.kind,
        intent: input.intent,
        version: input.version,
      });
    },

    async archive(input: {
      actor?: Actor;
      expectedRevision?: number;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "administerTrip" });
      return mutate(access, "Archived the trip", async (trip) => {
        const archived = archiveTrip(trip, clock.now());
        return { result: archived, trip: archived };
      });
    },

    async cancel(input: { actor?: Actor; expectedRevision?: number; tripId: string; user?: User }) {
      const access = await requireAccess({ ...input, action: "administerTrip" });
      return mutate(access, "Cancelled the trip", async (trip) => {
        const cancelled = cancelTrip(trip, clock.now());
        return { result: cancelled, trip: cancelled };
      });
    },

    async changeAccess(input: {
      accessLevel: ParticipantAccessLevel;
      actor?: Actor;
      expectedRevision?: number;
      participantId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "manageParticipants" });
      const participants = changeParticipantAccess(
        await workspace.listParticipants(access.trip.id),
        input.participantId,
        input.accessLevel,
      );
      return mutate(access, "Updated traveler access", async () => ({
        payload: { participants },
        result: participants,
      }));
    },

    async claimGuest(input: { guestIdentityId: string; user: User }) {
      const guest = await workspace.findGuestIdentity(input.guestIdentityId);
      if (!guest) {
        throw new NotFoundError("That guest identity was not found.");
      }
      const claimed = claimGuestIdentity(guest, input.user.id, clock.now());
      const trips = await workspace.listTripsForGuest(guest.id);
      const sessions = await workspace.listGuestSessionsByGuest(guest.id);
      for (const trip of trips) {
        const participants = await workspace.listParticipants(trip.id);
        const current = participants.find(
          (participant) => participant.guestIdentityId === guest.id,
        );
        if (!current) {
          continue;
        }
        const nextParticipants = participants.map((participant) =>
          participant.id === current.id
            ? claimParticipant(participant, input.user.id)
            : participant,
        );
        const next = bumpTripRevision(trip, clock.now());
        await workspace.applyMutation({
          change: createChangeRecord({
            actorParticipantId: current.id,
            createdAt: clock.now(),
            id: createOpaqueId(clock.now().getTime()),
            revision: next.revision,
            summary: "Claimed guest contributions",
            tripId: next.id,
          }),
          guestIdentities: [claimed],
          guestSessions: sessions.map((session) => revokeGuestSession(session, clock.now())),
          participants: nextParticipants,
          trip: next,
        });
        await options.onCommitted?.({ revision: next.revision, tripId: next.id });
      }
      return claimed;
    },

    async createBooking(input: {
      actor?: Actor;
      components: ReadonlyArray<Partial<BookingComponent> & Pick<BookingComponent, never>>;
      confirmationCode?: string;
      expectedRevision?: number;
      idempotencyKey?: string;
      provider?: string;
      status?: Booking["status"];
      tripId: string;
      type: Booking["type"];
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "manageBookings" });
      const booking = createBooking({
        components: input.components.map((component, index) =>
          createBookingComponent({
            ...component,
            id: component.id ?? createOpaqueId(clock.now().getTime() + index),
          }),
        ),
        createdAt: clock.now(),
        createdByParticipantId: access.participant.id,
        id: createOpaqueId(clock.now().getTime()),
        tripId: access.trip.id,
        type: input.type,
        ...(input.confirmationCode === undefined
          ? {}
          : { confirmationCode: input.confirmationCode }),
        ...(input.provider === undefined ? {} : { provider: input.provider }),
        ...(input.status === undefined ? {} : { status: input.status }),
      });
      return mutate(
        access,
        "Added a booking",
        async (trip) => ({ payload: { bookings: [booking] }, result: { booking, trip } }),
        input.idempotencyKey,
      );
    },

    async createConstraint(input: {
      actor?: Actor;
      expectedRevision?: number;
      scope: "TRIP" | "PARTICIPANT";
      targetId?: string;
      tripId: string;
      type: string;
      user?: User;
      value: string;
    }) {
      const action = input.scope === "TRIP" ? "editOfficialPlan" : "editOwnProfile";
      const access = await requireAccess({ ...input, action });
      const constraint = createTravelConstraint({
        createdByParticipantId: access.participant.id,
        id: createOpaqueId(clock.now().getTime()),
        scope: input.scope,
        tripId: access.trip.id,
        type: input.type,
        value: input.value,
        ...(input.targetId === undefined ? {} : { targetId: input.targetId }),
      });
      return mutate(access, "Added a travel constraint", async () => ({
        payload: { constraints: [constraint] },
        result: constraint,
      }));
    },

    async createDay(input: {
      actor?: Actor;
      date?: string;
      expectedRevision?: number;
      title?: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const days = await workspace.listDays(access.trip.id);
      const day = createTripDay({
        id: createOpaqueId(clock.now().getTime()),
        ordinal: days.length + 1,
        tripId: access.trip.id,
        ...(input.date === undefined ? {} : { date: input.date }),
        ...(input.title === undefined ? {} : { title: input.title }),
      });
      return mutate(access, "Added a day", async (trip) => ({
        payload: { days: [day] },
        result: { day, trip },
      }));
    },

    async createDestination(input: {
      actor?: Actor;
      expectedRevision?: number;
      name: string;
      placeId?: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const destinations = await workspace.listDestinations(access.trip.id);
      const destination = createTripDestination({
        id: createOpaqueId(clock.now().getTime()),
        name: input.name,
        order: destinations.length + 1,
        tripId: access.trip.id,
        ...(input.placeId === undefined ? {} : { placeId: input.placeId }),
      });
      return mutate(access, "Added a destination", async (trip) => ({
        payload: { destinations: [destination] },
        result: { destination, trip },
      }));
    },

    async createItem(input: {
      actor?: Actor;
      dayId?: string;
      durationMinutes?: number;
      endTime?: string;
      expectedRevision?: number;
      flexibility?: Partial<FlexibilityProfile>;
      idempotencyKey?: string;
      notes?: string;
      placeCandidate?: PlaceCandidate;
      placeId?: string;
      scheduledDate?: string;
      startTime?: string;
      title: string;
      tripId: string;
      type: TripItemType;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const place = await resolvePlace(input.placeCandidate, input.placeId);
      const siblings = (await workspace.listItems(access.trip.id)).filter(
        (item) => item.dayId === input.dayId,
      );
      const item = createTripItem({
        createdAt: clock.now(),
        createdByParticipantId: access.participant.id,
        id: createOpaqueId(clock.now().getTime()),
        position: siblings.length,
        title: input.title,
        tripId: access.trip.id,
        type: input.type,
        ...(input.dayId === undefined ? {} : { dayId: input.dayId }),
        ...(input.durationMinutes === undefined ? {} : { durationMinutes: input.durationMinutes }),
        ...(input.endTime === undefined ? {} : { endTime: input.endTime }),
        ...(input.flexibility === undefined ? {} : { flexibility: input.flexibility }),
        ...(input.notes === undefined ? {} : { notes: input.notes }),
        ...(place === undefined ? {} : { placeId: place.id }),
        ...(input.scheduledDate === undefined ? {} : { scheduledDate: input.scheduledDate }),
        ...(input.startTime === undefined ? {} : { startTime: input.startTime }),
      });
      return mutate(
        access,
        `Added ${item.title}`,
        async (trip) => ({
          payload: { items: [item], ...(place ? { places: [place] } : {}) },
          result: { item, trip },
        }),
        input.idempotencyKey,
      );
    },

    async createIdea(input: {
      actor?: Actor;
      expectedRevision?: number;
      idempotencyKey?: string;
      notes?: string;
      title: string;
      tripId: string;
      type?: TripItemType;
      user?: User;
    }) {
      return this.createItem({
        ...input,
        type: input.type ?? "CUSTOM",
      });
    },

    async listIdeas(input: { actor?: Actor; tripId: string; user?: User }) {
      const loaded = await this.getTrip(input);
      return {
        ideas: loaded.items.filter(isIdeaItem),
        revision: loaded.trip.revision,
      };
    },

    async captureInbox(input: {
      actor?: Actor;
      expectedRevision?: number;
      text?: string;
      tripId: string;
      url?: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "contributeInbox" });
      const contentType = input.url?.trim() ? "URL" : "TEXT";
      const rawContent = contentType === "URL" ? (input.url ?? "") : (input.text ?? "");
      const entry = createInboxEntry({
        contentType,
        createdAt: clock.now(),
        createdByParticipantId: access.participant.id,
        id: createOpaqueId(clock.now().getTime()),
        rawContent,
        tripId: access.trip.id,
        ...(contentType === "URL" ? { sourceUrl: rawContent } : {}),
      });
      let recognized = entry;
      if (contentType === "URL") {
        const fetched = await fetchInboxSource(entry.sourceUrl ?? entry.rawContent);
        recognized = markInboxRecognized(
          entry,
          recognizeInboxCandidate({
            rawContent: entry.rawContent,
            ...(entry.sourceUrl === undefined ? {} : { sourceUrl: entry.sourceUrl }),
            ...(fetched.title === undefined ? {} : { title: fetched.title }),
            ...(fetched.excerpt === undefined ? {} : { excerpt: fetched.excerpt }),
            ...(fetched.extractionFailed === undefined
              ? {}
              : { extractionFailed: fetched.extractionFailed }),
          }),
          clock.now(),
        );
      } else {
        recognized = markInboxRecognized(
          entry,
          recognizeInboxCandidate({ rawContent: entry.rawContent }),
          clock.now(),
        );
      }
      return mutate(access, "Captured an Inbox entry", async () => ({
        payload: { inboxEntries: [recognized] },
        result: recognized,
      }));
    },

    async listInbox(input: { actor?: Actor; tripId: string; user?: User }) {
      await requireAccess({ ...input, action: "read" });
      return workspace.listInboxEntries(input.tripId);
    },

    async updateInboxCandidate(input: {
      actor?: Actor;
      bookingType?: InboxCandidate["bookingType"];
      entryId: string;
      expectedRevision?: number;
      itemType?: InboxCandidate["itemType"];
      kind?: InboxCandidate["kind"];
      notes?: string;
      title?: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "contributeInbox" });
      const entry = await workspace.findInboxEntry(access.trip.id, input.entryId);
      if (!entry) {
        throw new NotFoundError("That inbox capture was not found.");
      }
      if (
        entry.createdByParticipantId !== access.participant.id &&
        !canEditOfficial(access.participant)
      ) {
        throw new ForbiddenError();
      }
      const updated = updateInboxCandidate(
        entry,
        {
          ...(input.bookingType === undefined ? {} : { bookingType: input.bookingType }),
          ...(input.itemType === undefined ? {} : { itemType: input.itemType }),
          ...(input.kind === undefined ? {} : { kind: input.kind }),
          ...(input.notes === undefined ? {} : { notes: input.notes }),
          ...(input.title === undefined ? {} : { title: input.title }),
        },
        clock.now(),
      );
      return mutate(access, "Updated an Inbox candidate", async () => ({
        payload: { inboxEntries: [updated] },
        result: updated,
      }));
    },

    async dismissInbox(input: {
      actor?: Actor;
      entryId: string;
      expectedRevision?: number;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "contributeInbox" });
      const entry = await workspace.findInboxEntry(access.trip.id, input.entryId);
      if (!entry) {
        throw new NotFoundError("That inbox capture was not found.");
      }
      if (
        entry.createdByParticipantId !== access.participant.id &&
        !canEditOfficial(access.participant)
      ) {
        throw new ForbiddenError();
      }
      const dismissed = dismissInboxEntry(entry, clock.now());
      return mutate(access, "Dismissed an Inbox entry", async () => ({
        payload: { inboxEntries: [dismissed] },
        result: dismissed,
      }));
    },

    async acceptInbox(input: {
      actor?: Actor;
      dayId?: string;
      entryId: string;
      expectedRevision?: number;
      idempotencyKey?: string;
      target: InboxAcceptTarget;
      tripId: string;
      user?: User;
    }) {
      const action = input.target === "BOOKING" ? "manageBookings" : "editOfficialPlan";
      const access = await requireAccess({ ...input, action });
      const entry = await workspace.findInboxEntry(access.trip.id, input.entryId);
      if (!entry) {
        throw new NotFoundError("That inbox capture was not found.");
      }
      if (entry.status === "PROCESSED") {
        const booking = entry.processedIntoBookingId
          ? await workspace.findBooking(access.trip.id, entry.processedIntoBookingId)
          : undefined;
        const item = entry.processedIntoTripItemId
          ? await workspace.findItem(access.trip.id, entry.processedIntoTripItemId)
          : undefined;
        return {
          entry,
          revision: access.trip.revision,
          ...(booking === undefined ? {} : { booking }),
          ...(item === undefined ? {} : { item }),
        };
      }
      const candidate =
        entry.candidate ?? recognizeInboxCandidate({ rawContent: entry.rawContent });
      return mutate<{
        booking?: Booking;
        entry: InboxEntry;
        item?: TripItem;
        revision: number;
      }>(
        access,
        `Accepted inbox capture as ${input.target.toLowerCase()}`,
        async (trip) => {
          if (input.target === "BOOKING") {
            const booking = createBooking({
              components: [
                createBookingComponent({
                  id: createOpaqueId(clock.now().getTime() + 1),
                  type: "OTHER",
                }),
              ],
              createdAt: clock.now(),
              createdByParticipantId: access.participant.id,
              id: createOpaqueId(clock.now().getTime()),
              sourceReferenceId: entry.id,
              tripId: trip.id,
              type: candidate.bookingType ?? "OTHER",
              ...(entry.sourceUrl === undefined ? {} : { provider: entry.sourceUrl }),
            });
            const processed = markInboxProcessed(entry, { at: clock.now(), bookingId: booking.id });
            return {
              payload: { bookings: [booking], inboxEntries: [processed] },
              result: { booking, entry: processed, revision: trip.revision },
            };
          }
          const items = await workspace.listItems(trip.id);
          const siblings = items.filter((item) => item.dayId === input.dayId);
          const notes = [
            candidate.notes,
            entry.sourceUrl ? `Source: ${entry.sourceUrl}` : undefined,
          ]
            .filter((value): value is string => Boolean(value))
            .join("\n");
          const item = createTripItem({
            createdAt: clock.now(),
            createdByParticipantId: access.participant.id,
            id: createOpaqueId(clock.now().getTime()),
            position: siblings.length,
            title: candidate.title,
            tripId: trip.id,
            type: candidate.itemType ?? "CUSTOM",
            ...(input.target === "ITINERARY" && input.dayId ? { dayId: input.dayId } : {}),
            ...(notes.length > 0 ? { notes } : {}),
          });
          const processed = markInboxProcessed(entry, { at: clock.now(), tripItemId: item.id });
          return {
            payload: { inboxEntries: [processed], items: [item] },
            result: { entry: processed, item, revision: trip.revision },
          };
        },
        input.idempotencyKey,
      );
    },

    async getOverview(input: { actor?: Actor; tripId: string; user?: User }) {
      const loaded = await this.getTrip(input);
      return loaded.overview;
    },

    async getToday(input: { actor?: Actor; tripId: string; user?: User }) {
      const loaded = await this.getTrip(input);
      const presented = loaded.proposals.filter((proposal) => proposal.status === "PRESENTED");
      const weather = await observeWeather(loaded.places);
      return {
        ...projectToday({
          bookings: loaded.bookings,
          days: loaded.days,
          items: loaded.items.filter((item) => item.deletedAt === undefined),
          now: clock.now(),
          places: loaded.places,
          presentedProposals: presented,
          providersAvailable: {
            ambla: Boolean(options.ambla) && (await providerAllowed("ambla_quick")),
            location: false,
            maps: Boolean(options.places),
          },
          travelLegs: loaded.travelLegs,
          trip: loaded.trip,
        }),
        ...(weather === undefined ? {} : { weather }),
      };
    },

    async assessForegroundLocation(input: {
      accuracyMeters: number;
      actor?: Actor;
      latitude: number;
      longitude: number;
      observedAt?: Date;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "read" });
      const decision = locationLimiter.take(actorLimitKey(access.actor));
      if (!decision.allowed) {
        throw new RateLimitedError(
          "Location updates are paused. Try again in a minute.",
          decision.retryAfterSeconds,
        );
      }
      const today = await this.getToday(input);
      const next =
        today.next?.latitude !== undefined && today.next.longitude !== undefined
          ? {
              latitude: today.next.latitude,
              longitude: today.next.longitude,
              name: today.next.title,
            }
          : undefined;
      const context = createCurrentPositionContext({
        accuracyMeters: input.accuracyMeters,
        latitude: input.latitude,
        longitude: input.longitude,
        observedAt: input.observedAt ?? clock.now(),
      });
      const assessment = assessCurrentPosition(context, clock.now(), next ? { next } : undefined);
      return {
        derivedLabel: assessment.derivedLabel,
        mayInferDelay: assessment.mayInferDelay,
        persisted: false as const,
        usability: assessment.usability,
      };
    },

    async proposeDelay(input: {
      actor?: Actor;
      delayMinutes: number;
      tripId: string;
      user?: User;
    }) {
      const loaded = await this.getTrip(input);
      const today = await this.getToday(input);
      const ids = new Set(
        [
          today.next?.itemId,
          ...today.restOfDay
            .filter((entry) => !entry.reduced && !entry.skipped)
            .map((entry) => entry.id),
        ].filter((id): id is string => Boolean(id)),
      );
      const changeSet = buildDelayChangeSet({
        delayMinutes: input.delayMinutes,
        items: loaded.items.filter((item) => ids.has(item.id)),
      });
      return this.createProposal({
        changeSet,
        tripId: input.tripId,
        ...(input.actor === undefined ? {} : { actor: input.actor }),
        ...(input.user === undefined ? {} : { user: input.user }),
      });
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
        await workspace.applyMutation({
          change: createChangeRecord({
            actorParticipantId: owner.id,
            createdAt: now,
            id: createOpaqueId(now.getTime() + 3),
            revision: trip.revision,
            summary: "Created the trip",
            tripId,
          }),
          destinations: [
            createTripDestination({
              id: createOpaqueId(now.getTime() + 2),
              name: draft.destination,
              order: 1,
              tripId,
            }),
          ],
          notify: false,
          trip,
        });
      }
      return trip;
    },

    async createFirstGuestTrip(input: {
      displayName: string;
      draft: TripDraft;
      idempotencyKey: string;
      sessionToken: string;
    }) {
      const draft = createTripDraft(input.draft);
      const now = clock.now();
      const intentHash = hashSecret(input.idempotencyKey);
      const guestIdentity = createGuestIdentity({
        createdAt: now,
        displayName: input.displayName,
        id: createOpaqueId(now.getTime()),
      });
      const tripId = createOpaqueId(now.getTime() + 1);
      const owner = createTripParticipant({
        accessLevel: "EDIT",
        displayName: guestIdentity.displayName,
        guestIdentityId: guestIdentity.id,
        id: createOpaqueId(now.getTime() + 2),
        isOwner: true,
        joinedAt: now,
        tripId,
      });
      const trip: Trip = {
        ...openPrivateTrip({
          createdAt: now,
          defaultCurrency: draft.defaultCurrency,
          id: tripId,
          name: draft.name,
          ownerParticipantId: owner.id,
          ...(draft.endDate === undefined ? {} : { endDate: draft.endDate }),
          ...(draft.startDate === undefined ? {} : { startDate: draft.startDate }),
        }),
        creationOrigin: "GUEST",
        guestCreatedByIdentityId: guestIdentity.id,
      };
      const session = createGuestSession({
        createdAt: now,
        creationIntentHash: intentHash,
        guestIdentityId: guestIdentity.id,
        id: createOpaqueId(now.getTime() + 3),
        participantId: owner.id,
        tokenHash: hashSecret(input.sessionToken),
        tripId,
      });
      const destination = draft.destination
        ? createTripDestination({
            id: createOpaqueId(now.getTime() + 4),
            name: draft.destination,
            order: 1,
            tripId,
          })
        : undefined;
      const recoverySecret = generateSecretToken();
      const recoveryCredential = createGuestRecoveryCredential({
        guestIdentityId: guestIdentity.id,
        id: createOpaqueId(now.getTime() + 6),
        issuedAt: now,
        secretHash: hashSecret(recoverySecret),
      });
      const saved = await workspace.createFirstGuestTrip({
        change: createChangeRecord({
          actorParticipantId: owner.id,
          createdAt: now,
          id: createOpaqueId(now.getTime() + 5),
          revision: trip.revision,
          summary: "Created the trip as a guest",
          tripId,
        }),
        ...(destination ? { destination } : {}),
        guestIdentity,
        owner,
        recoveryCredential,
        session,
        trip,
      });
      if (saved.session.tokenHash !== hashSecret(input.sessionToken)) {
        throw new ConflictError("That guest Trip creation intent belongs to another browser.");
      }
      const recoveryToken =
        saved.recoveryCredential && saved.recoveryCredential.secretHash === hashSecret(recoverySecret)
          ? recoverySecret
          : undefined;
      return {
        ...saved,
        guestSessionToken: input.sessionToken,
        ...(recoveryToken ? { guestRecoveryToken: recoveryToken } : {}),
      };
    },

    async createGuestOwnedTrip(input: {
      actor: Extract<Actor, { kind: "guest" }>;
      draft: TripDraft;
    }) {
      const guest = await workspace.findGuestIdentity(input.actor.guestIdentityId);
      if (!guest) throw new NotFoundError("That GuestIdentity was not found.");
      const draft = createTripDraft(input.draft);
      const now = clock.now();
      const tripId = createOpaqueId(now.getTime());
      const owner = createTripParticipant({
        accessLevel: "EDIT",
        displayName: guest.displayName,
        guestIdentityId: guest.id,
        id: createOpaqueId(now.getTime() + 1),
        isOwner: true,
        joinedAt: now,
        tripId,
      });
      const trip: Trip = {
        ...openPrivateTrip({
          createdAt: now,
          defaultCurrency: draft.defaultCurrency,
          id: tripId,
          name: draft.name,
          ownerParticipantId: owner.id,
          ...(draft.endDate ? { endDate: draft.endDate } : {}),
          ...(draft.startDate ? { startDate: draft.startDate } : {}),
        }),
        creationOrigin: "GUEST",
        guestClaimable: true,
        guestCreatedByIdentityId: guest.id,
      };
      const destination = draft.destination
        ? createTripDestination({
            id: createOpaqueId(now.getTime() + 2),
            name: draft.destination,
            order: 1,
            tripId,
          })
        : undefined;
      await workspace.saveGuestOwnedTrip({
        change: createChangeRecord({
          actorParticipantId: owner.id,
          createdAt: now,
          id: createOpaqueId(now.getTime() + 3),
          revision: trip.revision,
          summary: "Created the trip as a guest",
          tripId,
        }),
        ...(destination ? { destination } : {}),
        owner,
        trip,
      });
      return trip;
    },

    async createShareLink(input: {
      actor?: Actor;
      expectedRevision?: number;
      expiresAt?: Date;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "manageSharing" });
      const token = generateSecretToken();
      const code = generateShareCode();
      const link = createTripShareLink({
        codeHash: hashSecret(normalizeShareCode(code)),
        createdAt: clock.now(),
        createdByParticipantId: access.participant.id,
        id: createOpaqueId(clock.now().getTime()),
        tokenHash: hashSecret(token),
        tripId: access.trip.id,
        ...(input.expiresAt === undefined ? {} : { expiresAt: input.expiresAt }),
      });
      await mutate(access, "Created a share link", async () => ({
        payload: { shareLinks: [link] },
        result: link,
      }));
      return { code, link, token };
    },

    async createTravelLeg(input: {
      actor?: Actor;
      destinationItemId: string;
      expectedRevision?: number;
      mode?: TravelMode;
      originItemId: string;
      originalCost?: { amount: string; currency: string };
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const items = await workspace.listItems(access.trip.id);
      const origin = items.find((item) => item.id === input.originItemId);
      const destination = items.find((item) => item.id === input.destinationItemId);
      if (!origin || !destination) {
        throw new NotFoundError("The itinerary item was not found.");
      }
      const base = createTravelLeg({
        createdByParticipantId: access.participant.id,
        destinationItemId: destination.id,
        id: createOpaqueId(clock.now().getTime()),
        originItemId: origin.id,
        tripId: access.trip.id,
        ...(input.mode === undefined ? {} : { mode: input.mode }),
        ...(origin.dayId === undefined ? {} : { startDayId: origin.dayId }),
        ...(destination.dayId === undefined ? {} : { endDayId: destination.dayId }),
      });
      const leg = input.originalCost
        ? attachOriginalCost(base, createMoney(input.originalCost))
        : base;
      return mutate(access, "Added travel between stops", async (trip) => ({
        payload: { travelLegs: [leg] },
        result: { travelLeg: leg, trip },
      }));
    },

    async estimateTravelLeg(input: {
      actor?: Actor;
      expectedRevision?: number;
      travelLegId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const legs = await workspace.listTravelLegs(access.trip.id);
      const current = legs.find((leg) => leg.id === input.travelLegId);
      if (!current) {
        throw new NotFoundError("The travel leg was not found.");
      }
      const items = await workspace.listItems(access.trip.id);
      const origin = items.find((item) => item.id === current.originItemId);
      const destination = items.find((item) => item.id === current.destinationItemId);
      const originPlace = origin?.placeId ? await workspace.findPlace(origin.placeId) : undefined;
      const destinationPlace = destination?.placeId
        ? await workspace.findPlace(destination.placeId)
        : undefined;
      let next = current;
      const canRoute =
        Boolean(options.routes) &&
        (await providerAllowed("routes")) &&
        originPlace?.latitude !== undefined &&
        originPlace.longitude !== undefined &&
        destinationPlace?.latitude !== undefined &&
        destinationPlace.longitude !== undefined;
      if (!canRoute) {
        next = dropLivePrecision(current);
      } else if (options.routes && originPlace && destinationPlace) {
        try {
          const estimate = await options.routes.compute({
            destination: {
              latitude: destinationPlace.latitude as number,
              longitude: destinationPlace.longitude as number,
            },
            origin: {
              latitude: originPlace.latitude as number,
              longitude: originPlace.longitude as number,
            },
          });
          next = applyRouteEstimate(current, estimate);
          if (next.originalCost && options.fx && (await providerAllowed("fx"))) {
            try {
              const quote = await options.fx.quote(
                next.originalCost.currency,
                access.trip.defaultCurrency,
              );
              next = attachFxQuote(next, {
                amount: convertAmount(next.originalCost.amount, quote.rate),
                currency: access.trip.defaultCurrency,
                observedAt: quote.observedAt,
                source: quote.source,
              });
            } catch (error) {
              if (!isProviderUnavailable(error)) {
                throw error;
              }
            }
          }
        } catch (error) {
          if (!isProviderUnavailable(error)) {
            throw error;
          }
          next = dropLivePrecision(current);
        }
      }
      return mutate(access, "Updated travel estimate", async (trip) => ({
        payload: { travelLegs: [next] },
        result: { travelLeg: next, trip },
      }));
    },

    async createRoadJourney(input: {
      actor?: Actor;
      activate?: boolean;
      destinationItemId: string;
      expectedRevision?: number;
      originItemId: string;
      plannedDeparture?: string;
      profile?: Partial<Omit<RoadJourneyProfile, "travelLegId" | "vehicleContext">> & {
        vehicleContext?: RoadJourneyProfile["vehicleContext"];
      };
      stops?: ReadonlyArray<{ itemId: string; purposes?: readonly RouteStopPurpose[] }>;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const items = await workspace.listItems(access.trip.id);
      const origin = items.find((item) => item.id === input.originItemId);
      const destination = items.find((item) => item.id === input.destinationItemId);
      if (!origin || !destination) {
        throw new NotFoundError("The itinerary item was not found.");
      }
      const existingLegs = await workspace.listTravelLegs(access.trip.id);
      const reused = existingLegs.find(
        (entry) =>
          entry.originItemId === origin.id &&
          entry.destinationItemId === destination.id &&
          entry.mode === "CAR" &&
          entry.state !== "CANCELLED",
      );
      const now = clock.now();
      let travelLeg = reused
        ? reused
        : createTravelLeg({
            createdByParticipantId: access.participant.id,
            destinationItemId: destination.id,
            id: createOpaqueId(now.getTime()),
            mode: "CAR",
            originItemId: origin.id,
            tripId: access.trip.id,
            ...(input.plannedDeparture === undefined
              ? origin.startTime === undefined
                ? {}
                : { plannedDeparture: origin.startTime }
              : { plannedDeparture: input.plannedDeparture }),
            ...(origin.dayId === undefined ? {} : { startDayId: origin.dayId }),
            ...(destination.dayId === undefined ? {} : { endDayId: destination.dayId }),
          });
      const profile = createRoadJourneyProfile({
        travelLegId: travelLeg.id,
        ...(input.profile?.detourTolerance === undefined
          ? {}
          : { detourTolerance: input.profile.detourTolerance }),
        ...(input.profile?.interestingStopsPreference === undefined
          ? {}
          : { interestingStopsPreference: input.profile.interestingStopsPreference }),
        ...(input.profile?.nightDrivingPreference === undefined
          ? {}
          : { nightDrivingPreference: input.profile.nightDrivingPreference }),
        ...(input.profile?.stopPreference === undefined
          ? {}
          : { stopPreference: input.profile.stopPreference }),
        ...(input.profile?.vehicleContext === undefined
          ? {}
          : { vehicleContext: input.profile.vehicleContext }),
      });
      const planId = createOpaqueId(now.getTime() + 1);
      const viaItems = (input.stops ?? [])
        .map((entry) => ({
          item: items.find((item) => item.id === entry.itemId),
          purposes: entry.purposes,
        }))
        .filter(
          (
            entry,
          ): entry is { item: NonNullable<typeof entry.item>; purposes: typeof entry.purposes } =>
            Boolean(entry.item),
        );
      const originPlace = origin.placeId ? await workspace.findPlace(origin.placeId) : undefined;
      const destinationPlace = destination.placeId
        ? await workspace.findPlace(destination.placeId)
        : undefined;
      let drivingDurationSeconds: number | undefined;
      let distanceMeters: number | undefined;
      let routeGeometryReference: string | undefined;
      let source = "MANUAL";
      const canRoute =
        Boolean(options.routes) &&
        (await providerAllowed("routes")) &&
        originPlace?.latitude !== undefined &&
        originPlace.longitude !== undefined &&
        destinationPlace?.latitude !== undefined &&
        destinationPlace.longitude !== undefined;
      if (canRoute && options.routes && originPlace && destinationPlace) {
        try {
          const estimate = await options.routes.compute({
            destination: {
              latitude: destinationPlace.latitude as number,
              longitude: destinationPlace.longitude as number,
            },
            origin: {
              latitude: originPlace.latitude as number,
              longitude: originPlace.longitude as number,
            },
          });
          travelLeg = applyRouteEstimate(travelLeg, estimate);
          drivingDurationSeconds = estimate.durationSeconds;
          distanceMeters = estimate.distanceMeters;
          routeGeometryReference = estimate.routeGeometryReference;
          source = estimate.source.provider;
        } catch (error) {
          if (!isProviderUnavailable(error)) {
            throw error;
          }
        }
      }
      const plan = createRoutePlan({
        createdAt: now,
        id: planId,
        source,
        travelLegId: travelLeg.id,
        version: 1,
        ...(distanceMeters === undefined ? {} : { distanceMeters }),
        ...(routeGeometryReference === undefined ? {} : { routeGeometryReference }),
        ...(drivingDurationSeconds === undefined ? {} : { drivingDurationSeconds }),
        ...(travelLeg.plannedDeparture === undefined
          ? {}
          : { estimatedDeparture: travelLeg.plannedDeparture }),
        ...(drivingDurationSeconds === undefined
          ? {}
          : {
              estimatedJourneyDurationSeconds:
                drivingDurationSeconds +
                viaItems.reduce(
                  (total, entry) => total + (entry.item.durationMinutes ?? 15) * 60,
                  0,
                ),
            }),
      });
      const stops = [
        createRouteStop({
          id: createOpaqueId(now.getTime() + 2),
          position: 0,
          routePlanId: plan.id,
          title: origin.title,
          travelLegId: travelLeg.id,
          ...(origin.placeId === undefined ? {} : { placeId: origin.placeId }),
          ...(origin.startTime === undefined ? {} : { plannedWindow: origin.startTime }),
          flexibilityProfile: origin.flexibility,
        }),
        ...viaItems.map((entry, index) =>
          createRouteStop({
            id: createOpaqueId(now.getTime() + 3 + index),
            position: index + 1,
            purposes: entry.purposes ?? ["CUSTOM"],
            routePlanId: plan.id,
            title: entry.item.title,
            travelLegId: travelLeg.id,
            ...(entry.item.placeId === undefined ? {} : { placeId: entry.item.placeId }),
            ...(entry.item.startTime === undefined ? {} : { plannedWindow: entry.item.startTime }),
            ...(entry.item.durationMinutes === undefined
              ? {}
              : { plannedDurationMinutes: entry.item.durationMinutes }),
            flexibilityProfile: entry.item.flexibility,
          }),
        ),
        createRouteStop({
          id: createOpaqueId(now.getTime() + 20),
          position: viaItems.length + 1,
          routePlanId: plan.id,
          title: destination.title,
          travelLegId: travelLeg.id,
          ...(destination.placeId === undefined ? {} : { placeId: destination.placeId }),
          ...(destination.startTime === undefined ? {} : { plannedWindow: destination.startTime }),
          flexibilityProfile: destination.flexibility,
        }),
      ];
      if (input.activate) {
        if (travelLeg.state === "PLANNING") {
          travelLeg = transitionTravelLegState(travelLeg, "READY");
        }
        if (travelLeg.state === "READY") {
          travelLeg = transitionTravelLegState(travelLeg, "ACTIVE");
        }
      }
      return mutate(access, "Created a road journey", async () => ({
        payload: {
          roadJourneyProfiles: [profile],
          routePlans: [plan],
          routeStops: stops,
          travelLegs: [travelLeg],
        },
        result: projectJourney({
          destinationTitle: destination.title,
          originTitle: origin.title,
          plan,
          profile,
          providersAvailable: { routes: Boolean(options.routes) && canRoute },
          stops,
          travelLeg,
        }),
      }));
    },

    async getJourney(input: { actor?: Actor; travelLegId?: string; tripId: string; user?: User }) {
      await requireAccess({ ...input, action: "read" });
      return loadJourney(input.tripId, input.travelLegId);
    },

    async updateRoadJourneyProfile(input: {
      actor?: Actor;
      expectedRevision?: number;
      profile: Partial<Omit<RoadJourneyProfile, "travelLegId" | "vehicleContext">> & {
        vehicleContext?: Partial<RoadJourneyProfile["vehicleContext"]>;
      };
      travelLegId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const journey = await loadJourney(access.trip.id, input.travelLegId);
      const profile = createRoadJourneyProfile({
        detourTolerance: input.profile.detourTolerance ?? journey.profile.detourTolerance,
        driverParticipantIds: journey.profile.driverParticipantIds,
        interestingStopsPreference:
          input.profile.interestingStopsPreference ?? journey.profile.interestingStopsPreference,
        nightDrivingPreference:
          input.profile.nightDrivingPreference ?? journey.profile.nightDrivingPreference,
        stopPreference: input.profile.stopPreference ?? journey.profile.stopPreference,
        travelLegId: journey.travelLegId,
        vehicleContext: {
          ...journey.profile.vehicleContext,
          ...input.profile.vehicleContext,
        },
      });
      return mutate(access, "Updated journey preferences", async () => ({
        payload: { roadJourneyProfiles: [profile] },
        result: { ...journey, profile },
      }));
    },

    async activateRoadJourney(input: {
      actor?: Actor;
      expectedRevision?: number;
      travelLegId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const legs = await workspace.listTravelLegs(access.trip.id);
      const current = legs.find((leg) => leg.id === input.travelLegId);
      if (!current) {
        throw new NotFoundError("The travel leg was not found.");
      }
      let next = current;
      if (next.state === "PLANNING") {
        next = transitionTravelLegState(next, "READY");
      }
      if (next.state === "READY") {
        next = transitionTravelLegState(next, "ACTIVE");
      }
      await mutate(access, "Activated the road journey", async () => ({
        payload: { travelLegs: [next] },
        result: next,
      }));
      return loadJourney(access.trip.id, next.id);
    },

    async replanRoadJourney(input: {
      actor?: Actor;
      expectedRevision?: number;
      travelLegId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const journey = await loadJourney(access.trip.id, input.travelLegId);
      const plans = await workspace.listRoutePlans(access.trip.id);
      const current = selectActiveRoutePlan(
        plans.filter((plan) => plan.travelLegId === journey.travelLegId),
      );
      if (!current) {
        throw new NotFoundError("The route plan was not found.");
      }
      const origin = journey.stops[0];
      const destination = journey.stops[journey.stops.length - 1];
      const originPlace = origin?.placeId ? await workspace.findPlace(origin.placeId) : undefined;
      const destinationPlace = destination?.placeId
        ? await workspace.findPlace(destination.placeId)
        : undefined;
      const canRoute =
        Boolean(options.routes) &&
        (await providerAllowed("routes")) &&
        originPlace?.latitude !== undefined &&
        originPlace.longitude !== undefined &&
        destinationPlace?.latitude !== undefined &&
        destinationPlace.longitude !== undefined;
      if (!canRoute || !options.routes || !originPlace || !destinationPlace) {
        return { ...journey, degraded: true, providersAvailable: { routes: false } };
      }
      try {
        const estimate = await options.routes.compute({
          destination: {
            latitude: destinationPlace.latitude as number,
            longitude: destinationPlace.longitude as number,
          },
          origin: {
            latitude: originPlace.latitude as number,
            longitude: originPlace.longitude as number,
          },
        });
        const now = clock.now();
        const { next, previous } = replanRoutePlan({
          createdAt: now,
          current,
          distanceMeters: estimate.distanceMeters,
          drivingDurationSeconds: estimate.durationSeconds,
          id: createOpaqueId(now.getTime()),
          ...(estimate.routeGeometryReference === undefined
            ? {}
            : { routeGeometryReference: estimate.routeGeometryReference }),
          source: estimate.source.provider,
        });
        const copied = copyStopsToPlan(journey.stops, next.id).map((stop, index) => ({
          ...stop,
          id: createOpaqueId(now.getTime() + index + 1),
        }));
        await mutate(access, "Replanned the road journey", async () => ({
          payload: { routePlans: [previous, next], routeStops: copied },
          result: next,
        }));
        return loadJourney(access.trip.id, journey.travelLegId);
      } catch (error) {
        if (!isProviderUnavailable(error)) {
          throw error;
        }
        return { ...journey, degraded: true, providersAvailable: { routes: false } };
      }
    },

    async listSmartStops(input: {
      actor?: Actor;
      needs?: readonly RouteStopPurpose[];
      travelLegId: string;
      tripId: string;
      user?: User;
    }) {
      await requireAccess({ ...input, action: "read" });
      const journey = await loadJourney(input.tripId, input.travelLegId);
      const activePlan = (await workspace.listRoutePlans(input.tripId)).find(
        (plan) => plan.id === journey.activePlanId,
      );
      const searchAlongRoute = options.places?.searchAlongRoute;
      if (!searchAlongRoute || !(await providerAllowed("smart_stop_search"))) {
        return {
          candidates: [],
          degraded: true,
          detail: "Stop search along the route is unavailable. Add a stop by name.",
          journey,
        };
      }
      const origin = journey.stops[0];
      const destination = journey.stops[journey.stops.length - 1];
      const originPlace = origin?.placeId ? await workspace.findPlace(origin.placeId) : undefined;
      const destinationPlace = destination?.placeId
        ? await workspace.findPlace(destination.placeId)
        : undefined;
      if (
        originPlace?.latitude === undefined ||
        originPlace.longitude === undefined ||
        destinationPlace?.latitude === undefined ||
        destinationPlace.longitude === undefined ||
        !activePlan?.routeGeometryReference ||
        activePlan.drivingDurationSeconds === undefined
      ) {
        return {
          candidates: [],
          degraded: true,
          detail: "Stop search along the route is unavailable. Add a stop by name.",
          journey,
        };
      }
      try {
        const found = await searchAlongRoute({
          categories: input.needs ?? ["COFFEE"],
          destination: {
            latitude: destinationPlace.latitude,
            longitude: destinationPlace.longitude,
          },
          encodedPolyline: activePlan.routeGeometryReference,
          origin: { latitude: originPlace.latitude, longitude: originPlace.longitude },
          routeDurationMinutes: Math.round(activePlan.drivingDurationSeconds / 60),
        });
        const candidates = rankSmartStops({
          candidates: found.map((candidate) => ({
            categories: purposesFromCategory(candidate.category),
            closed: candidate.closed ?? false,
            detourMinutes: candidate.detourMinutes,
            explanation: `${candidate.name} ~${candidate.minutesAhead} min ahead.`,
            id: candidate.externalId,
            minutesAhead: candidate.minutesAhead,
            name: candidate.name,
          })),
          detourTolerance: journey.profile.detourTolerance,
          ...(input.needs === undefined ? {} : { combineNeeds: input.needs }),
        });
        if (
          (await providerAllowed("smart_stop_enrichment")) &&
          options.places?.enrich &&
          candidates.length > 0
        ) {
          const enriched = await Promise.all(
            candidates.slice(0, 3).map(async (candidate) => {
              const extra = await options.places?.enrich?.(candidate.id);
              if (!extra) {
                return candidate;
              }
              return {
                ...candidate,
                ...(extra.closed === undefined ? {} : { closed: extra.closed }),
                ...(extra.priceLevel === undefined ? {} : { priceLevel: extra.priceLevel }),
                ...(extra.rating === undefined ? {} : { rating: extra.rating }),
              };
            }),
          );
          return { candidates: [...enriched, ...candidates.slice(3)], degraded: false, journey };
        }
        return { candidates, degraded: false, journey };
      } catch (error) {
        if (!isProviderUnavailable(error)) {
          throw error;
        }
        return {
          candidates: [],
          degraded: true,
          detail: "Stop search along the route is unavailable. Add a stop by name.",
          journey,
        };
      }
    },

    async previewSmartStop(input: {
      actor?: Actor;
      candidateId: string;
      travelLegId: string;
      tripId: string;
      user?: User;
    }) {
      await requireAccess({ ...input, action: "read" });
      const listed = await this.listSmartStops(input);
      const candidate = listed.candidates.find((entry) => entry.id === input.candidateId);
      if (!candidate) {
        throw new NotFoundError("That stop candidate is no longer available.");
      }
      return {
        diff: smartStopImpact({
          candidate,
          ...(listed.journey.anchor?.timeLabel === undefined
            ? {}
            : { currentArrival: listed.journey.anchor.timeLabel }),
        }),
        journey: listed.journey,
      };
    },

    async acceptSmartStop(input: {
      actor?: Actor;
      candidateId: string;
      expectedRevision?: number;
      travelLegId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const listed = await this.listSmartStops(input);
      const candidate = listed.candidates.find((entry) => entry.id === input.candidateId);
      if (!candidate) {
        throw new NotFoundError("That stop candidate is no longer available.");
      }
      const journey = listed.journey;
      const plans = await workspace.listRoutePlans(access.trip.id);
      const current = selectActiveRoutePlan(
        plans.filter((plan) => plan.travelLegId === journey.travelLegId),
      );
      if (!current) {
        throw new NotFoundError("The route plan was not found.");
      }
      const origin = journey.stops[0];
      const destination = journey.stops[journey.stops.length - 1];
      const originPlace = origin?.placeId ? await workspace.findPlace(origin.placeId) : undefined;
      const destinationPlace = destination?.placeId
        ? await workspace.findPlace(destination.placeId)
        : undefined;
      const canRoute =
        Boolean(options.routes) &&
        (await providerAllowed("routes")) &&
        originPlace?.latitude !== undefined &&
        originPlace.longitude !== undefined &&
        destinationPlace?.latitude !== undefined &&
        destinationPlace.longitude !== undefined;
      if (!canRoute || !options.routes || !originPlace || !destinationPlace) {
        return { ...journey, degraded: true, providersAvailable: { routes: false } };
      }
      try {
        const estimate = await options.routes.compute({
          destination: {
            latitude: destinationPlace.latitude as number,
            longitude: destinationPlace.longitude as number,
          },
          origin: {
            latitude: originPlace.latitude as number,
            longitude: originPlace.longitude as number,
          },
        });
        const now = clock.now();
        const { next, previous } = replanRoutePlan({
          createdAt: now,
          current,
          distanceMeters: estimate.distanceMeters,
          drivingDurationSeconds: estimate.durationSeconds + candidate.detourMinutes * 60,
          id: createOpaqueId(now.getTime()),
          ...(estimate.routeGeometryReference === undefined
            ? {}
            : { routeGeometryReference: estimate.routeGeometryReference }),
          source: estimate.source.provider,
        });
        const copied = copyStopsToPlan(journey.stops, next.id).map((stop, index) => ({
          ...stop,
          id: createOpaqueId(now.getTime() + index + 1),
        }));
        const inserted = createRouteStop({
          id: createOpaqueId(now.getTime() + 40),
          position: Math.max(1, copied.length - 1),
          purposes: candidate.categories,
          routePlanId: next.id,
          state: "PLANNED",
          title: candidate.name,
          travelLegId: journey.travelLegId,
        });
        const reindexed = [
          ...copied.filter((stop) => stop.position === 0),
          inserted,
          ...copied
            .filter((stop) => stop.position > 0)
            .map((stop) => ({ ...stop, position: stop.position + 1 })),
        ];
        await mutate(access, `Added ${candidate.name} to the journey`, async () => ({
          payload: { routePlans: [previous, next], routeStops: reindexed },
          result: next,
        }));
        return loadJourney(access.trip.id, journey.travelLegId);
      } catch (error) {
        if (!isProviderUnavailable(error)) {
          throw error;
        }
        return { ...journey, degraded: true, providersAvailable: { routes: false } };
      }
    },

    async deleteItem(input: {
      actor?: Actor;
      expectedRevision?: number;
      itemId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const item = await workspace.findItem(access.trip.id, input.itemId);
      if (!item || item.deletedAt) {
        throw new NotFoundError("The itinerary item was not found.");
      }
      const nextItem = deleteTripItem(item, clock.now());
      return mutate(access, "Removed an itinerary item", async (trip) => ({
        payload: { items: [nextItem] },
        result: { trip },
      }));
    },

    async getCollaboration(input: { actor?: Actor; tripId: string; user?: User }) {
      await requireAccess({ ...input, action: "read" });
      return collaborationView(input.tripId);
    },

    async getHistory(input: { actor?: Actor; tripId: string; user?: User }) {
      await requireAccess({ ...input, action: "read" });
      return workspace.listChangeRecords(input.tripId);
    },

    async searchPlaces(input: { actor?: Actor; query: string; tripId: string; user?: User }) {
      await requireAccess({ ...input, action: "read" });
      if (!options.places || !(await providerAllowed("places_search"))) {
        return {
          candidates: [],
          degraded: true,
          detail: PROVIDER_FALLBACKS.places,
        };
      }
      try {
        const candidates = await options.places.searchText(input.query);
        await recordProviderSpend({
          capability: "places_search",
          provider: "GOOGLE_PLACES",
          success: true,
          tripId: input.tripId,
        });
        return { candidates, degraded: false };
      } catch (error) {
        if (isProviderUnavailable(error)) {
          return {
            candidates: [],
            degraded: true,
            detail: error instanceof Error ? error.message : PROVIDER_FALLBACKS.places,
          };
        }
        throw error;
      }
    },

    async getTimeline(input: { actor?: Actor; tripId: string; user?: User }) {
      await requireAccess({ ...input, action: "read" });
      const [days, destinations, items, travelLegs] = await Promise.all([
        workspace.listDays(input.tripId),
        workspace.listDestinations(input.tripId),
        workspace.listItems(input.tripId),
        workspace.listTravelLegs(input.tripId),
      ]);
      return projectTimeline({ days, destinations, items, travelLegs });
    },

    async getTrip(input: { actor?: Actor; tripId: string; user?: User }) {
      const access = await requireAccess({ ...input, action: "read" });
      const [days, destinations, items, bookings, collaboration, travelLegs, inbox, proposals] =
        await Promise.all([
          workspace.listDays(input.tripId),
          workspace.listDestinations(input.tripId),
          workspace.listItems(input.tripId),
          workspace.listBookings(input.tripId),
          collaborationView(input.tripId),
          workspace.listTravelLegs(input.tripId),
          workspace.listInboxEntries(input.tripId),
          workspace.listProposals(input.tripId),
        ]);
      const visibleItems = items.filter((item) => item.deletedAt === undefined);
      const mismatches = bookings.flatMap((booking) =>
        visibleItems
          .map((item) => detectBookingMismatch({ booking, item }))
          .filter((mismatch): mismatch is NonNullable<typeof mismatch> => Boolean(mismatch)),
      );
      const placeIds = [
        ...new Set(visibleItems.flatMap((item) => (item.placeId ? [item.placeId] : []))),
      ];
      const places = await workspace.listPlaces(placeIds);
      return {
        ...access,
        bookings,
        days,
        destinations,
        inbox,
        items,
        mismatches,
        overview: projectTripOverview({
          bookings,
          days,
          destinations,
          inbox,
          items: visibleItems,
          mismatches,
          participants: collaboration.participants,
          presentedProposalCount: proposals.filter((proposal) => proposal.status === "PRESENTED")
            .length,
          today: civilDateUtc(clock.now()),
          trip: access.trip,
        }),
        permissions: permissionsFor(access.participant),
        phase: deriveTripPhase(access.trip, civilDateUtc(clock.now())),
        places,
        proposals,
        timeline: projectTimeline({ days, destinations, items, travelLegs }),
        travelLegs,
        ...collaboration,
      };
    },

    async home(input: { actor?: Actor; user?: User }) {
      const listed = await listTripSummaries(resolveActor(input));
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

    async joinTrip(input: {
      actor?: Actor;
      code?: string;
      displayName?: string;
      ip: string;
      token?: string;
    }) {
      const decision = joinLimiter.take(input.ip);
      if (!decision.allowed) {
        throw new RateLimitedError(
          "Too many join attempts. Try again later.",
          decision.retryAfterSeconds,
        );
      }
      const link = input.token
        ? await workspace.findShareByTokenHash(hashSecret(input.token))
        : input.code
          ? await workspace.findShareByCodeHash(hashSecret(normalizeShareCode(input.code)))
          : undefined;
      if (!link) {
        options.onInvitationAcceptance?.({
          actorKind: input.actor?.kind ?? "visitor",
          outcome: "invalid",
        });
        throw new ForbiddenError("This share code isn't valid.");
      }
      const linkState = shareLinkState(link, clock.now());
      if (linkState === "REVOKED") {
        options.onInvitationAcceptance?.({
          actorKind: input.actor?.kind ?? "visitor",
          outcome: "revoked",
        });
        throw new ForbiddenError("This invite was turned off by the trip owner.");
      }
      if (linkState === "EXPIRED") {
        options.onInvitationAcceptance?.({
          actorKind: input.actor?.kind ?? "visitor",
          outcome: "expired",
        });
        throw new ForbiddenError("This invite has expired.");
      }
      const trip = await workspace.findTrip(link.tripId);
      if (!trip) {
        throw new NotFoundError();
      }
      const guestCreatedTrip = trip.creationOrigin === "GUEST";
      const quotaConsumed = (await workspace.listInvitationAcceptances(trip.id)).some(
        (acceptance) => acceptance.quotaScoped,
      );
      if (input.actor?.kind === "user") {
        const existing = await workspace.findParticipantByUser(trip.id, input.actor.user.id);
        const decision = evaluateInvitationAcceptance({
          ...(existing ? { existingParticipantState: existing.state } : {}),
          guestCreatedTrip,
          quotaConsumed,
        });
        if (decision === "REUSE_PARTICIPANT" && existing) {
          options.onInvitationAcceptance?.({ actorKind: "user", outcome: "reused" });
          return {
            guestSessionToken: undefined,
            outcome: "reused" as const,
            participant: existing,
            trip,
          };
        }
        if (decision === "DENY_INACTIVE")
          throw new ConflictError("This traveler no longer has active access.");
        if (decision === "DENY_CAPACITY") throw guestInviteCapacityError("user");
        const participant = createTripParticipant({
          accessLevel: link.accessLevel,
          displayName: input.displayName?.trim() || input.actor.user.displayName,
          id: createOpaqueId(clock.now().getTime()),
          joinedAt: clock.now(),
          tripId: trip.id,
          userId: input.actor.user.id,
        });
        const next = bumpTripRevision(trip, clock.now());
        await applyInvitationMutation({
          change: createChangeRecord({
            actorParticipantId: participant.id,
            createdAt: clock.now(),
            id: createOpaqueId(clock.now().getTime() + 1),
            revision: next.revision,
            summary: "Joined the trip",
            tripId: next.id,
          }),
          invitationAcceptances: [
            {
              acceptedAt: clock.now(),
              id: createOpaqueId(clock.now().getTime() + 2),
              participantId: participant.id,
              quotaScoped: trip.creationOrigin === "GUEST",
              shareLinkId: link.id,
              tripId: trip.id,
            },
          ],
          participants: [participant],
          trip: next,
        }, link, trip.creationOrigin === "GUEST", "user");
        await options.onCommitted?.({ revision: next.revision, tripId: next.id });
        options.onInvitationAcceptance?.({ actorKind: "user", outcome: "created" });
        return { outcome: "created" as const, participant, trip: next };
      }
      if (input.actor?.kind === "guest") {
        const existing = await workspace.findParticipantByGuest(
          trip.id,
          input.actor.guestIdentityId,
        );
        const decision = evaluateInvitationAcceptance({
          ...(existing ? { existingParticipantState: existing.state } : {}),
          guestCreatedTrip,
          quotaConsumed,
        });
        if (decision === "REUSE_PARTICIPANT" && existing) {
          options.onInvitationAcceptance?.({ actorKind: "guest", outcome: "reused" });
          return {
            guestSessionToken: undefined,
            outcome: "reused" as const,
            participant: existing,
            trip,
          };
        }
        if (decision === "DENY_INACTIVE")
          throw new ConflictError("This traveler no longer has active access.");
      }
      if (guestCreatedTrip && quotaConsumed) {
        throw guestInviteCapacityError(input.actor?.kind ?? "visitor");
      }
      const nickname = input.displayName?.trim();
      if (!nickname) {
        throw new ForbiddenError("Choose a nickname to join.");
      }
      const guest =
        input.actor?.kind === "guest"
          ? await workspace.findGuestIdentity(input.actor.guestIdentityId)
          : createGuestIdentity({
              createdAt: clock.now(),
              displayName: nickname,
              id: createOpaqueId(clock.now().getTime()),
            });
      if (!guest) throw new NotFoundError("That GuestIdentity was not found.");
      const participant = createTripParticipant({
        accessLevel: link.accessLevel,
        displayName: nickname,
        guestIdentityId: guest.id,
        id: createOpaqueId(clock.now().getTime() + 1),
        joinedAt: clock.now(),
        tripId: trip.id,
      });
      const rawSession = input.actor?.kind === "guest" ? undefined : generateSecretToken();
      const session = rawSession
        ? createGuestSession({
            createdAt: clock.now(),
            guestIdentityId: guest.id,
            id: createOpaqueId(clock.now().getTime() + 2),
            participantId: participant.id,
            tokenHash: hashSecret(rawSession),
            tripId: trip.id,
          })
        : undefined;
      const next = bumpTripRevision(trip, clock.now());
      await applyInvitationMutation({
        change: createChangeRecord({
          actorParticipantId: participant.id,
          createdAt: clock.now(),
          id: createOpaqueId(clock.now().getTime() + 3),
          revision: next.revision,
          summary: "Joined the trip as a guest",
          tripId: next.id,
        }),
        ...(input.actor?.kind === "guest" ? {} : { guestIdentities: [guest] }),
        ...(session ? { guestSessions: [session] } : {}),
        invitationAcceptances: [
          {
            acceptedAt: clock.now(),
            id: createOpaqueId(clock.now().getTime() + 4),
            participantId: participant.id,
            quotaScoped: trip.creationOrigin === "GUEST",
            shareLinkId: link.id,
            tripId: trip.id,
          },
        ],
        participants: [participant],
        trip: next,
      }, link, trip.creationOrigin === "GUEST", input.actor?.kind ?? "visitor");
      await options.onCommitted?.({ revision: next.revision, tripId: next.id });
      options.onInvitationAcceptance?.({
        actorKind: input.actor?.kind ?? "visitor",
        outcome: "created",
      });
      return {
        ...(rawSession ? { guestSessionToken: rawSession } : {}),
        outcome: "created" as const,
        participant,
        trip: next,
      };
    },

    async leave(input: { actor?: Actor; expectedRevision?: number; tripId: string; user?: User }) {
      const access = await requireAccess({ ...input, action: "read" });
      const participants = leaveTrip(
        await workspace.listParticipants(access.trip.id),
        access.participant.id,
        clock.now(),
      );
      return mutate(access, "Left the trip", async (trip) => ({
        payload: { participants },
        result: trip,
      }));
    },

    async listBookings(input: { actor?: Actor; tripId: string; user?: User }) {
      await requireAccess({ ...input, action: "read" });
      const [bookings, items] = await Promise.all([
        workspace.listBookings(input.tripId),
        workspace.listItems(input.tripId),
      ]);
      return {
        bookings,
        mismatches: bookings.flatMap((booking) => {
          const linked = items.find((item) =>
            booking.components.some((component) => component.tripItemId === item.id),
          );
          return linked ? [detectBookingMismatch({ booking, item: linked })].filter(Boolean) : [];
        }),
        signals: bookings.flatMap((booking) => {
          const linkedItem = items.find((item) =>
            booking.components.some((component) => component.tripItemId === item.id),
          );
          if (!linkedItem) {
            return [];
          }
          return bookingConfirmedButFlexible(booking, linkedItem.flexibility)
            ? [
                {
                  bookingId: booking.id,
                  detail: "This confirmed booking still has flexible plan dimensions.",
                },
              ]
            : [];
        }),
      };
    },

    async listShareLinks(input: { actor?: Actor; tripId: string; user?: User }) {
      await requireAccess({ ...input, action: "manageSharing" });
      return workspace.listShareLinks(input.tripId);
    },

    async listTrips(input: { actor?: Actor; user?: User }) {
      return listTripSummaries(resolveActor(input));
    },

    async moveItem(input: {
      actor?: Actor;
      dayId?: string | null;
      direction?: "down" | "up";
      expectedRevision?: number;
      itemId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const items = await workspace.listItems(access.trip.id);
      const item = items.find(
        (entry) => entry.id === input.itemId && entry.deletedAt === undefined,
      );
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
      return mutate(access, "Reordered the itinerary", async (trip) => ({
        payload: { items: reordered },
        result: { item: moved, trip },
      }));
    },

    async removeParticipant(input: {
      actor?: Actor;
      expectedRevision?: number;
      participantId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "manageParticipants" });
      const participants = removeParticipant(
        await workspace.listParticipants(access.trip.id),
        input.participantId,
        clock.now(),
      );
      return mutate(access, "Removed a traveler", async () => ({
        payload: { participants },
        result: participants,
      }));
    },

    async resolveGuestSession(
      token: string,
    ): Promise<
      | { ok: true; actor: Actor; participant: TripParticipant; session: GuestSession }
      | { ok: false }
    > {
      const session = await workspace.findGuestSessionByTokenHash(hashSecret(token));
      if (!session || !isActiveGuestSession(session, clock.now())) {
        return { ok: false };
      }
      const participant = (await workspace.listParticipants(session.tripId)).find(
        (entry) => entry.id === session.participantId,
      );
      if (!participant || participant.state !== "ACTIVE") {
        return { ok: false };
      }
      const touched = touchGuestSession(session, clock.now());
      if (touched !== session) {
        await workspace.saveGuestSession(touched);
      }
      return {
        actor: { guestIdentityId: session.guestIdentityId, kind: "guest" },
        ok: true,
        participant,
        session: touched,
      };
    },

    /**
     * Explicit upgrade-only proof lookup. Unlike ordinary ActorContext resolution, a revoked
     * session remains a valid possession proof for replaying its already-committed upgrade; the
     * IdentityUpgrade transaction remains authoritative about whether any mutation is allowed.
     */
    async resolveGuestUpgradeProof(
      token: string,
    ): Promise<{ guestIdentityId: string; sessionId: string } | undefined> {
      const session = await workspace.findGuestSessionByTokenHash(hashSecret(token));
      return session
        ? { guestIdentityId: session.guestIdentityId, sessionId: session.id }
        : undefined;
    },

    async signOutCurrentGuest(
      token: string,
    ): Promise<{ outcome: "already-unauthenticated" | "revoked" }> {
      const session = await workspace.findGuestSessionByTokenHash(hashSecret(token));
      if (!session || !isActiveGuestSession(session, clock.now())) {
        return { outcome: "already-unauthenticated" };
      }
      await workspace.saveGuestSession(revokeGuestSession(session, clock.now()));
      return { outcome: "revoked" };
    },

    async recoverGuestIdentity(input: { ip: string; recoveryToken: string }): Promise<{
      guestRecoveryToken: string;
      guestSessionToken: string;
    }> {
      const limited = recoveryLimiter.take(input.ip);
      if (!limited.allowed) {
        throw new RateLimitedError("Too many requests. Try again shortly.", limited.retryAfterSeconds);
      }
      const consumed = await workspace.consumeUnusedRecoveryCredential(
        hashSecret(input.recoveryToken),
        clock.now(),
      );
      if (!consumed) {
        throw new UnauthenticatedError("This recovery request could not be completed.");
      }
      const participants = await workspace.listActiveParticipantsForGuest(consumed.guestIdentityId);
      const participant = participants[0];
      if (!participant) {
        throw new UnauthenticatedError("This recovery request could not be completed.");
      }
      const sessionToken = generateSecretToken();
      const recoverySecret = generateSecretToken();
      const now = clock.now();
      await workspace.saveGuestSession(
        createGuestSession({
          createdAt: now,
          guestIdentityId: consumed.guestIdentityId,
          id: createOpaqueId(now.getTime()),
          participantId: participant.id,
          tokenHash: hashSecret(sessionToken),
          tripId: participant.tripId,
        }),
      );
      await workspace.saveRecoveryCredential(
        createGuestRecoveryCredential({
          guestIdentityId: consumed.guestIdentityId,
          id: createOpaqueId(now.getTime() + 1),
          issuedAt: now,
          secretHash: hashSecret(recoverySecret),
        }),
      );
      return { guestRecoveryToken: recoverySecret, guestSessionToken: sessionToken };
    },

    async reportGuestLifecycleCandidates(): Promise<{
      readonly candidates: number;
      readonly mutated: false;
    }> {
      const guests = await workspace.listGuestIdentities();
      const now = clock.now();
      for (const guest of guests) {
        const [sessions, trips, participants] = await Promise.all([
          workspace.listGuestSessionsByGuest(guest.id),
          workspace.listTripsForGuest(guest.id),
          workspace.listActiveParticipantsForGuest(guest.id),
        ]);
        const snapshot = classifyGuestLifecycle({
          guest,
          now,
          participants,
          sessions,
          trips,
        });
        await workspace.saveGuestLifecycleReport({
          guestIdentityId: guest.id,
          id: createOpaqueId(),
          phase: snapshot.phase,
          reportedAt: now,
          wouldAnonymizeSharedHistory: snapshot.wouldAnonymizeSharedHistory,
          wouldPreserveSharedHistory: snapshot.wouldPreserveSharedHistory,
          wouldReleaseQuota: snapshot.wouldReleaseQuota,
          ...(snapshot.lastSessionEndedAt
            ? { lastSessionEndedAt: snapshot.lastSessionEndedAt }
            : {}),
          ...(snapshot.recoveryUntil ? { recoveryUntil: snapshot.recoveryUntil } : {}),
          ...(snapshot.softExpiryUntil ? { softExpiryUntil: snapshot.softExpiryUntil } : {}),
        });
      }
      return { candidates: guests.length, mutated: false };
    },

    async revokeShareLink(input: {
      actor?: Actor;
      expectedRevision?: number;
      shareLinkId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "manageSharing" });
      const link = await workspace.findShareLink(access.trip.id, input.shareLinkId);
      if (!link) {
        throw new NotFoundError("The share link was not found.");
      }
      const revoked = revokeShareLink(link, clock.now());
      return mutate(access, "Revoked a share link", async () => ({
        payload: { shareLinks: [revoked] },
        result: revoked,
      }));
    },

    async sendItemToIdeas(input: {
      actor?: Actor;
      expectedRevision?: number;
      itemId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const item = await workspace.findItem(access.trip.id, input.itemId);
      if (!item || item.deletedAt) {
        throw new NotFoundError("The itinerary item was not found.");
      }
      const nextItem = sendTripItemToIdeas(item, clock.now());
      return mutate(access, "Moved an item to Ideas", async (trip) => ({
        payload: { items: [nextItem] },
        result: { item: nextItem, trip },
      }));
    },

    async setPriority(input: {
      actor?: Actor;
      expectedRevision?: number;
      itemId: string;
      level: ItemPriorityLevel;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "contributeOwnPriority" });
      const item = await workspace.findItem(access.trip.id, input.itemId);
      if (!item || item.deletedAt) {
        throw new NotFoundError("The itinerary item was not found.");
      }
      const priority = setParticipantItemPriority({
        level: input.level,
        tripItemId: item.id,
        tripParticipantId: access.participant.id,
      });
      return mutate(access, "Updated a personal priority", async () => ({
        payload: { priorities: [priority] },
        result: priority,
      }));
    },

    async skipItem(input: {
      actor?: Actor;
      expectedRevision?: number;
      itemId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const item = await workspace.findItem(access.trip.id, input.itemId);
      if (!item || item.deletedAt) {
        throw new NotFoundError("The itinerary item was not found.");
      }
      const nextItem = skipTripItem(item, clock.now());
      return mutate(access, "Skipped an itinerary item", async (trip) => ({
        payload: { items: [nextItem] },
        result: { item: nextItem, trip },
      }));
    },

    async transferOwnership(input: {
      actor?: Actor;
      expectedRevision?: number;
      participantId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "administerTrip" });
      const participants = transferOwnership(
        await workspace.listParticipants(access.trip.id),
        input.participantId,
      );
      return mutate(access, "Transferred ownership", async (trip) => ({
        payload: { participants },
        result: participants,
        trip: { ...trip, ownerParticipantId: input.participantId },
      }));
    },

    async updateItem(input: {
      actor?: Actor;
      expectedRevision?: number;
      itemId: string;
      patch: TripItemDetailsPatch;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOfficialPlan" });
      const item = await workspace.findItem(access.trip.id, input.itemId);
      if (!item || item.deletedAt) {
        throw new NotFoundError("The itinerary item was not found.");
      }
      const nextItem = updateTripItemDetails(item, input.patch, clock.now());
      return mutate(access, "Updated an itinerary item", async (trip) => ({
        payload: { items: [nextItem] },
        result: { item: nextItem, trip },
      }));
    },

    async updateParticipantProfile(input: {
      actor?: Actor;
      expectedRevision?: number;
      profile: Omit<ParticipantTripProfile, "tripParticipantId">;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "editOwnProfile" });
      const profile = createParticipantTripProfile({
        ...input.profile,
        tripParticipantId: access.participant.id,
      });
      return mutate(access, "Updated personal trip preferences", async () => ({
        payload: { participantProfiles: [profile] },
        result: profile,
      }));
    },

    async updateTripProfile(input: {
      actor?: Actor;
      expectedRevision?: number;
      profile: Omit<TripProfile, "tripId">;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "manageTripProfile" });
      const profile = createTripProfile({ ...input.profile, tripId: access.trip.id });
      return mutate(access, "Updated trip preferences", async () => ({
        payload: { tripProfile: profile },
        result: profile,
      }));
    },

    async askAmbla(input: { actor?: Actor; question: string; tripId: string; user?: User }) {
      const access = await requireAccess({ ...input, action: "read" });
      takeAmblaLimit(actorLimitKey(access.actor));
      const facts = await loadAmblaTripFacts(workspace, access.trip.id);
      if (!facts) {
        throw new NotFoundError();
      }
      const insight = /\b(why|insight|conflict|risk|notice)\b/i.test(input.question);
      const amblaAllowed = await providerAllowed("ambla_quick");
      const guestAiAllowed =
        access.actor.kind === "user" ||
        (options.ambla && amblaAllowed
          ? await workspace.consumeGuestAi(
              access.actor.guestIdentityId,
              guestAiAllowance,
              clock.now(),
            )
          : false);
      const asked = await completeStructuredAmbla({
        capability: insight ? "insight" : "answer",
        instructions: contextInstructions(facts.context, input.question),
        schemaName: insight ? "INSIGHT" : "ANSWER",
        ...(options.ambla && amblaAllowed && guestAiAllowed ? { model: options.ambla } : {}),
      });
      if (asked.telemetry) {
        options.onAmblaUsage?.(asked.telemetry);
        await recordProviderSpend({
          capability: "ambla_quick",
          estimatedCostUsd: "0.00",
          provider: asked.telemetry.provider,
          success: asked.status === "ready",
          tripId: access.trip.id,
        });
      }
      return {
        ...asked,
        revision: access.trip.revision,
      };
    },

    async planWithAmbla(input: { intent: string; ip?: string }) {
      const decision = preauthLimiter.take(input.ip ?? "anonymous");
      if (!decision.allowed) {
        throw new RateLimitedError(
          "Too many Ambla planning requests. Try again shortly.",
          decision.retryAfterSeconds,
        );
      }
      const understood = planIntentFromText(input.intent);
      if (!options.ambla) {
        return { understanding: understood };
      }
      const asked = await completeStructuredAmbla({
        capability: "build",
        instructions: `Turn this trip intent into JSON kind INTENT: ${input.intent}`,
        model: options.ambla,
        schemaName: "INTENT",
      });
      if (asked.telemetry) {
        options.onAmblaUsage?.(asked.telemetry);
      }
      if (asked.status === "ready" && asked.output?.kind === "INTENT") {
        return { understanding: asked.output };
      }
      return { understanding: understood };
    },

    async reviewWithAmbla(input: { actor?: Actor; tripId: string; user?: User }) {
      const access = await requireAccess({ ...input, action: "read" });
      takeAmblaLimit(actorLimitKey(access.actor));
      const facts = await loadAmblaTripFacts(workspace, access.trip.id);
      if (!facts) {
        throw new NotFoundError();
      }
      return {
        revision: access.trip.revision,
        review: reviewLoadedTrip(facts),
      };
    },

    async suggestWithAmbla(input: {
      actor?: Actor;
      question?: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "read" });
      takeAmblaLimit(actorLimitKey(access.actor));
      const facts = await loadAmblaTripFacts(workspace, access.trip.id);
      if (!facts) {
        throw new NotFoundError();
      }
      const asked = await completeStructuredAmbla({
        capability: "proposal",
        instructions: contextInstructions(
          facts.context,
          input.question ??
            "Propose one small itinerary improvement that keeps fixed times and confirmed bookings.",
        ),
        schemaName: "PROPOSED_CHANGE",
        ...(options.ambla ? { model: options.ambla } : {}),
      });
      if (asked.telemetry) {
        options.onAmblaUsage?.(asked.telemetry);
      }
      if (asked.status !== "ready" || asked.output?.kind !== "PROPOSED_CHANGE") {
        return {
          ...asked,
          revision: access.trip.revision,
        };
      }
      const presented = presentLoadedProposal(
        createAmblaProposal({
          baseRevision: facts.trip.revision,
          changeSet: asked.output.changeSet,
          createdAt: clock.now(),
          createdByParticipantId: access.participant.id,
          evidence: asked.output.evidence,
          id: createOpaqueId(clock.now().getTime()),
          reasons: asked.output.reasons,
          tripId: access.trip.id,
        }),
        clock.now(),
      );
      await workspace.saveProposal(presented);
      return {
        ...asked,
        diff: previewProposal({ items: facts.items, proposal: presented }),
        proposal: presented,
        revision: facts.trip.revision,
        validation: applyProposalItems({
          actorParticipantId: access.participant.id,
          at: clock.now(),
          items: facts.items,
          proposal: presented,
        }).validation,
      };
    },

    async listProposals(input: { actor?: Actor; tripId: string; user?: User }) {
      const access = await requireAccess({ ...input, action: "read" });
      const facts = await loadAmblaTripFacts(workspace, access.trip.id);
      const proposals = await workspace.listProposals(access.trip.id);
      return {
        proposals: proposals.map((proposal) => ({
          diff: previewProposal({ items: facts?.items ?? [], proposal }),
          proposal,
          stale: proposal.baseRevision !== access.trip.revision,
        })),
        revision: access.trip.revision,
      };
    },

    async createProposal(input: {
      actor?: Actor;
      changeSet: ChangeSet;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "read" });
      const facts = await loadAmblaTripFacts(workspace, access.trip.id);
      if (!facts) {
        throw new NotFoundError();
      }
      const proposal = createAmblaProposal({
        baseRevision: facts.trip.revision,
        changeSet: input.changeSet,
        createdAt: clock.now(),
        createdByParticipantId: access.participant.id,
        id: createOpaqueId(clock.now().getTime()),
        tripId: access.trip.id,
      });
      const presented = presentLoadedProposal(proposal, clock.now());
      await workspace.saveProposal(presented);
      return {
        diff: previewProposal({ items: facts.items, proposal: presented }),
        proposal: presented,
        revision: facts.trip.revision,
        validation: applyProposalItems({
          actorParticipantId: access.participant.id,
          at: clock.now(),
          items: facts.items,
          proposal: presented,
        }).validation,
      };
    },

    async getProposal(input: { actor?: Actor; proposalId: string; tripId: string; user?: User }) {
      const access = await requireAccess({ ...input, action: "read" });
      const proposal = await workspace.findProposal(access.trip.id, input.proposalId);
      if (!proposal) {
        throw new NotFoundError("The proposal was not found.");
      }
      const facts = await loadAmblaTripFacts(workspace, access.trip.id);
      return {
        diff: previewProposal({ items: facts?.items ?? [], proposal }),
        proposal,
        revision: access.trip.revision,
        stale: proposal.baseRevision !== access.trip.revision,
      };
    },

    async dismissProposal(input: {
      actor?: Actor;
      proposalId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "read" });
      const proposal = await workspace.findProposal(access.trip.id, input.proposalId);
      if (!proposal) {
        throw new NotFoundError("The proposal was not found.");
      }
      const dismissed = dismissLoadedProposal(proposal, clock.now());
      await workspace.saveProposal(dismissed);
      return { proposal: dismissed, revision: access.trip.revision };
    },

    async adjustProposal(input: {
      actor?: Actor;
      changeSet: ChangeSet;
      proposalId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "read" });
      const previous = await workspace.findProposal(access.trip.id, input.proposalId);
      if (!previous) {
        throw new NotFoundError("The proposal was not found.");
      }
      const next = createDraftProposalFromOutput({
        at: clock.now(),
        baseRevision: access.trip.revision,
        createdByParticipantId: access.participant.id,
        output: {
          changeSet: input.changeSet,
          evidence: [],
          kind: "PROPOSED_CHANGE",
          reasons: [],
        },
        tripId: access.trip.id,
      });
      const superseded = {
        ...previous,
        status: "SUPERSEDED" as const,
        supersededAt: clock.now(),
      };
      await workspace.saveProposal(superseded);
      const presented = presentLoadedProposal(next, clock.now());
      await workspace.saveProposal(presented);
      return { previous: superseded, proposal: presented, revision: access.trip.revision };
    },

    async applyProposal(input: {
      actor?: Actor;
      expectedRevision?: number;
      idempotencyKey?: string;
      proposalId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({
        ...input,
        action: "editOfficialPlan",
        ...(input.expectedRevision === undefined
          ? {}
          : { expectedRevision: input.expectedRevision }),
      });
      const replayed = await replayIdempotent<{ proposal: AmblaProposal; trip: Trip }>(
        access.participant.id,
        input.idempotencyKey,
      );
      if (replayed) {
        return replayed;
      }
      const proposal = await workspace.findProposal(access.trip.id, input.proposalId);
      if (!proposal) {
        throw new NotFoundError("The proposal was not found.");
      }
      if (proposal.status === "APPLIED") {
        return { proposal, trip: access.trip };
      }
      if (proposal.baseRevision !== access.trip.revision) {
        throw new ConflictError(
          "The trip changed since this suggestion. Review it before applying.",
        );
      }
      const items = await workspace.listItems(access.trip.id);
      const bookings = await workspace.listBookings(access.trip.id);
      const applied = applyProposalItems({
        actorParticipantId: access.participant.id,
        at: clock.now(),
        bookings,
        items,
        proposal,
      });
      if (!applied.validation.applicable) {
        throw new ConflictError(applied.validation.issues[0] ?? "This proposal cannot be applied.");
      }
      const nextProposal = markAppliedProposal(proposal, applied.inverse, clock.now());
      return mutate(
        access,
        proposal.changeSet.summary,
        async (trip) => ({
          payload: { items: applied.items, proposals: [nextProposal] },
          result: { proposal: nextProposal, trip },
        }),
        input.idempotencyKey,
        { executionSource: "AMBLA" },
      );
    },

    async undoProposal(input: {
      actor?: Actor;
      expectedRevision?: number;
      idempotencyKey?: string;
      proposalId: string;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({
        ...input,
        action: "editOfficialPlan",
        ...(input.expectedRevision === undefined
          ? {}
          : { expectedRevision: input.expectedRevision }),
      });
      const replayed = await replayIdempotent<{ proposal: AmblaProposal; trip: Trip }>(
        access.participant.id,
        input.idempotencyKey,
      );
      if (replayed) {
        return replayed;
      }
      const proposal = await workspace.findProposal(access.trip.id, input.proposalId);
      if (!proposal?.inverseChangeSet) {
        throw new NotFoundError("The proposal was not found.");
      }
      const items = await workspace.listItems(access.trip.id);
      const restored = applyProposalItems({
        actorParticipantId: access.participant.id,
        at: clock.now(),
        items,
        proposal: { ...proposal, changeSet: proposal.inverseChangeSet },
      });
      const undone = markUndoneProposal(proposal, clock.now());
      return mutate(
        access,
        `Undo: ${proposal.changeSet.summary}`,
        async (trip) => ({
          payload: { items: restored.items, proposals: [undone] },
          result: { proposal: undone, trip },
        }),
        input.idempotencyKey,
        { executionSource: "AMBLA" },
      );
    },

    async enqueueAmblaJob(input: {
      actor?: Actor;
      correlationId?: string;
      kind: AmblaJobKind;
      tripId: string;
      user?: User;
    }) {
      const access = await requireAccess({ ...input, action: "read" });
      const existing = (await workspace.listJobs(access.trip.id)).filter(
        (job) =>
          (job.actorParticipantId === access.participant.id ||
            (access.actor.kind === "user" && job.actorUserId === access.actor.user.id)) &&
          (job.status === "QUEUED" || job.status === "RUNNING"),
      );
      if (existing.length >= AMBLA_COMPLEX_CONCURRENT_LIMIT) {
        throw new RateLimitedError("Too many Ambla jobs are already running.");
      }
      const job = enqueueComplexJob({
        actorParticipantId: access.participant.id,
        at: clock.now(),
        kind: input.kind,
        payload: { tripId: access.trip.id },
        tripId: access.trip.id,
        ...(access.actor.kind === "user" ? { actorUserId: access.actor.user.id } : {}),
        ...(input.correlationId === undefined ? {} : { correlationId: input.correlationId }),
      });
      if (!options.enableAmblaComplex || !(await providerAllowed("ambla_complex"))) {
        const failed = failJob(
          job,
          clock.now(),
          "Complex Ambla is turned off. Retry when it is enabled.",
        );
        await workspace.saveJob(failed);
        return failed;
      }
      await workspace.saveJob(job);
      await options.jobs?.publish(job.id);
      return job;
    },

    async getAmblaJob(input: { actor?: Actor; jobId: string; tripId: string; user?: User }) {
      await requireAccess({ ...input, action: "read" });
      const job = await workspace.findJob(input.jobId);
      if (!job || (job.tripId && job.tripId !== input.tripId)) {
        throw new NotFoundError("The Ambla job was not found.");
      }
      return job;
    },

    async processAmblaJob(jobId: string) {
      const job = await workspace.findJob(jobId);
      if (!job) {
        throw new NotFoundError("The Ambla job was not found.");
      }
      if (job.status === "SUCCEEDED") {
        return job;
      }
      const running = beginJob(job, clock.now());
      await workspace.saveJob(running);
      try {
        if (!job.tripId) {
          throw new Error("missing-trip");
        }
        const facts = await loadAmblaTripFacts(workspace, job.tripId);
        if (!facts) {
          throw new Error("missing-trip");
        }
        const request =
          job.kind === "REVIEW"
            ? {
                capability: "insight" as const,
                question: "Review the full trip for meaningful logistics risks and trade-offs.",
                schemaName: "INSIGHT",
              }
            : job.kind === "BUILD"
              ? {
                  capability: "build" as const,
                  question: "Build a coherent itinerary while preserving all supplied constraints.",
                  schemaName: "BUILD",
                }
              : {
                  capability: "proposal" as const,
                  question: "Propose a safe replan without changing the official trip.",
                  schemaName: "PROPOSED_CHANGE",
                };
        const completed = await completeStructuredAmbla({
          capability: request.capability,
          instructions: contextInstructions(facts.context, request.question),
          schemaName: request.schemaName,
          ...(options.ambla ? { model: options.ambla } : {}),
        });
        if (completed.telemetry) {
          options.onAmblaUsage?.(completed.telemetry);
          await recordProviderSpend({
            capability: "ambla_complex",
            estimatedCostUsd: "0.00",
            provider: completed.telemetry.provider,
            success: completed.status === "ready",
            tripId: job.tripId,
          });
        }
        if (completed.status !== "ready" || !completed.output) {
          const failed = failJob(
            running,
            clock.now(),
            completed.detail ?? "Retry this Ambla job from the trip.",
          );
          await workspace.saveJob(failed);
          return failed;
        }
        const succeeded = finishJob(running, clock.now(), JSON.stringify(completed.output));
        await workspace.saveJob(succeeded);
        return succeeded;
      } catch {
        const failed = failJob(running, clock.now(), "Retry this Ambla job from the trip.");
        await workspace.saveJob(failed);
        return failed;
      }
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
    flexibility: item.flexibility,
    id: item.id,
    position: item.position,
    status: item.status,
    title: item.title,
    type: item.type,
    ...(item.assignedParticipantIds === undefined
      ? {}
      : { assignedParticipantIds: [...item.assignedParticipantIds] }),
    ...(item.dayId === undefined ? {} : { dayId: item.dayId }),
    ...(item.destinationId === undefined ? {} : { destinationId: item.destinationId }),
    ...(item.durationMinutes === undefined ? {} : { durationMinutes: item.durationMinutes }),
    ...(item.endTime === undefined ? {} : { endTime: item.endTime }),
    ...(item.notes === undefined ? {} : { notes: item.notes }),
    ...(item.placeId === undefined ? {} : { placeId: item.placeId }),
    ...(item.scheduledDate === undefined ? {} : { scheduledDate: item.scheduledDate }),
    ...(item.startTime === undefined ? {} : { startTime: item.startTime }),
  };
}

export function toDayContract(day: TripDay) {
  return {
    id: day.id,
    ordinal: day.ordinal,
    ...(day.date === undefined ? {} : { date: day.date }),
    ...(day.primaryDestinationId === undefined
      ? {}
      : { primaryDestinationId: day.primaryDestinationId }),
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

export function toShareLinkContract(link: TripShareLink) {
  return {
    accessLevel: link.accessLevel,
    createdAt: link.createdAt.toISOString(),
    id: link.id,
    state: link.revokedAt ? "REVOKED" : "ACTIVE",
    ...(link.expiresAt === undefined ? {} : { expiresAt: link.expiresAt.toISOString() }),
  };
}
