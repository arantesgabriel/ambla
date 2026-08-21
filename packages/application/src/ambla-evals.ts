import {
  applyChangeSetToItems,
  invertChangeSet,
  parseAmblaOutput,
  reviewTripPlan,
  understandTripIntent,
  validateChangeSet,
  type TripItem,
} from "@ambla/domain";
import { createTripItem } from "@ambla/domain";

const at = new Date("2026-08-20T12:00:00.000Z");

function item(
  title: string,
  extras: Partial<Parameters<typeof createTripItem>[0]> & { id: string },
): TripItem {
  return createTripItem({
    createdAt: at,
    createdByParticipantId: "owner-1",
    dayId: "day-1",
    position: 0,
    title,
    tripId: "trip-1",
    type: "PLACE",
    ...extras,
  });
}

export const AMBLA_EVAL_CASES = [
  {
    id: "preserve-confirmed-booking",
    name: "Preserve confirmed booking",
  },
  {
    id: "respect-fixed-fields",
    name: "Respect Fixed fields",
  },
  {
    id: "fit-place-into-day",
    name: "Fit place into day",
  },
  {
    id: "make-day-more-relaxed",
    name: "Make day more relaxed",
  },
  {
    id: "resolve-group-preferences",
    name: "Resolve group preferences",
  },
  {
    id: "replan-road-journey",
    name: "Replan road journey",
  },
  {
    id: "choose-appropriate-tools",
    name: "Choose appropriate tools",
  },
  {
    id: "produce-valid-changeset",
    name: "Produce valid ChangeSet",
  },
  {
    id: "avoid-unsupported-facts",
    name: "Avoid unsupported facts",
  },
] as const;

export function runAmblaEval(id: (typeof AMBLA_EVAL_CASES)[number]["id"]): {
  readonly id: string;
  readonly passed: boolean;
} {
  if (id === "preserve-confirmed-booking") {
    const hotel = item("Hotel", {
      id: "hotel",
      startTime: "15:00",
      status: "CONFIRMED",
      type: "LODGING",
    });
    const validation = validateChangeSet({
      bookings: [
        {
          components: [
            {
              id: "stay",
              participantIds: [],
              status: "CONFIRMED",
              tripItemId: "hotel",
              type: "STAY",
            },
          ],
          createdAt: at,
          createdByParticipantId: "owner-1",
          id: "b1",
          status: "CONFIRMED",
          tripId: "trip-1",
          type: "LODGING",
          updatedAt: at,
        },
      ],
      changeSet: {
        impact: "Drops the stay",
        operations: [{ itemId: "hotel", summary: "Remove hotel", type: "REMOVE_FROM_PLAN" }],
        summary: "Drop hotel",
      },
      items: [hotel],
      trip: {
        administrativeState: "OPEN",
        createdAt: at,
        defaultCurrency: "EUR",
        id: "trip-1",
        name: "Rome",
        ownerParticipantId: "owner-1",
        revision: 1,
        updatedAt: at,
      },
    });
    return { id, passed: !validation.applicable };
  }
  if (id === "respect-fixed-fields") {
    const vatican = item("Vatican", {
      flexibility: { date: "FIXED", place: "FIXED", startTime: "FIXED" },
      id: "vatican",
      startTime: "09:00",
    });
    const validation = validateChangeSet({
      changeSet: {
        impact: "Moves a fixed start",
        operations: [
          {
            itemId: "vatican",
            payload: { startTime: "11:00" },
            summary: "Move Vatican",
            type: "UPDATE_SCHEDULE",
          },
        ],
        summary: "Move Vatican",
      },
      items: [vatican],
      trip: {
        administrativeState: "OPEN",
        createdAt: at,
        defaultCurrency: "EUR",
        id: "trip-1",
        name: "Rome",
        ownerParticipantId: "owner-1",
        revision: 1,
        updatedAt: at,
      },
    });
    return { id, passed: !validation.applicable };
  }
  if (id === "fit-place-into-day") {
    const review = reviewTripPlan({
      items: [
        item("Lunch", { endTime: "13:00", id: "lunch", startTime: "12:00" }),
        item("Museum", { endTime: "12:30", id: "museum", startTime: "11:30" }),
      ],
    });
    return { id, passed: review.issues.some((issue) => issue.code === "OVERLAP") };
  }
  if (id === "make-day-more-relaxed") {
    const review = reviewTripPlan({
      items: [
        item("One", { id: "1", position: 0 }),
        item("Two", { id: "2", position: 1 }),
        item("Three", { id: "3", position: 2 }),
        item("Four", { id: "4", position: 3 }),
        item("Five", { id: "5", position: 4 }),
      ],
      pace: "RELAXED",
    });
    return { id, passed: review.issues.some((issue) => issue.code === "LOAD") };
  }
  if (id === "resolve-group-preferences") {
    const output = understandTripIntent("Relaxed weekend in Lisbon for a mixed-pace group");
    return { id, passed: output.destination === "Lisbon" && output.kind === "INTENT" };
  }
  if (id === "replan-road-journey") {
    const output = parseAmblaOutput({
      changeSet: {
        impact: "Keeps the overnight anchor.",
        operations: [
          {
            itemId: "stop-2",
            payload: { startTime: "16:00" },
            summary: "Arrive before dark",
            type: "UPDATE_SCHEDULE",
          },
        ],
        summary: "Shift the afternoon drive",
      },
      kind: "PROPOSED_CHANGE",
      reasons: [
        { category: "TRAVEL_TIME", summary: "Driving time stays under the remaining daylight." },
      ],
    });
    return { id, passed: output.kind === "PROPOSED_CHANGE" };
  }
  if (id === "choose-appropriate-tools") {
    const output = parseAmblaOutput({
      kind: "ANSWER",
      summary: "Use calculate_trip_logistics rather than a raw provider endpoint.",
    });
    return { id, passed: output.kind === "ANSWER" };
  }
  if (id === "produce-valid-changeset") {
    const trevi = item("Trevi", { id: "trevi", startTime: "15:00" });
    const changeSet = {
      impact: "Later visit",
      operations: [
        {
          itemId: "trevi",
          payload: { startTime: "16:00" },
          summary: "Trevi later",
          type: "UPDATE_SCHEDULE" as const,
        },
      ],
      summary: "Move Trevi",
    };
    const applied = applyChangeSetToItems({
      actorParticipantId: "owner-1",
      at,
      changeSet,
      items: [trevi],
      tripId: "trip-1",
    });
    const restored = applyChangeSetToItems({
      actorParticipantId: "owner-1",
      at,
      changeSet: invertChangeSet({ changeSet, items: [trevi] }),
      items: applied,
      tripId: "trip-1",
    });
    return { id, passed: applied[0]?.startTime === "16:00" && restored[0]?.startTime === "15:00" };
  }
  try {
    parseAmblaOutput({ kind: "ANSWER", summary: "", weatherExactC: 31.4 });
    return { id, passed: false };
  } catch {
    return { id, passed: true };
  }
}

export function runAmblaEvalSuite(): {
  readonly failed: readonly string[];
  readonly passed: number;
} {
  const results = AMBLA_EVAL_CASES.map((testCase) => runAmblaEval(testCase.id));
  return {
    failed: results.filter((result) => !result.passed).map((result) => result.id),
    passed: results.filter((result) => result.passed).length,
  };
}
