import { describe, expect, it } from "vitest";

import { rankSmartStops, smartStopImpact } from "./smart-stop.js";

describe("smart stop ranking", () => {
  it("ranks ahead candidates and eliminates behind, closed, or excessive-detour options", () => {
    const ranked = rankSmartStops({
      candidates: [
        {
          categories: ["FUEL"],
          closed: false,
          detourMinutes: 18,
          explanation: "Fuel 18 min off route.",
          id: "far",
          minutesAhead: 20,
          name: "Far fuel",
        },
        {
          categories: ["COFFEE", "BATHROOM"],
          closed: false,
          detourMinutes: 4,
          explanation: "Coffee 22 min ahead.",
          id: "cafe",
          minutesAhead: 22,
          name: "Café da Serra",
          rating: 4.6,
        },
        {
          categories: ["COFFEE"],
          closed: false,
          detourMinutes: 2,
          explanation: "Already passed.",
          id: "behind",
          minutesAhead: -8,
          name: "Behind cafe",
        },
        {
          categories: ["MEAL"],
          closed: true,
          detourMinutes: 3,
          explanation: "Closed.",
          id: "closed",
          minutesAhead: 15,
          name: "Closed diner",
        },
        {
          categories: ["FUEL"],
          closed: false,
          detourMinutes: 3,
          explanation: "Fuel 12 min ahead.",
          id: "fuel",
          minutesAhead: 12,
          name: "Posto Bom",
        },
      ],
      combineNeeds: ["COFFEE", "BATHROOM"],
      detourTolerance: "MODERATE",
    });
    expect(ranked.map((candidate) => candidate.id)).toEqual(["cafe"]);
    expect(ranked[0]?.explanation).toMatch(/combines coffee \+ bathroom/i);
    const impact = smartStopImpact({
      candidate: ranked[0]!,
      currentArrival: "15:00",
    });
    expect(impact.kept[0]).toContain("15:00");
    expect(impact.changed[0]).toContain("22 min ahead");
  });
});
