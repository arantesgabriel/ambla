import { z } from "zod";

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
    defaultCurrency: z.string().regex(/^[A-Z]{3}$/).default("USD"),
    destination: z.string().min(1).optional(),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    name: z.string().min(1),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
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
export const tripItemStatusSchema = z.enum(["IDEA", "PLANNED", "CONFIRMED", "COMPLETED", "SKIPPED"]);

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
  dayId: z.string().optional(),
  destinationId: z.string().optional(),
  durationMinutes: z.number().int().optional(),
  endTime: z.string().optional(),
  id: z.string(),
  notes: z.string().optional(),
  position: z.number().int(),
  scheduledDate: z.string().optional(),
  startTime: z.string().optional(),
  status: tripItemStatusSchema,
  title: z.string(),
  type: tripItemTypeSchema,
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
  phase: tripPhaseSchema,
  revision: z.number().int(),
  timeline: timelineSchema,
  trip: tripSummarySchema,
});

export type TripDetail = z.infer<typeof tripDetailSchema>;

export const createDayRequestSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  title: z.string().min(1).optional(),
});

export const createDestinationRequestSchema = z.object({
  name: z.string().min(1),
  placeId: z.string().min(1).optional(),
});

export const createItemRequestSchema = z.object({
  dayId: z.string().optional(),
  durationMinutes: z.number().int().positive().optional(),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  notes: z.string().optional(),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  title: z.string().min(1),
  type: tripItemTypeSchema,
});

export const updateItemRequestSchema = createItemRequestSchema.partial().extend({
  dayId: z.string().nullable().optional(),
  destinationId: z.string().nullable().optional(),
  durationMinutes: z.number().int().positive().nullable().optional(),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),
  notes: z.string().nullable().optional(),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),
});

export const moveItemRequestSchema = z.object({
  dayId: z.string().nullable().optional(),
  direction: z.enum(["up", "down"]).optional(),
});

