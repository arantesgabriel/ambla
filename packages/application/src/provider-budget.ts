import {
  createOpaqueId,
  FEATURE_GATES,
  addUsdAmounts,
  allowProviderCall,
  evaluateProviderBudget,
  type FeatureGateName,
  type ProviderBudgetAction,
  type ProviderCapability,
} from "@ambla/domain";

import type { Clock } from "./identity.js";

export interface ProviderSpendRecord {
  readonly cacheOutcome?: string;
  readonly capability: ProviderCapability;
  readonly createdAt: Date;
  readonly environment: string;
  readonly errorCategory?: string;
  readonly estimatedCostUsd: string;
  readonly id: string;
  readonly inputTokens?: number;
  readonly latencyMs?: number;
  readonly model?: string;
  readonly outputTokens?: number;
  readonly provider: string;
  readonly success: boolean;
  readonly tripId?: string;
  readonly userId?: string;
}

export type ProviderSpendInput = Omit<ProviderSpendRecord, "createdAt" | "environment" | "id"> & {
  readonly createdAt?: Date;
  readonly environment?: string;
  readonly id?: string;
};

export interface ProviderSpendStore {
  record(event: ProviderSpendRecord): Promise<void>;
  sumMonth(input: { environment: string; monthEnd: Date; monthStart: Date }): Promise<string>;
}

export interface ProviderBudgetSnapshot {
  readonly action: ProviderBudgetAction;
  readonly percent: number;
  readonly spentUsd: string;
}

export interface ProviderBudgetDecision {
  readonly action: ProviderBudgetAction;
  readonly allowed: boolean;
}

export interface ProviderBudgetGate {
  authorize(capability: ProviderCapability): Promise<ProviderBudgetDecision>;
  record(input: ProviderSpendInput): Promise<ProviderBudgetSnapshot>;
  snapshot(): Promise<ProviderBudgetSnapshot>;
}

export class MemoryProviderSpendStore implements ProviderSpendStore {
  public readonly events: ProviderSpendRecord[] = [];

  public async record(event: ProviderSpendRecord): Promise<void> {
    this.events.push(event);
  }

  public async sumMonth(input: {
    environment: string;
    monthEnd: Date;
    monthStart: Date;
  }): Promise<string> {
    return this.events
      .filter(
        (event) =>
          event.environment === input.environment &&
          event.createdAt >= input.monthStart &&
          event.createdAt < input.monthEnd,
      )
      .reduce((total, event) => addUsdAmounts(total, event.estimatedCostUsd), "0.00");
  }
}

export function utcMonthRange(now: Date): { monthEnd: Date; monthStart: Date } {
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return { monthEnd, monthStart };
}

export function createFeatureGates(
  flags: Partial<Record<FeatureGateName, boolean>> = {},
): Record<FeatureGateName, boolean> {
  return {
    [FEATURE_GATES.amblaComplex]: flags[FEATURE_GATES.amblaComplex] ?? false,
    [FEATURE_GATES.fuelPriceEnrichment]: flags[FEATURE_GATES.fuelPriceEnrichment] ?? false,
    [FEATURE_GATES.smartStopEnrichment]: flags[FEATURE_GATES.smartStopEnrichment] ?? false,
    [FEATURE_GATES.weatherEnrichment]: flags[FEATURE_GATES.weatherEnrichment] ?? false,
  };
}

export function createProviderBudgetGate(options: {
  clock?: Clock;
  environment: string;
  gates?: Partial<Record<FeatureGateName, boolean>>;
  limitUsd?: string;
  onAction?: (event: {
    action: ProviderBudgetAction;
    environment: string;
    percent: number;
    spentUsd: string;
  }) => void;
  store: ProviderSpendStore;
  thresholds?: Partial<{ alert: number; block: number; degrade: number; review: number }>;
}): ProviderBudgetGate {
  const clock = options.clock ?? { now: () => new Date() };
  const gates = createFeatureGates(options.gates);
  let lastAction: ProviderBudgetAction = "none";

  async function snapshot(): Promise<ProviderBudgetSnapshot> {
    const now = clock.now();
    const range = utcMonthRange(now);
    const spentUsd = await options.store.sumMonth({
      environment: options.environment,
      ...range,
    });
    const evaluated = evaluateProviderBudget({
      spentUsd,
      ...(options.limitUsd === undefined ? {} : { limitUsd: options.limitUsd }),
      ...(options.thresholds === undefined ? {} : { thresholds: options.thresholds }),
    });
    return { ...evaluated, spentUsd };
  }

  function emit(snapshotValue: ProviderBudgetSnapshot): ProviderBudgetSnapshot {
    if (snapshotValue.action !== "none" && snapshotValue.action !== lastAction) {
      lastAction = snapshotValue.action;
      options.onAction?.({
        action: snapshotValue.action,
        environment: options.environment,
        percent: snapshotValue.percent,
        spentUsd: snapshotValue.spentUsd,
      });
    }
    return snapshotValue;
  }

  return {
    async authorize(capability) {
      const current = await snapshot();
      return {
        action: current.action,
        allowed: allowProviderCall({
          action: current.action,
          capability,
          gates,
        }).allowed,
      };
    },
    async record(input) {
      const now = clock.now();
      await options.store.record({
        capability: input.capability,
        createdAt: input.createdAt ?? now,
        environment: input.environment ?? options.environment,
        estimatedCostUsd: input.estimatedCostUsd,
        id: input.id ?? createOpaqueId(now.getTime()),
        provider: input.provider,
        success: input.success,
        ...(input.cacheOutcome === undefined ? {} : { cacheOutcome: input.cacheOutcome }),
        ...(input.errorCategory === undefined ? {} : { errorCategory: input.errorCategory }),
        ...(input.inputTokens === undefined ? {} : { inputTokens: input.inputTokens }),
        ...(input.latencyMs === undefined ? {} : { latencyMs: input.latencyMs }),
        ...(input.model === undefined ? {} : { model: input.model }),
        ...(input.outputTokens === undefined ? {} : { outputTokens: input.outputTokens }),
        ...(input.tripId === undefined ? {} : { tripId: input.tripId }),
        ...(input.userId === undefined ? {} : { userId: input.userId }),
      });
      return emit(await snapshot());
    },
    async snapshot() {
      return snapshot();
    },
  };
}
