import type { CreditTransaction, CreditTransactionType, Customer } from '../../types';
import { roundMoney } from '../../utils/currency';

/** What all customers owe together: only positive balances count. */
export function totalOwed(customers: Customer[]): number {
  return roundMoney(
    customers.reduce((sum, c) => {
      const owed = roundMoney(c.outstanding_balance);
      return owed > 0 ? sum + owed : sum;
    }, 0),
  );
}

function sumOf(transactions: CreditTransaction[], type: CreditTransactionType): number {
  return roundMoney(
    transactions.filter((t) => t.type === type).reduce((sum, t) => sum + (Number(t.amount) || 0), 0),
  );
}

export const totalCredit = (transactions: CreditTransaction[]) => sumOf(transactions, 'CREDIT_SALE');
export const totalPaid = (transactions: CreditTransaction[]) => sumOf(transactions, 'PAYMENT');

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
