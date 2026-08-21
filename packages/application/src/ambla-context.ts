import type {
  Booking,
  ParticipantItemPriority,
  Place,
  TravelConstraint,
  TravelLeg,
  Trip,
  TripDay,
  TripItem,
  TripParticipant,
  TripProfile,
} from "@ambla/domain";

export interface RelevantAmblaContext {
  readonly bookings: readonly {
    readonly id: string;
    readonly status: Booking["status"];
    readonly type: Booking["type"];
  }[];
  readonly constraints: readonly {
    readonly scope: TravelConstraint["scope"];
    readonly type: string;
    readonly value: string;
  }[];
  readonly days: readonly {
    readonly date?: string;
    readonly id: string;
    readonly ordinal: number;
    readonly title?: string;
  }[];
  readonly items: readonly {
    readonly dayId?: string;
    readonly durationMinutes?: number;
    readonly endTime?: string;
    readonly flexibility: TripItem["flexibility"];
    readonly id: string;
    readonly priority?: ParticipantItemPriority["level"];
    readonly startTime?: string;
    readonly status: TripItem["status"];
    readonly title: string;
    readonly type: TripItem["type"];
  }[];
  readonly participants: readonly {
    readonly displayName: string;
    readonly id: string;
  }[];
  readonly profile?: {
    readonly budgetSensitivity?: TripProfile["budgetSensitivity"];
    readonly earliestStart?: string;
    readonly latestEnd?: string;
    readonly pace?: TripProfile["pace"];
  };
  readonly travelLegs: readonly {
    readonly destinationItemId: string;
    readonly durationMinutes?: number;
    readonly originItemId: string;
  }[];
  readonly trip: {
    readonly defaultCurrency: string;
    readonly id: string;
    readonly name: string;
    readonly revision: number;
  };
}

const SENSITIVE_CONTEXT = /confirmation|voucher|payment|email|phone|latitude|longitude|token/i;

export function assembleRelevantAmblaContext(input: {
  bookings: readonly Booking[];
  constraints: readonly TravelConstraint[];
  days: readonly TripDay[];
  items: readonly TripItem[];
  participants: readonly TripParticipant[];
  places?: readonly Place[];
  priorities: readonly ParticipantItemPriority[];
  profile?: TripProfile;
  travelLegs: readonly TravelLeg[];
  trip: Trip;
}): RelevantAmblaContext {
  const visible = input.items.filter((item) => item.deletedAt === undefined);
  const priorityByItem = new Map<string, ParticipantItemPriority["level"]>();
  for (const priority of input.priorities) {
    if (!priorityByItem.has(priority.tripItemId) || priority.level === "MUST_SEE") {
      priorityByItem.set(priority.tripItemId, priority.level);
    }
  }
  return {
    bookings: input.bookings.map((booking) => ({
      id: booking.id,
      status: booking.status,
      type: booking.type,
    })),
    constraints: input.constraints.map((constraint) => ({
      scope: constraint.scope,
      type: constraint.type,
      value: constraint.value,
    })),
    days: input.days.map((day) => ({
      id: day.id,
      ordinal: day.ordinal,
      ...(day.date === undefined ? {} : { date: day.date }),
      ...(day.title === undefined ? {} : { title: day.title }),
    })),
    items: visible.map((item) => ({
      flexibility: item.flexibility,
      id: item.id,
      status: item.status,
      title: item.title,
      type: item.type,
      ...(item.dayId === undefined ? {} : { dayId: item.dayId }),
      ...(item.durationMinutes === undefined ? {} : { durationMinutes: item.durationMinutes }),
      ...(item.endTime === undefined ? {} : { endTime: item.endTime }),
      ...(item.startTime === undefined ? {} : { startTime: item.startTime }),
      ...(priorityByItem.get(item.id)
        ? { priority: priorityByItem.get(item.id) as ParticipantItemPriority["level"] }
        : {}),
    })),
    participants: input.participants
      .filter((participant) => participant.state === "ACTIVE")
      .map((participant) => ({
        displayName: participant.displayName,
        id: participant.id,
      })),
    travelLegs: input.travelLegs.map((leg) => ({
      destinationItemId: leg.destinationItemId,
      originItemId: leg.originItemId,
      ...(leg.estimate === undefined
        ? {}
        : { durationMinutes: Math.round(leg.estimate.durationSeconds / 60) }),
    })),
    trip: {
      defaultCurrency: input.trip.defaultCurrency,
      id: input.trip.id,
      name: input.trip.name,
      revision: input.trip.revision,
    },
    ...(input.profile
      ? {
          profile: {
            ...(input.profile.budgetSensitivity === undefined
              ? {}
              : { budgetSensitivity: input.profile.budgetSensitivity }),
            ...(input.profile.earliestStart === undefined
              ? {}
              : { earliestStart: input.profile.earliestStart }),
            ...(input.profile.latestEnd === undefined
              ? {}
              : { latestEnd: input.profile.latestEnd }),
            ...(input.profile.pace === undefined ? {} : { pace: input.profile.pace }),
          },
        }
      : {}),
  };
}

export function assertContextIsMinimized(context: RelevantAmblaContext): void {
  const serialized = JSON.stringify(context);
  if (SENSITIVE_CONTEXT.test(serialized)) {
    throw new Error("Ambla context includes data that must not be sent to a model.");
  }
}

export function contextInstructions(context: RelevantAmblaContext, question: string): string {
  assertContextIsMinimized(context);
  return [`Question: ${question}`, `Trip facts: ${JSON.stringify(context)}`].join("\n");
}
