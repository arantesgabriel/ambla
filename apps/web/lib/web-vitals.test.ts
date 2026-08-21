import { describe, expect, it, vi } from "vitest";

import {
  CORE_WEB_VITAL_TARGETS,
  observeCoreWebVitals,
  withinCoreWebVitalTarget,
} from "./web-vitals.js";

describe("core web vital targets", () => {
  it("keeps the canonical p75 budgets", () => {
    expect(CORE_WEB_VITAL_TARGETS).toEqual({ CLS: 0.1, INP: 200, LCP: 2500 });
    expect(withinCoreWebVitalTarget({ name: "LCP", value: 2500 })).toBe(true);
    expect(withinCoreWebVitalTarget({ name: "INP", value: 201 })).toBe(false);
  });

  it("observes LCP, INP and CLS without throwing when an entry type is missing", () => {
    const reported: Array<{ name: string; value: number }> = [];
    const observers: Array<{ disconnect: () => void; type: string }> = [];
    class FakeObserver {
      public constructor(private readonly callback: PerformanceObserverCallback) {}
      public observe(options: { type: string }): void {
        observers.push({ disconnect: vi.fn(), type: options.type });
        if (options.type === "event") {
          throw new Error("unsupported");
        }
        const entry =
          options.type === "largest-contentful-paint"
            ? ({ startTime: 1200 } as unknown as PerformanceEntry)
            : ({ hadRecentInput: false, value: 0.02 } as unknown as PerformanceEntry);
        this.callback({ getEntries: () => [entry] } as PerformanceObserverEntryList, this as never);
      }
      public disconnect(): void {}
    }

    const stop = observeCoreWebVitals((metric) => reported.push(metric), FakeObserver as never);
    stop();

    expect(reported).toEqual([
      { name: "LCP", value: 1200 },
      { name: "CLS", value: 0.02 },
    ]);
  });
});
