import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Sale } from '../../types';
import { formatCedi } from '../../utils/currency';

const getSales = vi.fn();
const getSaleById = vi.fn();
const getPaymentsBetween = vi.fn();
const getReport = vi.fn();
const printReceipt = vi.fn();

vi.mock('../../services/salesService', () => ({
  salesService: {
    getSales: (...a: unknown[]) => getSales(...a),
    getSaleById: (...a: unknown[]) => getSaleById(...a),
  },
}));
vi.mock('../../services/paymentService', () => ({
  paymentService: { getPaymentsBetween: (...a: unknown[]) => getPaymentsBetween(...a) },
}));
vi.mock('../../services/reportService', () => ({
  reportService: { getReport: (...a: unknown[]) => getReport(...a) },
}));
vi.mock('../../services/receiptService', () => ({
  receiptService: { printReceipt: (...a: unknown[]) => printReceipt(...a) },
}));

// Rendering 1000 past-sale rows makes the row-cap test slow under load; that test hides the list.
const pastSalesStub = vi.hoisted(() => ({ hidden: false }));
vi.mock('./PastSales', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./PastSales')>();
  const { createElement } = await import('react');
  return {
    ...actual,
    PastSales: (props: Parameters<typeof actual.PastSales>[0]) =>
      pastSalesStub.hidden ? null : createElement(actual.PastSales, props),
  };
});

import { TodayScreen } from './TodayScreen';
import { MAX_ROWS } from './drawer';

const cash: Sale = {
  id: 's1',
  receipt_number: 'R-001',
  customer_id: null,
  customer_name: null,
  total_amount: 405,
  discount_amount: 0,
  payment_method: 'CASH',
  amount_received: 500,
  amount_paid_now: 0,
  change_given: 95,
  outstanding_credit: 0,
  created_at: '2026-12-01T10:00:00Z',
  items: [
    { id: 'i1', sale_id: 's1', product_id: 'p1', product_name: 'Brake pad', quantity: 3, unit_price: 135, total_price: 405 },
  ],
};
const credit: Sale = {
  ...cash,
  id: 's2',
  receipt_number: 'R-002',
  customer_id: 'c1',
  customer_name: 'Kofi',
  total_amount: 300,
  payment_method: 'CREDIT',
  amount_received: 0,
  amount_paid_now: 50,
  change_given: 0,
  outstanding_credit: 250,
  items: [],
};

function pay(id: string, saleId: string | null, amount: number) {
  return {
    id,
    customer_id: 'c1',
    sale_id: saleId,
    type: 'PAYMENT',
    amount,
    balance_after: 0,
    payment_method: 'CASH',
    reference: null,
    notes: null,
    created_at: '2026-12-01T11:00:00Z',
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  pastSalesStub.hidden = false;
  getSales.mockResolvedValue([cash, credit]);
  getSaleById.mockResolvedValue(cash);
  getPaymentsBetween.mockResolvedValue([pay('p1', null, 100), pay('p2', 's2', 50)]);
  getReport.mockResolvedValue({
    period: 'today',
    totalSales: 705,
    transactionsCount: 2,
    cashSales: 405,
    creditSales: 300,
    totalOutstandingCredit: 250,
    topProducts: [{ id: 'p1', name: 'Brake pad', category: 'Brakes', quantitySold: 3, totalRevenue: 405 }],
  });
});

describe('TodayScreen', () => {
  it('drawer error offers Try again and reloads', async () => {
    getPaymentsBetween.mockRejectedValueOnce(new Error('offline'));
    render(<TodayScreen />);
    const drawer = screen.getByRole('region', { name: 'Cash in the drawer' });
    expect(await within(drawer).findByRole('alert')).toHaveTextContent(/drawer total could not load/i);
    await userEvent.click(within(drawer).getByRole('button', { name: 'Try again' }));
    expect(await within(drawer).findByText(formatCedi(555))).toBeInTheDocument();
  });

  it('report error offers Try again and reloads', async () => {
    getReport.mockRejectedValueOnce(new Error('offline'));
    render(<TodayScreen />);
    const report = screen.getByRole('region', { name: 'Sales report' });
    expect(await within(report).findByText(/report could not load/i)).toBeInTheDocument();
    await userEvent.click(within(report).getByRole('button', { name: 'Try again' }));
    expect(await within(report).findByText('Total sales')).toBeInTheDocument();
  });

  it('shows cash in the drawer without double counting linked payments', async () => {
    render(<TodayScreen />);
    const drawer = await screen.findByRole('region', { name: 'Cash in the drawer' });
    await within(drawer).findByText(formatCedi(555));
    expect(within(drawer).getByText(formatCedi(405))).toBeInTheDocument();
    expect(within(drawer).getByText(formatCedi(50))).toBeInTheDocument();
    expect(within(drawer).getByText(formatCedi(100))).toBeInTheDocument();
  });

  it('drawer shows a message instead of a total when sales hit the row cap', async () => {
    pastSalesStub.hidden = true;
    getSales.mockResolvedValue(Array.from({ length: MAX_ROWS }, (_, i) => ({ ...cash, id: `x${i}` })));
    render(<TodayScreen />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many sales to add up for this period.');
    const drawer = screen.getByRole('region', { name: 'Cash in the drawer' });
    expect(within(drawer).queryByText(/GH₵/)).not.toBeInTheDocument();
    await userEvent.click(within(screen.getByRole('group', { name: 'Period' })).getByRole('button', { name: 'All' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Too many sales to add up for this period. Choose Today, This week or This month.',
      ),
    );
  });

  it('shows credit given and top items', async () => {
    render(<TodayScreen />);
    expect(await screen.findByText('Credit given')).toBeInTheDocument();
    expect(await screen.findByRole('list', { name: 'Top items' })).toHaveTextContent('Brake pad');
  });

  it('shows an error, not a total, when payments fail to load', async () => {
    getPaymentsBetween.mockRejectedValue(new Error('offline'));
    render(<TodayScreen />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/drawer total could not load/i);
    const drawer = screen.getByRole('region', { name: 'Cash in the drawer' });
    expect(within(drawer).queryByText(/GH₵/)).not.toBeInTheDocument();
  });

  it('drawer refuses a total when sale_id is missing', async () => {
    const { sale_id: _drop, ...noSaleId } = pay('p1', null, 100);
    void _drop;
    getPaymentsBetween.mockResolvedValue([noSaleId]);
    render(<TodayScreen />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/drawer total could not load/i);
    const drawer = screen.getByRole('region', { name: 'Cash in the drawer' });
    expect(within(drawer).queryByText(/GH₵/)).not.toBeInTheDocument();
  });

  it('shows total sales and number of sales for the period', async () => {
    render(<TodayScreen />);
    const report = await screen.findByRole('region', { name: 'Sales report' });
    const total = await within(report).findByText('Total sales');
    expect(total.parentElement).toHaveTextContent(formatCedi(705));
    expect(within(report).getByText('Number of sales').parentElement).toHaveTextContent('2');
    expect(within(report).getByText('Credit given').parentElement).toHaveTextContent(formatCedi(300));
  });

  it('report shows a message instead of numbers when sales hit the row cap', async () => {
    getReport.mockResolvedValue({
      period: 'today',
      totalSales: 99999,
      transactionsCount: MAX_ROWS,
      cashSales: 99999,
      creditSales: 0,
      totalOutstandingCredit: 0,
      topProducts: [{ id: 'p1', name: 'Brake pad', category: 'Brakes', quantitySold: 3, totalRevenue: 405 }],
    });
    render(<TodayScreen />);
    const report = await screen.findByRole('region', { name: 'Sales report' });
    expect(await within(report).findByText('Too many sales to add up for this period.')).toBeInTheDocument();
    expect(within(report).queryByText('Total sales')).not.toBeInTheDocument();
    expect(within(report).queryByText('Credit given')).not.toBeInTheDocument();
    expect(within(report).queryByRole('list', { name: 'Top items' })).not.toBeInTheDocument();
    expect(within(report).queryByText(/GH₵/)).not.toBeInTheDocument();
  });

  it('reloads with the chosen period', async () => {
    render(<TodayScreen />);
    await screen.findByText(formatCedi(555));
    await userEvent.click(screen.getByRole('button', { name: 'This week' }));
    await waitFor(() => expect(getReport).toHaveBeenCalledWith('week'));
    expect(getSales).toHaveBeenCalledWith({ period: 'week' });
  });

  it('opens the sale given by initialSaleId with its items', async () => {
    render(<TodayScreen initialSaleId="s1" />);
    const dialog = await screen.findByRole('dialog');
    expect(getSaleById).toHaveBeenCalledWith('s1');
    expect(within(dialog).getByText(/3 × Brake pad/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Print receipt' }));
    expect(printReceipt).toHaveBeenCalledWith(cash);
  });

  it('filters past sales by credit', async () => {
    render(<TodayScreen />);
    await screen.findByText('R-001');
    await userEvent.click(screen.getByRole('button', { name: 'Credit' }));
    await waitFor(() =>
      expect(getSales).toHaveBeenCalledWith({ period: 'today', paymentMethod: 'CREDIT', searchQuery: '' }),
    );
  });

  it('reprints from a sale row', async () => {
    render(<TodayScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Print receipt R-002' }));
    expect(printReceipt).toHaveBeenCalledWith(credit);
  });
});
