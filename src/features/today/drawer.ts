import type { CreditTransaction, Sale } from '../../types';
import { roundMoney } from '../../utils/currency';

/** Rows one Supabase query returns at most; a result this long may be cut off. */
export const MAX_ROWS = 1000;

export type DrawerSummary = {
  cashSales: number;
  paidUpfront: number;
  debtPayments: number;
  total: number;
};

/**
 * Cash the owner should find in the till.
 * Throws if a PAYMENT row has no sale_id field at all (undefined, not null): then
 * the query did not return the column and debt payments cannot be told apart
 * from upfront ones, so no total is safer than a wrong one.
 * Payments linked to a sale (sale_id set) are the upfront part of a credit sale,
 * already counted in paidUpfront, so only unlinked PAYMENT rows count as debt payments.
 */
export function drawerSummary(sales: Sale[], payments: CreditTransaction[]): DrawerSummary {
  let cashSales = 0;
  let paidUpfront = 0;
  let debtPayments = 0;
  for (const s of sales) {
    if (s.payment_method === 'CASH') cashSales = roundMoney(cashSales + s.total_amount);
    else if (s.payment_method === 'CREDIT') paidUpfront = roundMoney(paidUpfront + s.amount_paid_now);
  }
  for (const p of payments) {
    if (p.type === 'PAYMENT' && p.sale_id === undefined) {
      throw new Error('Payment row is missing sale_id; cannot add up the drawer.');
    }
    if (p.type === 'PAYMENT' && p.sale_id === null) debtPayments = roundMoney(debtPayments + p.amount);
  }
  return {
    cashSales,
    paidUpfront,
    debtPayments,
    total: roundMoney(cashSales + paidUpfront + debtPayments),
  };
}
