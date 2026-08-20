import { DomainError } from "./errors.js";

const isoCurrency = /^[A-Z]{3}$/;
const decimalAmount = /^-?\d+(?:\.\d{1,8})?$/;

export interface Money {
  readonly amount: string;
  readonly currency: string;
}

export function createMoney(input: { amount: string; currency: string }): Money {
  const currency = input.currency.trim().toUpperCase();
  const amount = input.amount.trim();
  if (!isoCurrency.test(currency)) {
    throw new DomainError("Money currency must be a 3-letter ISO code.");
  }
  if (!decimalAmount.test(amount) || amount.includes("e") || amount.includes("E")) {
    throw new DomainError("Money amount must be a decimal string.");
  }
  return { amount, currency };
}
