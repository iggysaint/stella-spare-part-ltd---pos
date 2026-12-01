import { roundMoney } from '../../utils/currency';

/**
 * Suggested cash amounts a customer might hand over for a given total:
 * the exact total, the next 50, the next 100, and the next 100 above total + 50.
 */
export function quickCashAmounts(total: number): number[] {
  const t = roundMoney(total);
  const ceilTo = (step: number, n: number) => Math.ceil(n / step) * step;
  const candidates = [
    t,
    ceilTo(50, t),
    ceilTo(100, t),
    ceilTo(100, t + 50),
  ].map((n) => roundMoney(n));
  const unique = [...new Set(candidates)].filter((n) => n >= t);
  return unique.sort((a, b) => a - b);
}
