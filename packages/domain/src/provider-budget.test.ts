import { describe, expect, it } from "vitest";

import {
  FEATURE_GATES,
  PROVIDER_BUDGET_THRESHOLDS,
  PROVIDER_FALLBACKS,
  allowProviderCall,
  evaluateProviderBudget,
  fallbackForProviderFailure,
  isExpensiveNonCriticalCapability,
} from "./provider-budget.js";

describe("provider budget policy", () => {
  it("maps monthly spend to alert, review, degrade, and block actions", () => {
    expect(PROVIDER_BUDGET_THRESHOLDS).toEqual({
      alert: 70,
      block: 100,
      degrade: 95,
      review: 85,
    });
    expect(evaluateProviderBudget({ limitUsd: "100.00", spentUsd: "69.99" })).toEqual({
      action: "none",
      percent: 69,
    });
    expect(evaluateProviderBudget({ limitUsd: "100.00", spentUsd: "70.00" }).action).toBe("alert");
    expect(evaluateProviderBudget({ limitUsd: "100.00", spentUsd: "85.00" }).action).toBe("review");
    expect(evaluateProviderBudget({ limitUsd: "100.00", spentUsd: "95.00" }).action).toBe(
      "degrade",
    );
    expect(evaluateProviderBudget({ limitUsd: "100.00", spentUsd: "100.00" }).action).toBe("block");
    expect(evaluateProviderBudget({ spentUsd: "40.00" }).action).toBe("none");
  });

  it("keeps core Trip capabilities available while expensive enrichment degrades then blocks", () => {
    expect(isExpensiveNonCriticalCapability("weather")).toBe(true);
    expect(isExpensiveNonCriticalCapability("fuel")).toBe(true);
    expect(isExpensiveNonCriticalCapability("ambla_complex")).toBe(true);
    expect(isExpensiveNonCriticalCapability("smart_stop_enrichment")).toBe(true);
    expect(isExpensiveNonCriticalCapability("places_search")).toBe(true);
    expect(isExpensiveNonCriticalCapability("trip_read")).toBe(false);
    expect(isExpensiveNonCriticalCapability("timeline")).toBe(false);
    expect(isExpensiveNonCriticalCapability("collaboration")).toBe(false);

    const degrade = allowProviderCall({
      action: "degrade",
      capability: "weather",
      gates: { [FEATURE_GATES.weatherEnrichment]: true },
    });
    expect(degrade.allowed).toBe(false);

    const stillSearch = allowProviderCall({
      action: "degrade",
      capability: "places_search",
      gates: {},
    });
    expect(stillSearch.allowed).toBe(true);

    const blockedSearch = allowProviderCall({
      action: "block",
      capability: "places_search",
      gates: {},
    });
    expect(blockedSearch.allowed).toBe(false);

    const core = allowProviderCall({
      action: "block",
      capability: "timeline",
      gates: {},
    });
    expect(core.allowed).toBe(true);
  });

  it("honors kill switches without taking the manual core offline", () => {
    expect(
      allowProviderCall({
        action: "none",
        capability: "ambla_complex",
        gates: { [FEATURE_GATES.amblaComplex]: false },
      }).allowed,
    ).toBe(false);
    expect(
      allowProviderCall({
        action: "none",
        capability: "collaboration",
        gates: {
          [FEATURE_GATES.amblaComplex]: false,
          [FEATURE_GATES.fuelPriceEnrichment]: false,
          [FEATURE_GATES.smartStopEnrichment]: false,
          [FEATURE_GATES.weatherEnrichment]: false,
        },
      }).allowed,
    ).toBe(true);
  });

  it("returns the documented fallback for each expected provider failure", () => {
    expect(fallbackForProviderFailure("openrouter")).toEqual({
      kind: "message",
      text: PROVIDER_FALLBACKS.openrouter,
    });
    expect(fallbackForProviderFailure("places")).toEqual({
      kind: "message",
      text: PROVIDER_FALLBACKS.places,
    });
    expect(fallbackForProviderFailure("routes")).toEqual({
      kind: "message",
      text: PROVIDER_FALLBACKS.routes,
    });
    expect(fallbackForProviderFailure("maps")).toEqual({
      kind: "message",
      text: PROVIDER_FALLBACKS.maps,
    });
    expect(fallbackForProviderFailure("location")).toEqual({
      kind: "message",
      text: PROVIDER_FALLBACKS.location,
    });
    expect(fallbackForProviderFailure("weather")).toEqual({ kind: "omit" });
    expect(fallbackForProviderFailure("fuel")).toEqual({
      kind: "message",
      text: PROVIDER_FALLBACKS.fuel,
    });
    expect(fallbackForProviderFailure("fx")).toEqual({
      kind: "message",
      text: PROVIDER_FALLBACKS.fx,
    });
    expect(fallbackForProviderFailure("connectivity")).toEqual({
      kind: "message",
      text: PROVIDER_FALLBACKS.connectivity,
    });
  });
});
