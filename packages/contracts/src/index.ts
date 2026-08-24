import { z } from "zod";

export * from "./client.js";
export * from "./generated-api.js";

export const problemDetailsSchema = z.object({
  detail: z.string(),
  status: z.number().int(),
  title: z.string(),
  type: z.string(),
});

export type ProblemDetails = z.infer<typeof problemDetailsSchema>;

export function problemDetails(input: {
  detail: string;
  status: number;
  title: string;
  type: string;
}): ProblemDetails {
  return input;
}

export const currentUserSchema = z.object({
  createdAt: z.string().datetime(),
  displayName: z.string(),
  id: z.string(),
});

export type CurrentUser = z.infer<typeof currentUserSchema>;

const experienceOnboardingSchema = z.object({
  completedVersion: z.number().int().nonnegative().optional(),
  currentVersion: z.number().int().nonnegative(),
  required: z.boolean(),
  requiredSteps: z.array(z.string()),
});

export const experienceCapabilitySchema = z.object({
  id: z.enum([
    "CREATE_TRIP",
    "JOIN_TRIP",
    "MANUAL_PLANNING",
    "PERSIST_FIRST_TRIP",
    "RECOVERY_SYNC",
    "USE_AMBLA",
  ]),
  reason: z
    .enum([
      "REGISTER_FOR_MORE_AMBLA",
      "REGISTER_FOR_RECOVERY",
      "REGISTER_TO_CREATE_ANOTHER_TRIP",
    ])
    .optional(),
  state: z.enum(["AVAILABLE", "PREVIEW_ONLY", "REGISTRATION_REQUIRED"]),
});

export const entryIntentSchema = z.enum(["plan-trip", "accept-invite", "return-to-product"]);
export type EntryIntentContract = z.infer<typeof entryIntentSchema>;
export const completeOnboardingRequestSchema = z.object({
  intent: entryIntentSchema,
  version: z.number().int().positive(),
});

export const experienceContextSchema = z.discriminatedUnion("registration", [
  z.object({
    actor: z.object({ kind: z.literal("visitor") }),
    capabilities: z.array(experienceCapabilitySchema),
    destination: z.string(),
    onboarding: experienceOnboardingSchema,
    registration: z.literal("VISITOR"),
  }),
  z.object({
    actor: z.object({ guestIdentityId: z.string(), kind: z.literal("guest") }),
    capabilities: z.array(experienceCapabilitySchema),
    destination: z.string(),
    onboarding: experienceOnboardingSchema,
    registration: z.literal("GUEST"),
  }),
  z.object({
    actor: z.object({
      kind: z.literal("user"),
      user: currentUserSchema,
    }),
    capabilities: z.array(experienceCapabilitySchema),
    destination: z.string(),
    onboarding: experienceOnboardingSchema,
    registration: z.literal("REGISTERED"),
  }),
]);

export type ExperienceContextContract = z.infer<typeof experienceContextSchema>;

export const authMethodsSchema = z.object({
  google: z.boolean(),
  magicLink: z.literal(true),
  password: z.literal(false),
});

export type AuthMethods = z.infer<typeof authMethodsSchema>;

export const magicLinkRequestSchema = z.object({
  callbackURL: z.string().optional(),
  email: z.string(),
});

export const magicLinkAcceptedSchema = z.object({
  detail: z.string(),
  status: z.literal("accepted"),
});

export const tripDraftSchema = z
  .object({
    defaultCurrency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .default("USD"),
    destination: z.string().min(1).optional(),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    name: z.string().min(1),
    startDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  })
  .superRefine((draft, context) => {
    if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) {
      context.addIssue({
        code: "custom",
        message: "End date cannot be before start date.",
        path: ["endDate"],
      });
    }
  });

export type TripDraftContract = z.infer<typeof tripDraftSchema>;

export const preserveAdditionalTripIntentRequestSchema = z.object({
  action: z.literal("CREATE_TRIP"),
  destination: z.string().min(1).max(256),
  draft: tripDraftSchema,
  kind: z.literal("plan-trip"),
});

export const additionalTripIntentSchema = preserveAdditionalTripIntentRequestSchema.extend({
  destination: z.literal("/trips/new"),
  expiresAt: z.string().datetime(),
});

export type AdditionalTripIntentContract = z.infer<typeof additionalTripIntentSchema>;

export const completeProgressiveRegistrationSchema = z.object({
  affectedTripIds: z.array(z.string()),
  continuation: z
    .object({
      action: z.literal("CREATE_TRIP"),
      destination: z.string(),
      tripId: z.string(),
    })
    .optional(),
  outcome: z.enum(["upgraded", "already-upgraded"]),
  status: z.literal("registered"),
});
export type CompleteProgressiveRegistrationContract = z.infer<
  typeof completeProgressiveRegistrationSchema
>;

export const createFirstGuestTripRequestSchema = z.intersection(
  tripDraftSchema,
  z.object({ displayName: z.string().trim().min(1).max(80) }),
);

export const tripPhaseSchema = z.enum(["PLANNING", "UPCOMING", "ACTIVE", "PAST"]);
export const tripAdministrativeStateSchema = z.enum(["OPEN", "ARCHIVED", "CANCELLED"]);
export const tripItemTypeSchema = z.enum([
  "PLACE",
  "RESTAURANT",
  "LODGING",
  "ACTIVITY",
  "EVENT",
  "TRANSPORT",
  "CUSTOM",
  "FREE_TIME",
]);
export type TripItemType = z.infer<typeof tripItemTypeSchema>;
export const tripItemStatusSchema = z.enum([
  "IDEA",
  "PLANNED",
  "CONFIRMED",
  "COMPLETED",
  "SKIPPED",
]);

export const tripSummarySchema = z.object({
  administrativeState: tripAdministrativeStateSchema,
  defaultCurrency: z.string(),
  destinationName: z.string().optional(),
  endDate: z.string().optional(),
  id: z.string(),
  name: z.string(),
  phase: tripPhaseSchema,
  revision: z.number().int(),
  startDate: z.string().optional(),
  travelerCount: z.number().int(),
});

export type TripSummary = z.infer<typeof tripSummarySchema>;

export const homeContextSchema = z.object({
  context: z.enum(["empty", "planning", "upcoming", "active", "past"]),
  trip: tripSummarySchema.optional(),
});

export type HomeContextContract = z.infer<typeof homeContextSchema>;

export const tripListSchema = z.object({
  trips: z.array(tripSummarySchema),
});

export const tripDaySchema = z.object({
  date: z.string().optional(),
  id: z.string(),
  ordinal: z.number().int(),
  primaryDestinationId: z.string().optional(),
  title: z.string().optional(),
});

export const tripDestinationSchema = z.object({
  id: z.string(),
  name: z.string(),
  order: z.number().int(),
  placeId: z.string().optional(),
});

export const tripItemSchema = z.object({
  assignedParticipantIds: z.array(z.string()).optional(),
  dayId: z.string().optional(),
  destinationId: z.string().optional(),
  durationMinutes: z.number().int().optional(),
  endTime: z.string().optional(),
  flexibility: z.object({
    date: z.enum(["FIXED", "FLEXIBLE", "UNSPECIFIED"]),
    duration: z.enum(["FIXED", "FLEXIBLE", "UNSPECIFIED"]),
    endTime: z.enum(["FIXED", "FLEXIBLE", "UNSPECIFIED"]),
    participants: z.enum(["FIXED", "FLEXIBLE", "UNSPECIFIED"]),
    place: z.enum(["FIXED", "FLEXIBLE", "UNSPECIFIED"]),
    startTime: z.enum(["FIXED", "FLEXIBLE", "UNSPECIFIED"]),
  }),
  id: z.string(),
  notes: z.string().optional(),
  placeId: z.string().optional(),
  position: z.number().int(),
  scheduledDate: z.string().optional(),
  startTime: z.string().optional(),
  status: tripItemStatusSchema,
  title: z.string(),
  type: tripItemTypeSchema,
});

export const placeCandidateSchema = z.object({
  address: z.string().optional(),
  category: z.string().optional(),
  confidence: z.enum(["USER_CONFIRMED", "TRUSTED_SOURCE", "ESTIMATED", "UNVERIFIED"]),
  externalId: z.string().min(1),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  name: z.string().min(1),
  provider: z.literal("GOOGLE"),
});

export const placeSchema = z.object({
  address: z.string().optional(),
  category: z.string().optional(),
  id: z.string(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  name: z.string(),
  timezone: z.string().optional(),
});

export const travelLegSchema = z.object({
  destinationItemId: z.string(),
  distanceLabel: z.string().optional(),
  durationLabel: z.string().optional(),
  fxQuote: z
    .object({
      amount: z.string(),
      currency: z.string(),
      observedAt: z.string(),
      source: z.string(),
    })
    .optional(),
  id: z.string(),
  mode: z.enum(["CAR", "TRAIN", "FLIGHT", "BUS", "FERRY", "WALK", "OTHER"]),
  originItemId: z.string(),
  originalCost: z.object({ amount: z.string(), currency: z.string() }).optional(),
  provenanceLabel: z.string(),
  state: z.enum(["PLANNING", "READY", "ACTIVE", "ARRIVED", "CANCELLED"]),
});

export const timelineRowSchema = z.discriminatedUnion("kind", [
  z.object({
    date: z.string().optional(),
    destinationName: z.string().optional(),
    id: z.string(),
    kind: z.literal("day"),
    ordinal: z.number().int(),
    title: z.string(),
  }),
  z.object({
    dayId: z.string().optional(),
    durationMinutes: z.number().int().optional(),
    endTime: z.string().optional(),
    id: z.string(),
    kind: z.literal("item"),
    position: z.number().int(),
    startTime: z.string().optional(),
    status: tripItemStatusSchema,
    title: z.string(),
    type: tripItemTypeSchema,
  }),
  z.object({
    dayId: z.string().optional(),
    distanceLabel: z.string().optional(),
    durationLabel: z.string().optional(),
    fromItemId: z.string(),
    id: z.string(),
    kind: z.literal("travel"),
    provenanceLabel: z.string(),
    title: z.literal("Travel"),
    toItemId: z.string(),
  }),
  z.object({
    id: z.literal("unplaced"),
    kind: z.literal("unplaced"),
    title: z.literal("Unplaced"),
  }),
]);

export const timelineSchema = z.object({
  rows: z.array(timelineRowSchema),
});

export type TimelineContract = z.infer<typeof timelineSchema>;

export const tripDetailSchema = z.object({
  days: z.array(tripDaySchema),
  destinations: z.array(tripDestinationSchema),
  items: z.array(tripItemSchema),
  overview: z
    .object({
      costLines: z.array(z.object({ amount: z.string(), currency: z.string(), label: z.string() })),
      ideaCount: z.number().int(),
      inboxOpenCount: z.number().int(),
      nextAction: z.object({
        detail: z.string(),
        href: z.string(),
        label: z.string(),
      }),
      participantNames: z.array(z.string()),
      signals: z.array(
        z.object({
          detail: z.string(),
          href: z.string().optional(),
          kind: z.enum(["inbox", "idea", "booking", "change", "conflict"]),
        }),
      ),
      tripId: z.string(),
      tripName: z.string(),
    })
    .optional(),
  phase: tripPhaseSchema,
  places: z.array(placeSchema).optional(),
  revision: z.number().int(),
  timeline: timelineSchema,
  travelLegs: z.array(travelLegSchema).optional(),
  trip: tripSummarySchema,
});

export type TripDetail = z.infer<typeof tripDetailSchema>;

export const todayNowSchema = z.object({
  address: z.string().optional(),
  askAmblaHref: z.string(),
  detailsHref: z.string().optional(),
  directions: z
    .object({
      appleMapsUrl: z.string().url(),
      googleMapsUrl: z.string().url(),
    })
    .optional(),
  itemId: z.string().optional(),
  kind: z.enum(["free_time", "item"]),
  status: tripItemStatusSchema.optional(),
  timeLabel: z.string(),
  title: z.string(),
});

export const todaySchema = z.object({
  civilDate: z.string(),
  clockTime: z.string(),
  dayId: z.string().optional(),
  importantChange: z
    .object({
      detail: z.string(),
      href: z.string(),
      title: z.string(),
    })
    .optional(),
  next: z
    .object({
      address: z.string().optional(),
      bookingHref: z.string().optional(),
      bookingLabel: z.string().optional(),
      directions: z
        .object({
          appleMapsUrl: z.string().url(),
          googleMapsUrl: z.string().url(),
        })
        .optional(),
      itemId: z.string(),
      latitude: z.number().optional(),
      leaveAroundLabel: z.string().optional(),
      longitude: z.number().optional(),
      timeLabel: z.string(),
      title: z.string(),
      travelLabel: z.string().optional(),
      whenLabel: z.string(),
    })
    .optional(),
  now: todayNowSchema,
  phase: tripPhaseSchema,
  providersAvailable: z.object({
    ambla: z.boolean(),
    location: z.boolean(),
    maps: z.boolean(),
  }),
  weather: z
    .object({
      confidence: z.string(),
      observedAt: z.string().or(z.date()),
      source: z.string(),
      summary: z.string(),
    })
    .optional(),
  restOfDay: z.array(
    z.object({
      bookingConfirmed: z.boolean(),
      id: z.string(),
      reduced: z.boolean(),
      skipped: z.boolean(),
      status: tripItemStatusSchema,
      timeLabel: z.string(),
      title: z.string(),
      type: tripItemTypeSchema,
    }),
  ),
  timeZone: z.string(),
  tripId: z.string(),
  tripName: z.string(),
});

export type TodayContract = z.infer<typeof todaySchema>;

export const createDayRequestSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  title: z.string().min(1).optional(),
});

export const createDestinationRequestSchema = z.object({
  name: z.string().min(1),
  placeId: z.string().min(1).optional(),
});

export const createItemRequestSchema = z.object({
  dayId: z.string().optional(),
  durationMinutes: z.number().int().positive().optional(),
  endTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional(),
  notes: z.string().optional(),
  placeCandidate: placeCandidateSchema.optional(),
  scheduledDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  startTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional(),
  title: z.string().min(1),
  type: tripItemTypeSchema,
});

export const updateItemRequestSchema = createItemRequestSchema.partial().extend({
  dayId: z.string().nullable().optional(),
  destinationId: z.string().nullable().optional(),
  durationMinutes: z.number().int().positive().nullable().optional(),
  endTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable()
    .optional(),
  notes: z.string().nullable().optional(),
  scheduledDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  startTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable()
    .optional(),
});

export const moveItemRequestSchema = z.object({
  dayId: z.string().nullable().optional(),
  direction: z.enum(["up", "down"]).optional(),
});

export const participantAccessSchema = z.enum(["VIEW", "PARTICIPATE", "EDIT"]);
export const itemPriorityLevelSchema = z.enum(["MUST_SEE", "INTERESTED", "IF_TIME"]);
export const bookingTypeSchema = z.enum([
  "FLIGHT",
  "LODGING",
  "TRAIN",
  "RESTAURANT",
  "ACTIVITY",
  "RENTAL_CAR",
  "OTHER",
]);
export const bookingStatusSchema = z.enum(["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"]);
export const flexibilityValueSchema = z.enum(["FIXED", "FLEXIBLE", "UNSPECIFIED"]);

export const joinTripRequestSchema = z.object({
  code: z.string().min(4).optional(),
  displayName: z.string().min(1).optional(),
  token: z.string().min(16).optional(),
});

export const joinTripResponseSchema = z.object({
  identity: z.enum(["GUEST", "REGISTERED"]),
  outcome: z.enum(["created", "reused"]),
  participantId: z.string(),
  sessionEstablished: z.boolean(),
  tripId: z.string(),
});

export const createShareLinkRequestSchema = z.object({
  expiresAt: z.string().datetime().optional(),
});

export const changeAccessRequestSchema = z.object({
  accessLevel: participantAccessSchema,
});

export const setPriorityRequestSchema = z.object({
  level: itemPriorityLevelSchema,
});

export const updateFlexibilityRequestSchema = z.object({
  date: flexibilityValueSchema.optional(),
  duration: flexibilityValueSchema.optional(),
  endTime: flexibilityValueSchema.optional(),
  participants: flexibilityValueSchema.optional(),
  place: flexibilityValueSchema.optional(),
  startTime: flexibilityValueSchema.optional(),
});

export const createBookingRequestSchema = z.object({
  components: z
    .array(
      z.object({
        destinationPlaceId: z.string().optional(),
        endLocalDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
        endLocalTime: z
          .string()
          .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
          .optional(),
        originPlaceId: z.string().optional(),
        placeId: z.string().optional(),
        startLocalDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
        startLocalTime: z
          .string()
          .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
          .optional(),
        timezone: z.string().optional(),
        tripItemId: z.string().optional(),
        type: z.enum(["SEGMENT", "STAY", "SEAT", "TRANSFER", "OTHER"]).optional(),
      }),
    )
    .min(1),
  confirmationCode: z.string().optional(),
  provider: z.string().optional(),
  status: bookingStatusSchema.optional(),
  type: bookingTypeSchema,
});

export const updateProfileRequestSchema = z.object({
  budgetSensitivity: z.enum(["LOW", "MODERATE", "HIGH"]).optional(),
  interests: z.array(z.string()).optional(),
  pace: z.enum(["RELAXED", "BALANCED", "PACKED"]).optional(),
  transportPreferences: z.array(z.string()).optional(),
  walkingPreference: z.enum(["LOW", "MODERATE", "HIGH"]).optional(),
});

export const createConstraintRequestSchema = z.object({
  scope: z.enum(["TRIP", "PARTICIPANT"]),
  targetId: z.string().optional(),
  type: z.string().min(1),
  value: z.string().min(1),
});

export const tripParticipantSchema = z.object({
  accessLevel: participantAccessSchema,
  displayName: z.string(),
  id: z.string(),
  isOwner: z.boolean(),
  kind: z.enum(["guest", "user"]),
  state: z.enum(["ACTIVE", "LEFT", "REMOVED"]),
});

export const bookingContractSchema = z.object({
  components: z.array(
    z.object({
      id: z.string(),
      startLocalDate: z.string().optional(),
      startLocalTime: z.string().optional(),
      timezone: z.string().optional(),
      tripItemId: z.string().optional(),
      type: z.string(),
    }),
  ),
  confirmationCode: z.string().optional(),
  id: z.string(),
  provider: z.string().optional(),
  status: bookingStatusSchema,
  totalPrice: z.object({ amount: z.string(), currency: z.string() }).optional(),
  type: bookingTypeSchema,
});

export const searchPlacesRequestSchema = z.object({
  query: z.string().min(1),
});

export const createTravelLegRequestSchema = z.object({
  destinationItemId: z.string().min(1),
  mode: z.enum(["CAR", "TRAIN", "FLIGHT", "BUS", "FERRY", "WALK", "OTHER"]).optional(),
  originItemId: z.string().min(1),
  originalCost: z.object({ amount: z.string(), currency: z.string() }).optional(),
});

export const journeyStopSchema = z.object({
  protected: z.boolean(),
  timeLabel: z.string(),
  title: z.string(),
});

export const journeySchema = z.object({
  activePlanId: z.string(),
  arrivalLabel: z.string(),
  anchor: journeyStopSchema.optional(),
  degraded: z.boolean(),
  destinationTitle: z.string(),
  distanceLabel: z.string().optional(),
  drivingTimeLabel: z.string(),
  journeyTimeLabel: z.string(),
  nextStop: journeyStopSchema.optional(),
  originTitle: z.string(),
  planVersion: z.number().int(),
  profile: z.object({
    detourTolerance: z.enum(["MINIMAL", "MODERATE", "FLEXIBLE"]),
    interestingStopsPreference: z.enum(["NONE", "OCCASIONAL", "OPEN"]),
    nightDrivingPreference: z.enum(["AVOID", "ACCEPT", "UNSPECIFIED"]),
    stopPreference: z.enum(["FEW", "BALANCED", "FREQUENT"]),
    travelLegId: z.string(),
    vehicleContext: z.object({
      averageConsumption: z.number().optional(),
      energyType: z.enum(["GASOLINE", "ETHANOL", "DIESEL", "HYBRID", "ELECTRIC", "UNKNOWN"]),
    }),
  }),
  providersAvailable: z.object({ routes: z.boolean() }),
  weather: z
    .object({
      confidence: z.string(),
      observedAt: z.string().or(z.date()),
      source: z.string(),
      summary: z.string(),
    })
    .optional(),
  fuel: z
    .object({
      available: z.boolean(),
      label: z.string(),
      observedAt: z.string().or(z.date()).optional(),
      source: z.string().optional(),
    })
    .optional(),
  state: z.enum(["PLANNING", "READY", "ACTIVE", "ARRIVED", "CANCELLED"]),
  stops: z.array(
    z.object({
      id: z.string(),
      position: z.number().int(),
      purposes: z.array(z.string()),
      state: z.enum(["SUGGESTED", "PLANNED", "CONFIRMED", "SKIPPED", "COMPLETED"]),
      title: z.string(),
    }),
  ),
  travelLegId: z.string(),
  tripId: z.string(),
});

export type JourneyContract = z.infer<typeof journeySchema>;

export const createRoadJourneyRequestSchema = z.object({
  activate: z.boolean().optional(),
  destinationItemId: z.string().min(1),
  originItemId: z.string().min(1),
  plannedDeparture: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional(),
  profile: z
    .object({
      detourTolerance: z.enum(["MINIMAL", "MODERATE", "FLEXIBLE"]).optional(),
      interestingStopsPreference: z.enum(["NONE", "OCCASIONAL", "OPEN"]).optional(),
      nightDrivingPreference: z.enum(["AVOID", "ACCEPT", "UNSPECIFIED"]).optional(),
      stopPreference: z.enum(["FEW", "BALANCED", "FREQUENT"]).optional(),
    })
    .optional(),
  stops: z
    .array(
      z.object({
        itemId: z.string().min(1),
        purposes: z
          .array(
            z.enum([
              "COFFEE",
              "MEAL",
              "REST",
              "FUEL",
              "CHARGE",
              "BATHROOM",
              "OVERNIGHT",
              "EXPERIENCE",
              "PICKUP",
              "CUSTOM",
            ]),
          )
          .optional(),
      }),
    )
    .optional(),
});

export const updateJourneyProfileRequestSchema = z.object({
  detourTolerance: z.enum(["MINIMAL", "MODERATE", "FLEXIBLE"]).optional(),
  interestingStopsPreference: z.enum(["NONE", "OCCASIONAL", "OPEN"]).optional(),
  nightDrivingPreference: z.enum(["AVOID", "ACCEPT", "UNSPECIFIED"]).optional(),
  stopPreference: z.enum(["FEW", "BALANCED", "FREQUENT"]).optional(),
});

export const smartStopCandidateSchema = z.object({
  categories: z.array(z.string()),
  closed: z.boolean(),
  detourMinutes: z.number(),
  explanation: z.string(),
  id: z.string(),
  minutesAhead: z.number(),
  name: z.string(),
  rating: z.number().optional(),
});

export const acceptSmartStopRequestSchema = z.object({
  candidateId: z.string().min(1),
});

export const askAmblaRequestSchema = z.object({
  question: z.string().min(1),
});

export const planWithAmblaRequestSchema = z.object({
  intent: z.string().min(1),
});

export const changeSetSchema = z.object({
  impact: z.string().min(1),
  operations: z.array(
    z.object({
      itemId: z.string().optional(),
      payload: z.record(z.string(), z.unknown()).optional(),
      summary: z.string().min(1),
      type: z.enum([
        "ADD_ITEM",
        "MOVE_ITEM",
        "UPDATE_ITEM",
        "UPDATE_SCHEDULE",
        "UPDATE_FLEXIBILITY",
        "REMOVE_FROM_PLAN",
        "ADD_ROUTE_STOP",
        "REMOVE_ROUTE_STOP",
        "REPLACE_ROUTE_STOP",
        "UPDATE_ROUTE_PLAN",
        "UPDATE_TRIP_PREFERENCE",
        "ADD_CONSTRAINT",
        "REMOVE_CONSTRAINT",
        "OTHER",
      ]),
    }),
  ),
  summary: z.string().min(1),
});

export const createProposalRequestSchema = z.object({
  changeSet: changeSetSchema,
});

export const adjustProposalRequestSchema = z.object({
  changeSet: changeSetSchema,
});

export const enqueueAmblaJobRequestSchema = z.object({
  correlationId: z.string().optional(),
  kind: z.enum(["BUILD", "REVIEW", "REPLAN"]),
});

export const captureInboxRequestSchema = z.object({
  text: z.string().min(1).optional(),
  url: z.string().min(1).optional(),
});

export const pasteInboxLinkRequestSchema = z.object({
  url: z.string().min(1),
});

export const updateInboxCandidateRequestSchema = z.object({
  bookingType: bookingTypeSchema.optional(),
  itemType: tripItemTypeSchema.optional(),
  kind: z.enum(["IDEA", "PLACE", "BOOKING", "UNKNOWN"]).optional(),
  notes: z.string().optional(),
  title: z.string().min(1).optional(),
});

export const acceptInboxRequestSchema = z.object({
  dayId: z.string().optional(),
  target: z.enum(["IDEA", "ITINERARY", "BOOKING"]),
});

export const createIdeaRequestSchema = z.object({
  notes: z.string().optional(),
  title: z.string().min(1),
  type: tripItemTypeSchema.optional(),
});

export const locationContextRequestSchema = z.object({
  accuracyMeters: z.number().positive(),
  latitude: z.number(),
  longitude: z.number(),
  observedAt: z.string().datetime().optional(),
});

export const delayRequestSchema = z.object({
  delayMinutes: z
    .number()
    .int()
    .positive()
    .max(12 * 60),
});

export const processingCategorySchema = z.object({
  id: z.string(),
  legalBasis: z.string(),
  purpose: z.string(),
  retention: z.string(),
  title: z.string(),
});

export const privacyInventorySchema = z.object({
  categories: z.array(processingCategorySchema),
});

export type PrivacyInventory = z.infer<typeof privacyInventorySchema>;
export type ProcessingCategoryContract = z.infer<typeof processingCategorySchema>;

export const personalDataExportSchema = z.object({
  exportedAt: z.string().datetime(),
  inventory: z.array(processingCategorySchema),
  trips: z.array(
    z.object({
      destinationName: z.string().optional(),
      id: z.string(),
      name: z.string(),
    }),
  ),
  user: z.object({
    createdAt: z.string().datetime(),
    displayName: z.string(),
    id: z.string(),
    locale: z.string().optional(),
  }),
});

export type PersonalDataExport = z.infer<typeof personalDataExportSchema>;

export const correctProfileRequestSchema = z.object({
  displayName: z.string().min(1).max(120),
});

export const deletionRequestSchema = z.object({
  kind: z.literal("DELETION"),
  purgeDueAt: z.string().datetime(),
  requestedAt: z.string().datetime(),
  status: z.enum(["ACCEPTED", "COMPLETED"]),
});
