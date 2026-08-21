import { describe, expect, it } from "vitest";

import {
  assessCurrentPosition,
  buildDelayChangeSet,
  createCurrentPositionContext,
} from "./position.js";
import { createTripItem } from "./trip-item.js";

const at = new Date("2026-08-20T12:00:00.000Z");

describe("foreground position context", () => {
  it("does not infer delay from stale or coarse accuracy and never looks like history", () => {
    const coarse = createCurrentPositionContext({
      accuracyMeters: 2500,
      latitude: 41.89,
      longitude: 12.49,
      observedAt: at,
    });
    const stale = createCurrentPositionContext({
      accuracyMeters: 20,
      latitude: 41.89,
      longitude: 12.49,
      observedAt: new Date(at.getTime() - 3 * 60 * 1000),
    });
    const fresh = createCurrentPositionContext({
      accuracyMeters: 18,
      latitude: 41.8902,
      longitude: 12.4922,
      observedAt: at,
    });
    expect(assessCurrentPosition(coarse, at).mayInferDelay).toBe(false);
    expect(assessCurrentPosition(stale, at).mayInferDelay).toBe(false);
    expect(assessCurrentPosition(stale, at).usability).toBe("stale");
    const assessed = assessCurrentPosition(fresh, at, {
      next: { latitude: 41.8942, longitude: 12.4746, name: "Roscioli" },
    });
    expect(assessed.mayInferDelay).toBe(true);
    expect(assessed.derivedLabel).toMatch(/min from next stop/);
    expect(JSON.stringify(assessed)).not.toMatch(/41\.8902/);
  });

  it("turns a manual delay into a proposal change set instead of completing an item", () => {
    const dinner = createTripItem({
      createdAt: at,
      createdByParticipantId: "owner-1",
      dayId: "day-1",
      id: "item-dinner",
      position: 1,
      startTime: "19:30",
      title: "Roscioli",
      tripId: "trip-1",
      type: "RESTAURANT",
    });
    const changeSet = buildDelayChangeSet({
      delayMinutes: 40,
      items: [dinner],
    });
    expect(changeSet.operations).toHaveLength(1);
    expect(changeSet.operations[0]?.type).toBe("UPDATE_SCHEDULE");
    expect(changeSet.operations[0]?.payload).toEqual({ startTime: "20:10" });
    expect(changeSet.summary).toMatch(/40 min/);
    expect(dinner.status).toBe("PLANNED");
  });
});
