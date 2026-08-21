import { describe, expect, it } from "vitest";

import {
  CORE_AVAILABILITY_SLO,
  CRITICAL_MUTATION_SLO,
  SLO_WINDOW_DAYS,
  USER_IMPACT_ALERTS,
  WORKER_RELIABILITY_SLO,
  createSafeCorrelation,
  errorBudgetAction,
  errorBudgetConsumed,
  recordOperationalMetric,
  summarizeSloWindow,
} from "./slo.js";

describe("Closed Alpha SLO and operational telemetry", () => {
  it("encodes rolling 30-day availability, mutation, and worker targets", () => {
    expect(SLO_WINDOW_DAYS).toBe(30);
    expect(CORE_AVAILABILITY_SLO).toBe(0.995);
    expect(CRITICAL_MUTATION_SLO).toBe(0.995);
    expect(WORKER_RELIABILITY_SLO).toBe(0.99);
  });

  it("maps error-budget consumption to 50/80/100 operator actions", () => {
    expect(errorBudgetAction(errorBudgetConsumed(1))).toBe("continue");
    expect(errorBudgetAction(errorBudgetConsumed(0.9975))).toBe("investigate");
    expect(errorBudgetAction(errorBudgetConsumed(0.9958))).toBe("prioritize-reliability");
    expect(errorBudgetAction(errorBudgetConsumed(0.995))).toBe("pause-risky-releases");
    expect(errorBudgetAction(errorBudgetConsumed(0.99))).toBe("pause-risky-releases");
  });

  it("treats expected provider degradation as non-core unavailability", () => {
    const snapshot = summarizeSloWindow([
      { kind: "core_availability", outcome: "success" },
      { kind: "core_availability", outcome: "success" },
      { kind: "provider_call", outcome: "degraded" },
      { kind: "ambla_ai", outcome: "degraded" },
      { kind: "worker_job", outcome: "recoverable" },
      { kind: "worker_job", outcome: "success" },
      { kind: "critical_mutation", outcome: "success" },
    ]);

    expect(snapshot.availability.ratio).toBe(1);
    expect(snapshot.availability.meetsSlo).toBe(true);
    expect(snapshot.worker.ratio).toBe(1);
    expect(snapshot.worker.meetsSlo).toBe(true);
  });

  it("keeps correlation metadata free of private payloads", () => {
    const correlation = createSafeCorrelation({
      capability: "places_search",
      jobId: "job-123",
      operationId: "operation-123",
      prompt: "PRIVATE-PROMPT",
      provider: "google",
      requestId: "request-123",
      shareToken: "SHARE-SECRET",
      tripId: "trip-123",
    });

    expect(correlation).toEqual({
      capability: "places_search",
      jobId: "job-123",
      operationId: "operation-123",
      provider: "google",
      requestId: "request-123",
      tripId: "trip-123",
    });

    const metric = recordOperationalMetric({
      correlation: { ...correlation, prompt: "still-private" },
      kind: "provider_call",
      outcome: "degraded",
    });
    expect(JSON.stringify(metric)).not.toContain("still-private");
    expect(JSON.stringify(metric)).not.toContain("PRIVATE-PROMPT");
    expect(JSON.stringify(metric)).not.toContain("SHARE-SECRET");
  });

  it("lists user-impact-first alerts for core, budget, backup, and worker backlog", () => {
    expect(USER_IMPACT_ALERTS.map((alert) => alert.id)).toEqual([
      "core-5xx",
      "db-unavailable",
      "api-unavailable",
      "critical-auth-failure",
      "worker-queue-stuck",
      "critical-job-failure-burst",
      "provider-spend-near-limit",
      "backup-restore-failure",
    ]);
    expect(USER_IMPACT_ALERTS.every((alert) => alert.userImpactFirst)).toBe(true);
  });
});
