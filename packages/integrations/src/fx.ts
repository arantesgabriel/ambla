import { ProviderUnavailableError } from "./errors.js";

export interface FxQuote {
  readonly observedAt: Date;
  readonly rate: number;
  readonly source: "ECB";
}

export interface FxProvider {
  quote(from: string, to: string): Promise<FxQuote>;
}

export function createEcbFxAdapter(): FxProvider {
  return {
    async quote(from, to) {
      if (from === to) {
        return { observedAt: new Date(), rate: 1, source: "ECB" };
      }
      throw new ProviderUnavailableError(
        "FX",
        "Live FX is unavailable. The original amount stays primary.",
      );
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
