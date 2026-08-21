export const PROVIDER_BUDGET_THRESHOLDS = {
  alert: 70,
  review: 85,
  degrade: 95,
  block: 100,
} as const;

export type ProviderBudgetAction = "none" | "alert" | "review" | "degrade" | "block";

export const FEATURE_GATES = {
  amblaComplex: "ambla_complex",
  fuelPriceEnrichment: "fuel_price_enrichment",
  smartStopEnrichment: "smart_stop_enrichment",
  weatherEnrichment: "weather_enrichment",
} as const;

export type FeatureGateName = (typeof FEATURE_GATES)[keyof typeof FEATURE_GATES];

export type ProviderCapability =
  | "ambla_complex"
  | "ambla_quick"
  | "collaboration"
  | "fuel"
  | "fx"
  | "location"
  | "maps"
  | "places_enrichment"
  | "places_search"
  | "routes"
  | "smart_stop_enrichment"
  | "smart_stop_search"
  | "timeline"
  | "trip_read"
  | "weather";

export type ProviderFailure =
  | "connectivity"
  | "fuel"
  | "fx"
  | "location"
  | "maps"
  | "openrouter"
  | "places"
  | "routes"
  | "weather";

export const PROVIDER_FALLBACKS = {
  connectivity:
    "You're offline. Your saved trip information is still available. Some live information may be unavailable.",
  fuel: "Price unavailable",
  fx: "Live FX is unavailable. The original amount stays primary.",
  location: "Location is unavailable. Today still works from the saved plan.",
  maps: "Map is unavailable. Every stop, time and action stays in the Timeline.",
  openrouter: "Ambla is unavailable. Continue planning manually.",
  places: "Places search is unavailable. Add the stop by name.",
  routes: "Live routing is unavailable. Your current plan is still readable.",
} as const;

export type ProviderFallback =
  { readonly kind: "omit" } | { readonly kind: "message"; readonly text: string };

const EXPENSIVE_NON_CRITICAL = new Set<ProviderCapability>([
  "ambla_complex",
  "ambla_quick",
  "fuel",
  "fx",
  "places_enrichment",
  "places_search",
  "routes",
  "smart_stop_enrichment",
  "smart_stop_search",
  "weather",
]);

const DEGRADE_FIRST = new Set<ProviderCapability>([
  "ambla_complex",
  "fuel",
  "places_enrichment",
  "smart_stop_enrichment",
  "weather",
]);

const GATE_FOR_CAPABILITY: Partial<Record<ProviderCapability, FeatureGateName>> = {
  ambla_complex: FEATURE_GATES.amblaComplex,
  fuel: FEATURE_GATES.fuelPriceEnrichment,
  smart_stop_enrichment: FEATURE_GATES.smartStopEnrichment,
  weather: FEATURE_GATES.weatherEnrichment,
};

const DECIMAL = /^(?:0|[1-9]\d*)(?:\.\d{1,8})?$/;

export function evaluateProviderBudget(input: {
  limitUsd?: string;
  spentUsd: string;
  thresholds?: Partial<{ alert: number; block: number; degrade: number; review: number }>;
}): { action: ProviderBudgetAction; percent: number } {
  if (input.limitUsd === undefined) {
    return { action: "none", percent: 0 };
  }
  const spent = toScaled(input.spentUsd);
  const limit = toScaled(input.limitUsd);
  const thresholds = {
    ...PROVIDER_BUDGET_THRESHOLDS,
    ...input.thresholds,
  };
  if (limit === 0n) {
    return { action: spent === 0n ? "none" : "block", percent: spent === 0n ? 0 : 100 };
  }
  const percent = Number((spent * 100n) / limit);
  if (meetsThreshold(spent, limit, thresholds.block)) {
    return { action: "block", percent };
  }
  if (meetsThreshold(spent, limit, thresholds.degrade)) {
    return { action: "degrade", percent };
  }
  if (meetsThreshold(spent, limit, thresholds.review)) {
    return { action: "review", percent };
  }
  if (meetsThreshold(spent, limit, thresholds.alert)) {
    return { action: "alert", percent };
  }
  return { action: "none", percent };
}

export function isExpensiveNonCriticalCapability(capability: ProviderCapability): boolean {
  return EXPENSIVE_NON_CRITICAL.has(capability);
}

export function allowProviderCall(input: {
  action: ProviderBudgetAction;
  capability: ProviderCapability;
  gates: Partial<Record<FeatureGateName, boolean>>;
}): { allowed: boolean } {
  const gate = GATE_FOR_CAPABILITY[input.capability];
  if (gate !== undefined && input.gates[gate] === false) {
    return { allowed: false };
  }
  if (!isExpensiveNonCriticalCapability(input.capability)) {
    return { allowed: true };
  }
  if (input.action === "block") {
    return { allowed: false };
  }
  if (input.action === "degrade" && DEGRADE_FIRST.has(input.capability)) {
    return { allowed: false };
  }
  return { allowed: true };
}

export function fallbackForProviderFailure(failure: ProviderFailure): ProviderFallback {
  if (failure === "weather") {
    return { kind: "omit" };
  }
  return { kind: "message", text: PROVIDER_FALLBACKS[failure] };
}

export function addUsdAmounts(left: string, right: string): string {
  return fromScaled(toScaled(left) + toScaled(right));
}

function meetsThreshold(spent: bigint, limit: bigint, percent: number): boolean {
  return spent * 100n >= limit * BigInt(percent);
}

function fromScaled(value: bigint): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const whole = absolute / 100_000_000n;
  const fraction = (absolute % 100_000_000n).toString().padStart(8, "0").replace(/0+$/, "");
  const digits = fraction.length === 0 ? `${whole}.00` : `${whole}.${fraction.padEnd(2, "0")}`;
  return negative ? `-${digits}` : digits;
}

function toScaled(value: string): bigint {
  const amount = value.trim();
  if (!DECIMAL.test(amount)) {
    throw new Error("Provider spend must be a non-negative decimal string.");
  }
  const [whole = "0", fraction = ""] = amount.split(".");
  const padded = `${fraction}00000000`.slice(0, 8);
  return BigInt(whole) * 100_000_000n + BigInt(padded);
}
