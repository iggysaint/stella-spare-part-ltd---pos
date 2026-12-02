import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CreditTransaction, Customer } from '../../types';
import { formatCedi } from '../../utils/currency';

const getCustomers = vi.fn();
const getCustomerById = vi.fn();
const addCustomer = vi.fn();
const updateCustomer = vi.fn();
const recordPayment = vi.fn();
const addCreditPurchase = vi.fn();
const getCustomerTransactions = vi.fn();

vi.mock('../../services/customerService', () => ({
  customerService: {
    getCustomers: (...a: unknown[]) => getCustomers(...a),
    getCustomerById: (...a: unknown[]) => getCustomerById(...a),
    addCustomer: (...a: unknown[]) => addCustomer(...a),
    updateCustomer: (...a: unknown[]) => updateCustomer(...a),
  },
}));
vi.mock('../../services/paymentService', () => ({
  paymentService: {
    recordPayment: (...a: unknown[]) => recordPayment(...a),
    addCreditPurchase: (...a: unknown[]) => addCreditPurchase(...a),
    getCustomerTransactions: (...a: unknown[]) => getCustomerTransactions(...a),
  },
}));

import { CustomersScreen } from './CustomersScreen';
import { CustomerDetail } from './CustomerDetail';
import { totalOwed } from './totals';
import { parseAmountInput } from '../../ui/money';
import { UNCONFIRMED_SAVE_MESSAGE as UNCONFIRMED } from '../../ui/errors';

function makeCustomer(overrides: Partial<Customer> = {}): Customer {
  return {
    id: 'c1',
    name: 'Kwabena Boateng',
    phone: '024 456 7890',
    outstanding_balance: 100,
    notes: '',
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function makeTx(overrides: Partial<CreditTransaction> = {}): CreditTransaction {
  return {
    id: 't1',
    customer_id: 'c1',
    sale_id: null,
    type: 'CREDIT_SALE',
    amount: 150,
    balance_after: 150,
    payment_method: null,
    reference: 'Credit Purchase',
    notes: 'Brake pads on credit',
    created_at: '2026-11-20T10:00:00Z',
    ...overrides,
  };
}

const kwabena = makeCustomer();
const txs = [
  makeTx({ id: 't2', type: 'PAYMENT', amount: 50, balance_after: 100, notes: 'Paid at counter', payment_method: 'CASH', reference: 'Cash Payment', created_at: '2026-11-25T10:00:00Z' }),
  makeTx(),
];

beforeEach(() => {
  [getCustomers, getCustomerById, addCustomer, updateCustomer, recordPayment, addCreditPurchase, getCustomerTransactions].forEach((m) =>
    m.mockReset(),
  );
  getCustomers.mockResolvedValue([
    kwabena,
    makeCustomer({ id: 'c2', name: 'Ama Mensah', outstanding_balance: 50.5 }),
    makeCustomer({ id: 'c3', name: 'Kofi Owusu', outstanding_balance: 0 }),
  ]);
  getCustomerById.mockResolvedValue(kwabena);
  getCustomerTransactions.mockResolvedValue(txs);
  recordPayment.mockResolvedValue({ transaction: makeTx({ type: 'PAYMENT' }), newBalance: 80 });
  addCreditPurchase.mockResolvedValue({ transaction: makeTx(), newBalance: 130 });
});

async function openDetail() {
  const user = userEvent.setup();
  const onClose = vi.fn();
  render(<CustomerDetail customerId="c1" onClose={onClose} />);
  await screen.findByRole('dialog', { name: 'Kwabena Boateng' });
  await screen.findByText('Brake pads on credit');
  return { user, onClose };
}

async function startPayment(user: ReturnType<typeof userEvent.setup>, amount: string) {
  await user.click(screen.getByRole('button', { name: 'Record payment' }));
  await user.type(screen.getByLabelText('Amount paid (GH₵)'), amount);
}

describe('totals', () => {
  it('totalOwed ignores zero and negative balances', () => {
    expect(
      totalOwed([
        makeCustomer({ outstanding_balance: 100.1 }),
        makeCustomer({ outstanding_balance: 0 }),
        makeCustomer({ outstanding_balance: -20 }),
        makeCustomer({ outstanding_balance: 50.2 }),
      ]),
    ).toBe(150.3);
    expect(totalOwed([])).toBe(0);
  });

  it('parseAmountInput accepts only plain positive numbers', () => {
    expect(parseAmountInput('50')).toBe(50);
    expect(parseAmountInput('12.50')).toBe(12.5);
    expect(parseAmountInput(' 20 ')).toBe(20);
    expect(parseAmountInput('12,50')).toBeNull();
    expect(parseAmountInput('1,250')).toBeNull();
    expect(parseAmountInput('-5')).toBeNull();
    expect(parseAmountInput('5.123')).toBeNull();
    expect(parseAmountInput('GH₵5')).toBeNull();
    expect(parseAmountInput('0')).toBeNull();
    expect(parseAmountInput('0.00')).toBeNull();
    expect(parseAmountInput('')).toBeNull();
  });
});

describe('CustomerDetail errors', () => {
  it('customer load error offers Try again and reloads', async () => {
    getCustomerById.mockRejectedValueOnce(new Error('offline'));
    render(<CustomerDetail customerId="c1" onClose={vi.fn()} />);
    expect(await screen.findByText(/This customer could not load/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('dialog', { name: 'Kwabena Boateng' })).toBeInTheDocument();
  });

  it('history error offers Try again and reloads', async () => {
    getCustomerTransactions.mockRejectedValueOnce(new Error('offline'));
    render(<CustomerDetail customerId="c1" onClose={vi.fn()} />);
    expect(await screen.findByText(/History could not load/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Brake pads on credit')).toBeInTheDocument();
  });
});

describe('CustomersScreen', () => {
  it('customers list error offers Try again and reloads', async () => {
    getCustomers.mockRejectedValueOnce(new Error('offline'));
    render(<CustomersScreen />);
    expect(await screen.findByText(/Customers could not load/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Ama Mensah')).toBeInTheDocument();
  });

  it('failed customer search keeps the header and offers Try again', async () => {
    let failSearch = true;
    getCustomers.mockImplementation(async (q?: string) => {
      if (q && failSearch) throw new Error('offline');
      return [kwabena, makeCustomer({ id: 'c2', name: 'Ama Mensah', outstanding_balance: 50.5 })];
    });
    const user = userEvent.setup();
    render(<CustomersScreen />);
    await screen.findByText('Ama Mensah');
    await user.type(screen.getByRole('searchbox'), 'Ama');
    expect(await screen.findByText(/The search could not load/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Customers owe you');
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
    failSearch = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Ama Mensah')).toBeInTheDocument();
    expect(screen.queryByText(/The search could not load/)).not.toBeInTheDocument();
  });

  it('header shows total owed', async () => {
    render(<CustomersScreen />);
    expect(
      await screen.findByRole('heading', { name: `Customers owe you ${formatCedi(150.5)}` }),
    ).toBeInTheDocument();
    expect(screen.getByText('Ama Mensah')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New customer' })).toBeInTheDocument();
  });

  it('header total stays the whole book while searching', async () => {
    const user = userEvent.setup();
    getCustomers.mockImplementation(async (q?: string) =>
      q ? [makeCustomer({ id: 'c2', name: 'Ama Mensah', outstanding_balance: 50.5 })] : [
        kwabena,
        makeCustomer({ id: 'c2', name: 'Ama Mensah', outstanding_balance: 50.5 }),
      ],
    );
    render(<CustomersScreen />);
    await screen.findByText('Kwabena Boateng');
    await user.type(screen.getByRole('searchbox'), 'ama');
    await waitFor(() => expect(screen.queryByText('Kwabena Boateng')).not.toBeInTheDocument());
    expect(screen.getByRole('heading', { name: `Customers owe you ${formatCedi(150.5)}` })).toBeInTheDocument();
  });

  it('new customer saves name and phone', async () => {
    const user = userEvent.setup();
    addCustomer.mockResolvedValue(makeCustomer({ id: 'c9', name: 'Yaw Darko', outstanding_balance: 0 }));
    getCustomerById.mockResolvedValue(makeCustomer({ id: 'c9', name: 'Yaw Darko', outstanding_balance: 0 }));
    getCustomerTransactions.mockResolvedValue([]);
    render(<CustomersScreen />);
    await screen.findByText('Kwabena Boateng');
    await user.click(screen.getByRole('button', { name: 'New customer' }));
    const form = screen.getByRole('dialog', { name: 'New customer' });
    await user.click(within(form).getByRole('button', { name: 'Save customer' }));
    expect(within(form).getByRole('alert')).toHaveTextContent('Enter the customer name');
    expect(addCustomer).not.toHaveBeenCalled();
    await user.type(within(form).getByLabelText('Name'), '  Yaw Darko ');
    await user.type(within(form).getByLabelText('Phone'), '0244000000');
    await user.click(within(form).getByRole('button', { name: 'Save customer' }));
    expect(addCustomer).toHaveBeenCalledTimes(1);
    expect(addCustomer).toHaveBeenCalledWith({ name: 'Yaw Darko', phone: '0244000000', notes: '' });
    expect(await screen.findByRole('dialog', { name: 'Yaw Darko' })).toBeInTheDocument();
  });

  it('new customer on a dropped connection asks to search before adding again', async () => {
    const user = userEvent.setup();
    addCustomer.mockRejectedValue(new TypeError('Failed to fetch'));
    render(<CustomersScreen />);
    await screen.findByText('Kwabena Boateng');
    await user.click(screen.getByRole('button', { name: 'New customer' }));
    const form = screen.getByRole('dialog', { name: 'New customer' });
    await user.type(within(form).getByLabelText('Name'), 'Yaw Darko');
    const callsBefore = getCustomers.mock.calls.length;
    getCustomers.mockResolvedValue([makeCustomer({ id: 'c9', name: 'Yaw Darko', outstanding_balance: 0 })]);
    await user.click(within(form).getByRole('button', { name: 'Save customer' }));
    expect(
      await screen.findByText("We couldn't confirm this customer was saved. Search for them before adding again."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Not saved/)).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'New customer' })).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText('Find a customer by name or phone')).toHaveValue('Yaw Darko');
    await waitFor(() => expect(getCustomers.mock.calls.length).toBeGreaterThan(callsBefore));
    expect(await screen.findByText('Yaw Darko')).toBeInTheDocument();
    expect(addCustomer).toHaveBeenCalledTimes(1);
  });

  it('new customer refused by the server says Not saved and keeps the form', async () => {
    const user = userEvent.setup();
    addCustomer.mockRejectedValue(new Error('Phone already used'));
    render(<CustomersScreen />);
    await screen.findByText('Kwabena Boateng');
    await user.click(screen.getByRole('button', { name: 'New customer' }));
    const form = screen.getByRole('dialog', { name: 'New customer' });
    await user.type(within(form).getByLabelText('Name'), 'Yaw Darko');
    await user.click(within(form).getByRole('button', { name: 'Save customer' }));
    expect(await within(form).findByText('Not saved. Phone already used')).toBeInTheDocument();
  });

  it('refreshes balances after closing a customer', async () => {
    const user = userEvent.setup();
    render(<CustomersScreen />);
    await user.click(await screen.findByRole('button', { name: /Kwabena Boateng/ }));
    await screen.findByRole('dialog', { name: 'Kwabena Boateng' });
    const callsBefore = getCustomers.mock.calls.length;
    getCustomers.mockResolvedValue([makeCustomer({ outstanding_balance: 80 })]);
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(await screen.findByRole('heading', { name: `Customers owe you ${formatCedi(80)}` })).toBeInTheDocument();
    expect(getCustomers.mock.calls.length).toBeGreaterThan(callsBefore);
  });
});

describe('CustomerDetail', () => {
  it('shows balance, total credit and total paid', async () => {
    await openDetail();
    expect(screen.getByTestId('current-balance')).toHaveTextContent(formatCedi(100));
    expect(screen.getByTestId('total-credit')).toHaveTextContent(formatCedi(150));
    expect(screen.getByTestId('total-paid')).toHaveTextContent(formatCedi(50));
  });

  it('record payment confirms amount before saving', async () => {
    const { user } = await openDetail();
    await startPayment(user, '20');
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    expect(recordPayment).not.toHaveBeenCalled();
    const confirm = screen.getByRole('alertdialog', { name: 'Is this amount correct?' });
    expect(within(confirm).getByText(formatCedi(20))).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Yes, save' }));
    expect(recordPayment).toHaveBeenCalledTimes(1);
    expect(recordPayment).toHaveBeenCalledWith({ customerId: 'c1', amount: 20, notes: undefined });
  });

  it('record payment saves once on double tap', async () => {
    let resolve!: (v: unknown) => void;
    recordPayment.mockReturnValue(new Promise((r) => (resolve = r)));
    const { user } = await openDetail();
    await startPayment(user, '20');
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    const yes = screen.getByRole('button', { name: 'Yes, save' });
    fireEvent.click(yes);
    fireEvent.click(yes);
    expect(recordPayment).toHaveBeenCalledTimes(1);
    resolve({ transaction: makeTx({ type: 'PAYMENT' }), newBalance: 80 });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(recordPayment).toHaveBeenCalledTimes(1);
  });

  it('cannot close while a payment is saving', async () => {
    let resolve!: (v: unknown) => void;
    recordPayment.mockReturnValue(new Promise((r) => (resolve = r)));
    const { user, onClose } = await openDetail();
    await startPayment(user, '20');
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
    resolve({ transaction: makeTx({ type: 'PAYMENT' }), newBalance: 80 });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Close' })).toBeEnabled());
  });

  it('after a payment the balance and history refresh', async () => {
    const { user } = await openDetail();
    getCustomerById.mockResolvedValue(makeCustomer({ outstanding_balance: 80 }));
    getCustomerTransactions.mockResolvedValue([
      makeTx({ id: 't3', type: 'PAYMENT', amount: 20, balance_after: 80, notes: 'Second payment', created_at: '2026-12-01T10:00:00Z' }),
      ...txs,
    ]);
    await startPayment(user, '20');
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    expect(await screen.findByText('Second payment')).toBeInTheDocument();
    expect(screen.getByTestId('current-balance')).toHaveTextContent(formatCedi(80));
    expect(screen.getByTestId('total-paid')).toHaveTextContent(formatCedi(70));
    expect(screen.getByRole('status')).toHaveTextContent(`Payment of ${formatCedi(20)} saved.`);
    expect(getCustomerTransactions).toHaveBeenCalledTimes(2);
  });

  it('rejects amounts that are not plain numbers', async () => {
    const { user } = await openDetail();
    await startPayment(user, '12,50');
    expect(screen.getByText('Enter an amount like 50 or 12.50')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save payment' })).toBeDisabled();
    await user.clear(screen.getByLabelText('Amount paid (GH₵)'));
    await user.type(screen.getByLabelText('Amount paid (GH₵)'), '12.50');
    expect(screen.queryByText('Enter an amount like 50 or 12.50')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save payment' })).toBeEnabled();
  });

  it('payment above the balance is blocked like the old screen', async () => {
    const { user } = await openDetail();
    await startPayment(user, '100.01');
    expect(screen.getByText(`Payment cannot be more than the balance of ${formatCedi(100)}.`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save payment' })).toBeDisabled();
    await user.clear(screen.getByLabelText('Amount paid (GH₵)'));
    await user.type(screen.getByLabelText('Amount paid (GH₵)'), '100');
    expect(screen.getByRole('button', { name: 'Save payment' })).toBeEnabled();
  });

  it('failed payment keeps the form and shows the error', async () => {
    recordPayment.mockRejectedValue(new Error('Enter a valid payment amount'));
    const { user } = await openDetail();
    await startPayment(user, '20');
    await user.type(screen.getByLabelText('Note (optional)'), 'Paid by son');
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    expect(await screen.findByText('Not saved. Enter a valid payment amount')).toBeInTheDocument();
    expect(screen.getByLabelText('Amount paid (GH₵)')).toHaveValue('20');
    expect(screen.getByLabelText('Note (optional)')).toHaveValue('Paid by son');
    expect(screen.getByRole('button', { name: 'Save payment' })).toBeEnabled();
  });

  it('network failure shows the check-before-retrying message', async () => {
    recordPayment.mockRejectedValue(new Error('Network request timeout'));
    const { user } = await openDetail();
    await startPayment(user, '20');
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    expect(await screen.findByText(UNCONFIRMED)).toBeInTheDocument();
    expect(screen.queryByText(/Not saved/)).not.toBeInTheDocument();
  });

  it('connection failure refreshes balance and history and warns to check', async () => {
    recordPayment.mockRejectedValue(new TypeError('Failed to fetch'));
    const { user } = await openDetail();
    expect(getCustomerById).toHaveBeenCalledTimes(1);
    expect(getCustomerTransactions).toHaveBeenCalledTimes(1);
    // The server did commit it: the refresh shows the new balance and the payment row.
    getCustomerById.mockResolvedValue(makeCustomer({ outstanding_balance: 80 }));
    getCustomerTransactions.mockResolvedValue([
      makeTx({ id: 't3', type: 'PAYMENT', amount: 20, balance_after: 80, notes: 'Committed payment', created_at: '2026-12-01T10:00:00Z' }),
      ...txs,
    ]);
    await startPayment(user, '20');
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));

    expect(await screen.findByText(UNCONFIRMED)).toBeInTheDocument();
    expect(await screen.findByText('Committed payment')).toBeInTheDocument();
    expect(screen.getByTestId('current-balance')).toHaveTextContent(formatCedi(80));
    expect(getCustomerById).toHaveBeenCalledTimes(2);
    expect(getCustomerTransactions).toHaveBeenCalledTimes(2);
    expect(recordPayment).toHaveBeenCalledTimes(1);
    // Form and confirm are closed so the refreshed balance and history are in view.
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save payment' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Not saved/)).not.toBeInTheDocument();
    // Reopening keeps the entered amount.
    await user.click(screen.getByRole('button', { name: 'Record payment' }));
    expect(screen.getByLabelText('Amount paid (GH₵)')).toHaveValue('20');
  });

  it('a late load cannot overwrite a newer refresh', async () => {
    const user = userEvent.setup();
    let resolveFirst!: (v: CreditTransaction[]) => void;
    getCustomerTransactions.mockReturnValueOnce(new Promise<CreditTransaction[]>((r) => (resolveFirst = r)));
    render(<CustomerDetail customerId="c1" onClose={vi.fn()} />);
    // The initial load waits on history, so the customer appears only when it settles.
    getCustomerTransactions.mockResolvedValue([
      makeTx({ id: 't9', type: 'PAYMENT', amount: 20, balance_after: 80, notes: 'Newest data' }),
    ]);
    getCustomerById.mockResolvedValue(makeCustomer({ outstanding_balance: 80 }));
    resolveFirst(txs);
    await screen.findByText('Brake pads on credit');
    // Start a refresh, then make an old one land late: simulate with a slow first refresh.
    let resolveSlow!: (v: CreditTransaction[]) => void;
    getCustomerTransactions.mockReturnValueOnce(new Promise<CreditTransaction[]>((r) => (resolveSlow = r)));
    recordPayment.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await startPayment(user, '20');
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    await screen.findByText(UNCONFIRMED);
    // A second save succeeds and its refresh returns the newest data first.
    await user.click(screen.getByRole('button', { name: 'Record payment' }));
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    expect(await screen.findByText('Newest data')).toBeInTheDocument();
    // The older refresh now lands with stale rows and must be ignored.
    resolveSlow(txs);
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.getByText('Newest data')).toBeInTheDocument();
    expect(screen.queryByText('Brake pads on credit')).not.toBeInTheDocument();
  });

  it('server-side refusal still says Not saved and keeps the form', async () => {
    recordPayment.mockRejectedValue(new Error('Customer not found'));
    const { user } = await openDetail();
    await startPayment(user, '20');
    await user.click(screen.getByRole('button', { name: 'Save payment' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    expect(await screen.findByText('Not saved. Customer not found')).toBeInTheDocument();
    expect(screen.getByLabelText('Amount paid (GH₵)')).toHaveValue('20');
    expect(getCustomerTransactions).toHaveBeenCalledTimes(1);
  });

  it('add credit entry confirms then saves once', async () => {
    const { user } = await openDetail();
    await user.click(screen.getByRole('button', { name: 'Add credit entry' }));
    await user.type(screen.getByLabelText('Amount (GH₵)'), '30');
    await user.type(screen.getByLabelText('What they took (optional)'), 'Oil filter');
    await user.click(screen.getByRole('button', { name: 'Save credit entry' }));
    expect(addCreditPurchase).not.toHaveBeenCalled();
    const confirm = screen.getByRole('alertdialog');
    expect(within(confirm).getByText(formatCedi(30))).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Yes, save' }));
    expect(addCreditPurchase).toHaveBeenCalledTimes(1);
    expect(addCreditPurchase).toHaveBeenCalledWith({ customerId: 'c1', amount: 30, description: 'Oil filter' });
  });

  it('history filter Payments shows only PAYMENT rows', async () => {
    const { user } = await openDetail();
    const history = screen.getByRole('list', { name: 'History' });
    expect(within(history).getAllByRole('listitem')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Payments' }));
    const rows = within(history).getAllByRole('listitem');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent('Paid at counter');
    expect(within(history).queryByText('Brake pads on credit')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Purchases' }));
    expect(within(history).getAllByRole('listitem')).toHaveLength(1);
    expect(within(history).getByText('Brake pads on credit')).toBeInTheDocument();
  });

  it('history is read-only', async () => {
    await openDetail();
    const history = screen.getByRole('list', { name: 'History' });
    expect(within(history).queryAllByRole('button')).toHaveLength(0);
  });

  it('edit details saves name, phone and notes', async () => {
    const { user } = await openDetail();
    updateCustomer.mockResolvedValue(makeCustomer({ name: 'Kwabena B.' }));
    await user.click(screen.getByRole('button', { name: 'Edit details' }));
    const name = screen.getByLabelText('Name');
    await user.clear(name);
    await user.type(name, 'Kwabena B.');
    await user.click(screen.getByRole('button', { name: 'Save customer' }));
    expect(updateCustomer).toHaveBeenCalledWith('c1', { name: 'Kwabena B.', phone: '024 456 7890', notes: '' });
    expect(await screen.findByRole('dialog', { name: 'Kwabena B.' })).toBeInTheDocument();
  });
});
