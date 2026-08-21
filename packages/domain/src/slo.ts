const SAFE_CORRELATION_ID = /^[A-Za-z0-9._:-]{1,128}$/;
const SAFE_CORRELATION_KEYS = [
  "requestId",
  "operationId",
  "jobId",
  "tripId",
  "provider",
  "capability",
] as const;

export const SLO_WINDOW_DAYS = 30;
export const CORE_AVAILABILITY_SLO = 0.995;
export const CRITICAL_MUTATION_SLO = 0.995;
export const WORKER_RELIABILITY_SLO = 0.99;

export type ErrorBudgetAction =
  "continue" | "investigate" | "prioritize-reliability" | "pause-risky-releases";

export type OperationalMetricKind =
  "core_availability" | "critical_mutation" | "worker_job" | "provider_call" | "ambla_ai";

export type OperationalOutcome = "success" | "failure" | "recoverable" | "degraded";

export interface SafeCorrelation {
  readonly requestId?: string;
  readonly operationId?: string;
  readonly jobId?: string;
  readonly tripId?: string;
  readonly provider?: string;
  readonly capability?: string;
}

export interface OperationalMetric {
  readonly correlation: SafeCorrelation;
  readonly kind: OperationalMetricKind;
  readonly outcome: OperationalOutcome;
}

export interface SloRatio {
  readonly meetsSlo: boolean;
  readonly ratio: number;
  readonly samples: number;
}

export interface SloWindowSnapshot {
  readonly availability: SloRatio;
  readonly mutations: SloRatio;
  readonly worker: SloRatio;
}

export interface UserImpactAlert {
  readonly id:
    | "core-5xx"
    | "db-unavailable"
    | "api-unavailable"
    | "critical-auth-failure"
    | "worker-queue-stuck"
    | "critical-job-failure-burst"
    | "provider-spend-near-limit"
    | "backup-restore-failure";
  readonly runbook: string;
  readonly severity: "P1" | "P2";
  readonly userImpactFirst: true;
}

export const USER_IMPACT_ALERTS: readonly UserImpactAlert[] = [
  {
    id: "core-5xx",
    runbook: "docs/ops/SLO_Alerts_Runbook.md#core-5xx",
    severity: "P1",
    userImpactFirst: true,
  },
  {
    id: "db-unavailable",
    runbook: "docs/ops/SLO_Alerts_Runbook.md#db-unavailable",
    severity: "P1",
    userImpactFirst: true,
  },
  {
    id: "api-unavailable",
    runbook: "docs/ops/SLO_Alerts_Runbook.md#api-unavailable",
    severity: "P1",
    userImpactFirst: true,
  },
  {
    id: "critical-auth-failure",
    runbook: "docs/ops/SLO_Alerts_Runbook.md#critical-auth-failure",
    severity: "P1",
    userImpactFirst: true,
  },
  {
    id: "worker-queue-stuck",
    runbook: "docs/ops/SLO_Alerts_Runbook.md#worker-queue-stuck",
    severity: "P2",
    userImpactFirst: true,
  },
  {
    id: "critical-job-failure-burst",
    runbook: "docs/ops/SLO_Alerts_Runbook.md#critical-job-failure-burst",
    severity: "P2",
    userImpactFirst: true,
  },
  {
    id: "provider-spend-near-limit",
    runbook: "docs/ops/SLO_Alerts_Runbook.md#provider-spend-near-limit",
    severity: "P2",
    userImpactFirst: true,
  },
  {
    id: "backup-restore-failure",
    runbook: "docs/ops/SLO_Alerts_Runbook.md#backup-restore-failure",
    severity: "P1",
    userImpactFirst: true,
  },
];

export function createSafeCorrelation(input: Readonly<Record<string, unknown>>): SafeCorrelation {
  const correlation: Record<string, string> = {};
  for (const key of SAFE_CORRELATION_KEYS) {
    const value = input[key];
    if (typeof value === "string" && SAFE_CORRELATION_ID.test(value)) {
      correlation[key] = value;
    }
  }
  return correlation;
}

export function recordOperationalMetric(input: {
  readonly correlation?: Readonly<Record<string, unknown>>;
  readonly kind: OperationalMetricKind;
  readonly outcome: OperationalOutcome;
}): OperationalMetric {
  return {
    correlation: createSafeCorrelation(input.correlation ?? {}),
    kind: input.kind,
    outcome: input.outcome,
  };
}

export function errorBudgetConsumed(
  observedAvailability: number,
  slo = CORE_AVAILABILITY_SLO,
): number {
  const allowedUnavailability = 1 - slo;
  if (allowedUnavailability <= 0) {
    return observedAvailability < slo ? 1 : 0;
  }
  return Math.min(
    1,
    Math.max(0, Math.round(((1 - observedAvailability) / allowedUnavailability) * 10_000) / 10_000),
  );
}

export function errorBudgetAction(consumedRatio: number): ErrorBudgetAction {
  if (consumedRatio >= 1) {
    return "pause-risky-releases";
  }
  if (consumedRatio > 0.8) {
    return "prioritize-reliability";
  }
  if (consumedRatio >= 0.5) {
    return "investigate";
  }
  return "continue";
}

function ratio(successful: number, total: number, slo: number): SloRatio {
  const value = total === 0 ? 1 : successful / total;
  return { meetsSlo: value >= slo, ratio: value, samples: total };
}

export function summarizeSloWindow(
  samples: readonly Pick<OperationalMetric, "kind" | "outcome">[],
): SloWindowSnapshot {
  const availability = samples.filter((sample) => sample.kind === "core_availability");
  const mutations = samples.filter((sample) => sample.kind === "critical_mutation");
  const worker = samples.filter((sample) => sample.kind === "worker_job");

  return {
    availability: ratio(
      availability.filter((sample) => sample.outcome === "success").length,
      availability.length,
      CORE_AVAILABILITY_SLO,
    ),
    mutations: ratio(
      mutations.filter((sample) => sample.outcome === "success").length,
      mutations.length,
      CRITICAL_MUTATION_SLO,
    ),
    worker: ratio(
      worker.filter((sample) => sample.outcome === "success" || sample.outcome === "recoverable")
        .length,
      worker.length,
      WORKER_RELIABILITY_SLO,
    ),
  };
}
