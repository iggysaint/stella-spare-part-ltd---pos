import { roundMoney } from '../utils/currency';

const PLAIN_AMOUNT = /^\d+(\.\d{1,2})?$/;

/**
 * Reads a money field strictly. Only plain positive numbers like "50" or
 * "12.50" pass; anything else ("12,50", "-5", "GH₵5", "0") is null. This
 * avoids parseCediInput turning "12,50" into 1250.
 */
export function parseAmountInput(raw: string): number | null {
  const text = raw.trim();
  if (!PLAIN_AMOUNT.test(text)) return null;
  const amount = roundMoney(Number(text));
  return amount > 0 ? amount : null;
}

export const AMOUNT_HINT = 'Enter an amount like 50 or 12.50';
