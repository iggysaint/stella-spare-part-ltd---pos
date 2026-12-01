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
