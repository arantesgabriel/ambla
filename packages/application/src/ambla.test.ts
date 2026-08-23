import { describe, expect, it } from "vitest";
import type { User } from "@ambla/domain";

import { assembleRelevantAmblaContext, assertContextIsMinimized } from "./ambla-context.js";
import { runAmblaEvalSuite } from "./ambla-evals.js";
import { MemoryTripWorkspace } from "./memory-trip-workspace.js";
import { createFixtureAmblaAdapter } from "./provider-fixtures.test-support.js";
import { createTripCommands } from "./trips.js";

const ana: User = {
  authUserId: "auth-ana",
  createdAt: new Date("2026-08-20T12:00:00.000Z"),
  displayName: "Ana",
  id: "user-ana",
};

describe("Ambla context and ask", () => {
  it("asks without mutating and omits confirmation codes and coordinates from model context", async () => {
    const usage: unknown[] = [];
    const workspace = new MemoryTripWorkspace();
    const trips = createTripCommands({
      ambla: createFixtureAmblaAdapter({
        evidence: [{ detail: "Thursday still has open lunch." }],
        kind: "ANSWER",
        summary: "Thursday is lighter after lunch.",
      }),
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      onAmblaUsage: (event) => usage.push(event),
      workspace,
    });
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "EUR", name: "Rome" },
      user: ana,
    });
    const { day } = await trips.createDay({ title: "Day 1", tripId: trip.id, user: ana });
    const item = await trips.createItem({
      dayId: day.id,
      placeCandidate: {
        confidence: "TRUSTED_SOURCE",
        externalId: "ChIJcolosseum",
        latitude: 41.8902,
        longitude: 12.4922,
        name: "Colosseum",
        provider: "GOOGLE",
        source: {
          observedAt: new Date("2026-08-20T12:00:00.000Z"),
          provider: "GOOGLE",
          sourceType: "OFFICIAL_PROVIDER",
        },
      },
      title: "Colosseum",
      tripId: trip.id,
      type: "PLACE",
      user: ana,
    });
    await trips.createBooking({
      components: [{ startLocalTime: "19:40", timezone: "Europe/Rome" }],
      confirmationCode: "ABC123",
      status: "CONFIRMED",
      tripId: trip.id,
      type: "FLIGHT",
      user: ana,
    });
    const before = await trips.getTrip({ tripId: trip.id, user: ana });
    const asked = await trips.askAmbla({
      question: "What is still open on this day?",
      tripId: trip.id,
      user: ana,
    });
    const after = await trips.getTrip({ tripId: trip.id, user: ana });
    const context = assembleRelevantAmblaContext({
      bookings: before.bookings,
      constraints: [],
      days: before.days,
      items: before.items,
      participants: before.participants,
      priorities: [],
      travelLegs: before.travelLegs,
      trip: before.trip,
    });

    expect(asked.status).toBe("ready");
    expect(asked.output).toMatchObject({ kind: "ANSWER" });
    expect(after.trip.revision).toBe(before.trip.revision);
    expect(after.items.find((entry) => entry.id === item.item.id)?.title).toBe("Colosseum");
    expect(JSON.stringify(context)).not.toMatch(/ABC123|41\.8902|12\.4922/);
    assertContextIsMinimized(context);
    expect(JSON.stringify(usage[0])).not.toMatch(/ABC123|prompt|Colosseum/);
  });

  it("fails closed when Ambla is unconfigured and keeps the manual plan usable", async () => {
    const trips = createTripCommands({
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      workspace: new MemoryTripWorkspace(),
    });
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Lisbon" },
      user: ana,
    });
    const asked = await trips.askAmbla({
      question: "Is Friday too packed?",
      tripId: trip.id,
      user: ana,
    });
    expect(asked.status).toBe("unavailable");
    expect(asked.detail).toMatch(/manually/i);
    const loaded = await trips.getTrip({ tripId: trip.id, user: ana });
    expect(loaded.trip.administrativeState).toBe("OPEN");
  });

  it("rejects invalid structured output", async () => {
    const trips = createTripCommands({
      ambla: createFixtureAmblaAdapter("not-json-shape"),
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      workspace: new MemoryTripWorkspace(),
    });
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Lisbon" },
      user: ana,
    });
    const asked = await trips.askAmbla({
      question: "Summarize Friday",
      tripId: trip.id,
      user: ana,
    });
    expect(asked.status).toBe("invalid");
  });
});

describe("Ambla build, review and proposal apply", () => {
  it("understands intent before an account exists and reviews without changing the plan", async () => {
    const trips = createTripCommands({
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      workspace: new MemoryTripWorkspace(),
    });
    const planned = await trips.planWithAmbla({
      intent: "Long weekend in Lisbon 2026-09-18 to 2026-09-21",
    });
    expect(planned.understanding).toMatchObject({
      destination: "Lisbon",
      kind: "INTENT",
      startDate: "2026-09-18",
    });
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "EUR", destination: "Lisbon", name: "Lisbon together" },
      user: ana,
    });
    const { day } = await trips.createDay({ title: "Day 1", tripId: trip.id, user: ana });
    await trips.createItem({
      dayId: day.id,
      endTime: "11:00",
      startTime: "09:00",
      title: "Alfama",
      tripId: trip.id,
      type: "PLACE",
      user: ana,
    });
    await trips.createItem({
      dayId: day.id,
      endTime: "10:30",
      startTime: "09:30",
      title: "Tram",
      tripId: trip.id,
      type: "ACTIVITY",
      user: ana,
    });
    const before = await trips.getTrip({ tripId: trip.id, user: ana });
    const reviewed = await trips.reviewWithAmbla({ tripId: trip.id, user: ana });
    const after = await trips.getTrip({ tripId: trip.id, user: ana });
    expect(reviewed.review.issues.some((issue) => issue.code === "OVERLAP")).toBe(true);
    expect(after.trip.revision).toBe(before.trip.revision);
  });

  it("presents, applies and undoes a proposal without duplicating on retry", async () => {
    const workspace = new MemoryTripWorkspace();
    const trips = createTripCommands({
      workspace,
    });
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "EUR", name: "Rome" },
      user: ana,
    });
    const { day } = await trips.createDay({ title: "Day 1", tripId: trip.id, user: ana });
    const trevi = await trips.createItem({
      dayId: day.id,
      startTime: "15:00",
      title: "Trevi",
      tripId: trip.id,
      type: "PLACE",
      user: ana,
    });
    const vatican = await trips.createItem({
      dayId: day.id,
      flexibility: { date: "FIXED", place: "FIXED" },
      startTime: "09:00",
      title: "Vatican",
      tripId: trip.id,
      type: "PLACE",
      user: ana,
    });
    const presented = await trips.createProposal({
      changeSet: {
        impact: "Later fountain visit.",
        operations: [
          {
            itemId: trevi.item.id,
            payload: { startTime: "16:00" },
            summary: "Trevi 15:00 → 16:00",
            type: "UPDATE_SCHEDULE",
          },
        ],
        summary: "Move Trevi later",
      },
      tripId: trip.id,
      user: ana,
    });
    const applied = await trips.applyProposal({
      idempotencyKey: "apply-trevi",
      proposalId: presented.proposal.id,
      tripId: trip.id,
      user: ana,
    });
    const retry = await trips.applyProposal({
      idempotencyKey: "apply-trevi",
      proposalId: presented.proposal.id,
      tripId: trip.id,
      user: ana,
    });
    const loaded = await trips.getTrip({ tripId: trip.id, user: ana });
    expect(applied.proposal.status).toBe("APPLIED");
    expect(retry.proposal.id).toBe(applied.proposal.id);
    expect(loaded.items.find((item) => item.id === trevi.item.id)?.startTime).toBe("16:00");
    expect(loaded.items.find((item) => item.id === vatican.item.id)?.startTime).toBe("09:00");
    const history = await trips.getHistory({ tripId: trip.id, user: ana });
    expect(history[0]).toMatchObject({ executionSource: "AMBLA" });
    expect(history.filter((record) => record.summary === "Move Trevi later")).toHaveLength(1);

    const undone = await trips.undoProposal({
      proposalId: presented.proposal.id,
      tripId: trip.id,
      user: ana,
    });
    const restored = await trips.getTrip({ tripId: trip.id, user: ana });
    expect(undone.proposal.status).toBe("UNDONE");
    expect(restored.items.find((item) => item.id === trevi.item.id)?.startTime).toBe("15:00");
  });

  it("refuses a stale apply and keeps dismiss from mutating the trip", async () => {
    const trips = createTripCommands({
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      workspace: new MemoryTripWorkspace(),
    });
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "EUR", name: "Rome" },
      user: ana,
    });
    const { day } = await trips.createDay({ title: "Day 1", tripId: trip.id, user: ana });
    const trevi = await trips.createItem({
      dayId: day.id,
      startTime: "15:00",
      title: "Trevi",
      tripId: trip.id,
      type: "PLACE",
      user: ana,
    });
    const presented = await trips.createProposal({
      changeSet: {
        impact: "Later visit",
        operations: [
          {
            itemId: trevi.item.id,
            payload: { startTime: "16:00" },
            summary: "Trevi later",
            type: "UPDATE_SCHEDULE",
          },
        ],
        summary: "Move Trevi",
      },
      tripId: trip.id,
      user: ana,
    });
    await trips.createItem({
      dayId: day.id,
      title: "Gelato",
      tripId: trip.id,
      type: "CUSTOM",
      user: ana,
    });
    await expect(
      trips.applyProposal({
        proposalId: presented.proposal.id,
        tripId: trip.id,
        user: ana,
      }),
    ).rejects.toMatchObject({ name: "ConflictError" });
    const dismissed = await trips.dismissProposal({
      proposalId: presented.proposal.id,
      tripId: trip.id,
      user: ana,
    });
    const loaded = await trips.getTrip({ tripId: trip.id, user: ana });
    expect(dismissed.proposal.status).toBe("DISMISSED");
    expect(loaded.items.find((item) => item.id === trevi.item.id)?.startTime).toBe("15:00");
  });
});

describe("Ambla jobs and evals", () => {
  it("treats duplicate job delivery as one result and records a recoverable failure", async () => {
    const usage: unknown[] = [];
    const trips = createTripCommands({
      ambla: createFixtureAmblaAdapter({
        kind: "INSIGHT",
        reasons: [{ category: "LOGISTICS", summary: "Keep the transfer buffer." }],
        summary: "The itinerary has one tight transfer.",
      }),
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      enableAmblaComplex: true,
      onAmblaUsage: (event) => usage.push(event),
      workspace: new MemoryTripWorkspace(),
    });
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "EUR", name: "Rome" },
      user: ana,
    });
    const queued = await trips.enqueueAmblaJob({
      correlationId: "operation-123",
      kind: "REVIEW",
      tripId: trip.id,
      user: ana,
    });
    expect(queued.correlationId).toBe("operation-123");
    expect(queued.payload).toEqual({ tripId: trip.id });
    const first = await trips.processAmblaJob(queued.id);
    const second = await trips.processAmblaJob(queued.id);
    expect(first.status).toBe("SUCCEEDED");
    expect(first.resultJson).toContain("tight transfer");
    expect(usage).toHaveLength(1);
    expect(second.resultJson).toBe(first.resultJson);
    const disabled = createTripCommands({
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      workspace: new MemoryTripWorkspace(),
    });
    const other = await disabled.createPrivateTrip({
      draft: { defaultCurrency: "EUR", name: "Lisbon" },
      user: ana,
    });
    const failed = await disabled.enqueueAmblaJob({ kind: "BUILD", tripId: other.id, user: ana });
    expect(failed.status).toBe("FAILED");
    expect(failed.retryGuidance).toMatch(/turned off/i);
  });

  it("runs the representative eval suite against fixtures", () => {
    const suite = runAmblaEvalSuite();
    expect(suite.failed).toEqual([]);
    expect(suite.passed).toBe(9);
  });
});
