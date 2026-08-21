import { ProviderUnavailableError } from "./errors.js";

export interface FxQuote {
  readonly observedAt: Date;
  readonly rate: number;
  readonly source: "ECB";
}

export interface FxProvider {
  quote(from: string, to: string): Promise<FxQuote>;
}

export const ECB_DAILY_RATES_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";

export function createEcbFxAdapter(
  options: { fetchImplementation?: typeof fetch; timeoutMs?: number } = {},
): FxProvider {
  const fetchImplementation = options.fetchImplementation ?? fetch;
  return {
    async quote(from, to) {
      if (from === to) {
        return { observedAt: new Date(), rate: 1, source: "ECB" };
      }
      try {
        const response = await fetchImplementation(ECB_DAILY_RATES_URL, {
          signal: AbortSignal.timeout(options.timeoutMs ?? 5_000),
        });
        if (!response.ok) {
          throw new Error("ecb-unavailable");
        }
        const xml = await response.text();
        const table = new Map<string, number>([["EUR", 1]]);
        for (const match of xml.matchAll(/currency=["']([A-Z]{3})["']\s+rate=["']([0-9.]+)["']/g)) {
          table.set(match[1]!, Number.parseFloat(match[2]!));
        }
        const fromRate = table.get(from.toUpperCase());
        const toRate = table.get(to.toUpperCase());
        const date = xml.match(/time=["'](\d{4}-\d{2}-\d{2})["']/)?.[1];
        if (!fromRate || !toRate || !date) {
          throw new Error("ecb-rate-missing");
        }
        return {
          observedAt: new Date(`${date}T00:00:00.000Z`),
          rate: toRate / fromRate,
          source: "ECB",
        };
      } catch {
        throw new ProviderUnavailableError(
          "FX",
          "Live FX is unavailable. The original amount stays primary.",
        );
      }
    },
  };
}

export function createFixtureFxAdapter(quote: FxQuote): FxProvider {
  return {
    async quote() {
      return quote;
    },
  };
}

export function convertAmount(amount: string, rate: number): string {
  return (Number.parseFloat(amount) * rate).toFixed(2);
}
