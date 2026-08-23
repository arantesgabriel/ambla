import type { EvidenceLevel, PlaceCandidate, RouteEstimate, SourceReference } from "@ambla/domain";

export interface AmblaCompletionRequest {
  readonly capability: "answer" | "insight" | "suggestion" | "build" | "review" | "proposal";
  readonly instructions: string;
  readonly schemaName: string;
}

export interface AmblaUsageTelemetry {
  readonly capability: AmblaCompletionRequest["capability"];
  readonly errorCategory?: string;
  readonly inputTokens?: number;
  readonly latencyMs: number;
  readonly model: string;
  readonly outputTokens?: number;
  readonly provider: string;
  readonly structuredOutputValid?: boolean;
}

export interface AmblaModelProvider {
  complete(request: AmblaCompletionRequest): Promise<{
    readonly output: unknown;
    readonly telemetry: AmblaUsageTelemetry;
  }>;
}

export interface FuelPriceObservation {
  readonly amount?: string;
  readonly available: boolean;
  readonly currency?: string;
  readonly fuelType?: string;
  readonly label: string;
  readonly observedAt?: Date;
  readonly source?: SourceReference;
}

export interface FuelPriceProvider {
  observe(input: { latitude: number; longitude: number }): Promise<FuelPriceObservation>;
}

export interface FxProvider {
  quote(
    from: string,
    to: string,
  ): Promise<{
    readonly observedAt: Date;
    readonly rate: number;
    readonly source: "ECB";
  }>;
}

export interface InboxUrlFetcher {
  fetchUrl(
    url: string,
  ): Promise<{ readonly excerpt?: string; readonly title?: string } | undefined>;
}

export interface AlongRouteCandidate extends PlaceCandidate {
  readonly closed?: boolean;
  readonly detourMinutes: number;
  readonly minutesAhead: number;
}

export interface AlongRouteQuery {
  readonly categories: readonly string[];
  readonly destination: { latitude: number; longitude: number };
  readonly encodedPolyline: string;
  readonly origin: { latitude: number; longitude: number };
  readonly routeDurationMinutes: number;
}

export interface PlaceSearchProvider {
  searchAlongRoute?(query: AlongRouteQuery): Promise<AlongRouteCandidate[]>;
  searchText(query: string): Promise<PlaceCandidate[]>;
}

export interface PlaceDetailsProvider {
  enrich?(
    externalId: string,
  ): Promise<
    | { readonly closed?: boolean; readonly priceLevel?: number; readonly rating?: number }
    | undefined
  >;
  lookup(externalId: string): Promise<{ readonly timezone?: string } | undefined>;
}

export interface RoutingProvider {
  compute(query: {
    readonly destination: { latitude: number; longitude: number };
    readonly origin: { latitude: number; longitude: number };
  }): Promise<RouteEstimate>;
}

export interface WeatherProvider {
  observe(input: { latitude: number; longitude: number }): Promise<{
    readonly confidence: EvidenceLevel;
    readonly observedAt: Date;
    readonly source: SourceReference;
    readonly summary: string;
  }>;
}

export function convertAmount(amount: string, rate: number): string {
  return (Number.parseFloat(amount) * rate).toFixed(2);
}

export function unavailableFuelPrice(label: string): FuelPriceObservation {
  return { available: false, label };
}
