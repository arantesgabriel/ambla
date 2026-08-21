import { describe, expect, it } from "vitest";

import {
  applyChangeSetToItems,
  createAmblaProposal,
  dismissProposal,
  invertChangeSet,
  markProposalApplied,
  markProposalUndone,
  parseAmblaOutput,
  presentProposal,
  projectChangeDiff,
  reviewTripPlan,
  understandTripIntent,
  validateChangeSet,
} from "./ambla.js";
import { createBooking, createBookingComponent } from "./booking.js";
import { InvalidAmblaOutputError, InvalidProposalError } from "./errors.js";
import { createTravelConstraint } from "./profile.js";
import { createTravelLeg } from "./travel-leg.js";
import { createTripItem } from "./trip-item.js";
import { openPrivateTrip } from "./trip.js";

const at = new Date("2026-08-20T12:00:00.000Z");

function tripFixture() {
  return openPrivateTrip({
    createdAt: at,
    defaultCurrency: "EUR",
    id: "trip-1",
    name: "Rome",
    ownerParticipantId: "owner-1",
  });
}

function planned(title: string, extras: Partial<Parameters<typeof createTripItem>[0]> = {}) {
  return createTripItem({
    createdAt: at,
    createdByParticipantId: "owner-1",
    dayId: "day-1",
    id: extras.id ?? `${title}-id`,
    position: extras.position ?? 0,
    title,
    tripId: "trip-1",
    type: extras.type ?? "PLACE",
    ...extras,
  });
}

describe("Ambla structured outputs", () => {
  it("accepts an answer and insight and rejects unstructured text", () => {
    expect(
      parseAmblaOutput({
        evidence: [{ detail: "Thursday has two unplaced meals.", source: "trip-plan" }],
        kind: "ANSWER",
        summary: "Thursday still has open lunch.",
      }),
    ).toMatchObject({ kind: "ANSWER", summary: "Thursday still has open lunch." });
    expect(
      parseAmblaOutput({
        kind: "INSIGHT",
        reasons: [{ category: "TRAVEL_TIME", summary: "The afternoon crossing is 45 minutes." }],
        summary: "The day is front-loaded.",
      }),
    ).toMatchObject({ kind: "INSIGHT" });
    expect(() => parseAmblaOutput("just chat")).toThrow(InvalidAmblaOutputError);
    expect(() => parseAmblaOutput({ kind: "ANSWER" })).toThrow(InvalidAmblaOutputError);
  });

  it("turns natural-language intent into a reviewable understanding", () => {
    const understood = understandTripIntent("Long weekend in Lisbon 2026-09-18 to 2026-09-21");
    expect(understood).toMatchObject({
      destination: "Lisbon",
      endDate: "2026-09-21",
      kind: "INTENT",
      startDate: "2026-09-18",
    });
    expect(understood.questions).toEqual([]);
  });
});

describe("Trip review", () => {
  it("detects overlap, infeasible travel, tight intervals, load, zig-zag and closures", () => {
    const items = [
      planned("Colosseum", { id: "a", position: 0, startTime: "08:00", endTime: "10:00" }),
      planned("Forum", { id: "b", position: 1, startTime: "09:30", endTime: "11:00" }),
      planned("Trevi", { id: "c", position: 2, startTime: "11:05", endTime: "12:00" }),
      planned("Pantheon", { id: "d", position: 3, startTime: "12:30", endTime: "13:30" }),
      planned("Trastevere", { id: "e", position: 4, startTime: "14:00", endTime: "15:00" }),
      planned("Gianicolo", { id: "f", position: 5, startTime: "15:30", endTime: "16:30" }),
      planned("Testaccio", { id: "g", position: 6, startTime: "17:00", endTime: "18:00" }),
    ];
    const travelLegs = [
      createTravelLeg({
        createdByParticipantId: "owner-1",
        destinationItemId: "c",
        estimate: {
          confidence: "ESTIMATED",
          distanceMeters: 4000,
          durationSeconds: 40 * 60,
          live: false,
          source: {
            observedAt: at,
            provider: "GOOGLE",
            sourceType: "OFFICIAL_PROVIDER",
          },
        },
        id: "leg-1",
        originItemId: "b",
        tripId: "trip-1",
      }),
    ];
    const review = reviewTripPlan({
      constraints: [
        createTravelConstraint({
          id: "c1",
          scope: "TRIP",
          tripId: "trip-1",
          type: "earliest_start",
          value: "09:00",
        }),
      ],
      items,
      pace: "RELAXED",
      travelLegs,
    });
    expect(review.manualPlanUnchanged).toBe(true);
    expect(review.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining([
        "OVERLAP",
        "INFEASIBLE_TRAVEL",
        "INTERVAL",
        "LOAD",
        "ZIGZAG",
        "CLOSURE",
      ]),
    );
  });
});

describe("Ambla proposal lifecycle", () => {
  it("presents, diffs, dismisses and refuses stale apply without mutating items", () => {
    const items = [
      planned("Vatican", {
        flexibility: { date: "FIXED", place: "FIXED" },
        id: "vatican",
        startTime: "09:00",
      }),
      planned("Trevi", { id: "trevi", startTime: "15:00" }),
    ];
    const proposal = createAmblaProposal({
      baseRevision: 3,
      changeSet: {
        impact: "Less afternoon rushing.",
        operations: [
          {
            itemId: "trevi",
            payload: { startTime: "16:00" },
            summary: "Trevi 15:00 → 16:00",
            type: "UPDATE_SCHEDULE",
          },
        ],
        summary: "Move Trevi later",
      },
      createdAt: at,
      createdByParticipantId: "owner-1",
      id: "proposal-1",
      reasons: [{ category: "TRAVEL_TIME", summary: "Keeps 45 minutes of slack." }],
      tripId: "trip-1",
    });
    const presented = presentProposal(proposal, at);
    const diff = projectChangeDiff({
      changeSet: presented.changeSet,
      items,
      reasons: presented.reasons,
    });
    const dismissed = dismissProposal(presented, at);
    expect(presented.status).toBe("PRESENTED");
    expect(diff.kept).toContain("Vatican");
    expect(diff.changed).toEqual(["Trevi 15:00 → 16:00"]);
    expect(dismissed.status).toBe("DISMISSED");
    expect(items[1]?.startTime).toBe("15:00");
    expect(() =>
      markProposalApplied(dismissed, { appliedAt: at, inverseChangeSet: presented.changeSet }),
    ).toThrow(InvalidProposalError);
  });

  it("blocks a change that would move a fixed field or drop a confirmed booking", () => {
    const items = [
      planned("Hotel check-in", {
        flexibility: { date: "FIXED", startTime: "FIXED" },
        id: "hotel",
        startTime: "15:00",
        status: "CONFIRMED",
        type: "LODGING",
      }),
    ];
    const bookings = [
      createBooking({
        components: [
          createBookingComponent({
            id: "stay-1",
            tripItemId: "hotel",
            type: "STAY",
          }),
        ],
        createdAt: at,
        createdByParticipantId: "owner-1",
        id: "booking-1",
        status: "CONFIRMED",
        tripId: "trip-1",
        type: "LODGING",
      }),
    ];
    const blocked = validateChangeSet({
      bookings,
      changeSet: {
        impact: "Would drop the stay.",
        operations: [
          {
            itemId: "hotel",
            payload: { startTime: "18:00" },
            summary: "Move hotel",
            type: "UPDATE_SCHEDULE",
          },
          { itemId: "hotel", summary: "Remove hotel", type: "REMOVE_FROM_PLAN" },
        ],
        summary: "Unsafe edit",
      },
      items,
      trip: tripFixture(),
    });
    expect(blocked.applicable).toBe(false);
    expect(blocked.issues.join(" ")).toMatch(/fixed|confirmed booking/i);
  });

  it("applies a valid change set and undoes it through the inverse operations", () => {
    const items = [planned("Trevi", { id: "trevi", startTime: "15:00" })];
    const changeSet = {
      impact: "Later fountain visit.",
      operations: [
        {
          itemId: "trevi",
          payload: { startTime: "16:00" },
          summary: "Trevi 15:00 → 16:00",
          type: "UPDATE_SCHEDULE" as const,
        },
      ],
      summary: "Move Trevi later",
    };
    const applied = applyChangeSetToItems({
      actorParticipantId: "owner-1",
      at,
      changeSet,
      items,
      tripId: "trip-1",
    });
    expect(applied[0]?.startTime).toBe("16:00");
    const inverse = invertChangeSet({ changeSet, items });
    const restored = applyChangeSetToItems({
      actorParticipantId: "owner-1",
      at,
      changeSet: inverse,
      items: applied,
      tripId: "trip-1",
    });
    expect(restored[0]?.startTime).toBe("15:00");
    const proposal = markProposalUndone(
      markProposalApplied(
        presentProposal(
          createAmblaProposal({
            baseRevision: 1,
            changeSet,
            createdAt: at,
            createdByParticipantId: "owner-1",
            id: "proposal-2",
            tripId: "trip-1",
          }),
          at,
        ),
        { appliedAt: at, inverseChangeSet: inverse },
      ),
      at,
    );
    expect(proposal.status).toBe("UNDONE");
  });
});
