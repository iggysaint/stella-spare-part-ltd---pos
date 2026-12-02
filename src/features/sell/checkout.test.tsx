import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Customer, Product, Sale } from '../../types';

const getProducts = vi.fn();
const createSale = vi.fn();
const getCustomers = vi.fn();
const addCustomer = vi.fn();
const printReceipt = vi.fn();

const getProductById = vi.fn();
vi.mock('../../services/productService', () => ({
  productService: {
    getProducts: (...a: unknown[]) => getProducts(...a),
    getProductById: (...a: unknown[]) => getProductById(...a),
  },
}));
vi.mock('../../services/salesService', () => ({
  salesService: { createSale: (...a: unknown[]) => createSale(...a) },
}));
vi.mock('../../services/customerService', () => ({
  customerService: {
    getCustomers: (...a: unknown[]) => getCustomers(...a),
    addCustomer: (...a: unknown[]) => addCustomer(...a),
  },
}));
vi.mock('../../services/receiptService', () => ({
  receiptService: { printReceipt: (...a: unknown[]) => printReceipt(...a) },
}));

import { SellScreen } from './SellScreen';
import { CashStep } from './CashStep';
import type { SaleLine } from './saleState';
import { saleErrorMessage } from './useCheckout';

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    name: 'Brake pads (front)',
    category: 'Brakes',
    selling_price: 405,
    cost_price: 200,
    stock_quantity: 10,
    low_stock_threshold: 2,
    compatible_vehicles: ['Mercedes-Benz Sprinter'],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function makeSale(overrides: Partial<Sale> = {}): Sale {
  return {
    id: 's1',
    receipt_number: 'R-0001',
    customer_id: null,
    customer_name: null,
    total_amount: 405,
    discount_amount: 0,
    payment_method: 'CASH',
    amount_received: 405,
    amount_paid_now: 405,
    change_given: 0,
    outstanding_credit: 0,
    created_at: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

const customer: Customer = {
  id: 'c1',
  name: 'Kofi Mensah',
  phone: '0244000000',
  outstanding_balance: 0,
  created_at: '2026-01-01T00:00:00Z',
};

const SAVE_ERROR = "We couldn't confirm this sale was saved. Check Past sales in Today before trying again.";

beforeEach(() => {
  getProducts.mockReset().mockResolvedValue([makeProduct()]);
  getProductById.mockReset().mockResolvedValue(null);
  createSale.mockReset();
  getCustomers.mockReset().mockResolvedValue([customer]);
  addCustomer.mockReset();
  printReceipt.mockReset().mockResolvedValue(true);
});

const lines: SaleLine[] = [{ product: makeProduct(), quantity: 1 }];

async function addPartAndOpen(step: 'Paid cash' | 'On credit') {
  const user = userEvent.setup();
  const onViewSale = vi.fn();
  const onOpenToday = vi.fn();
  render(<SellScreen onViewSale={onViewSale} onOpenToday={onOpenToday} />);
  const tiles = await screen.findByTestId('part-tiles');
  await user.click(within(tiles).getByRole('button', { name: /Brake pads/ }));
  const slip = screen.getByRole('complementary', { name: 'Sale slip' });
  await user.click(within(slip).getByRole('button', { name: step }));
  const dialog = await screen.findByRole('dialog', { name: step });
  return { user, onViewSale, onOpenToday, slip, dialog };
}

describe('checkout', () => {
  it('credit step customer load error offers Try again and reloads', async () => {
    getCustomers.mockRejectedValueOnce(new Error('offline'));
    const { user, dialog } = await addPartAndOpen('On credit');
    expect(await within(dialog).findByText(/Customers could not load/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Try again' }));
    expect(await within(dialog).findByText('Kofi Mensah')).toBeInTheDocument();
  });

  it('cash step defaults amount received to total and shows change 95 for 500 received on 405', async () => {
    const user = userEvent.setup();
    render(<CashStep total={405} lines={lines} onSaved={vi.fn()} onBack={vi.fn()} />);
    const input = screen.getByLabelText('Amount received');
    expect(input).toHaveValue('405.00');
    expect(screen.getByText('Change: GH₵0.00')).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, '500');
    expect(screen.getByText('Change: GH₵95.00')).toBeInTheDocument();
  });

  it('quick cash buttons for 405 are Exact, 450, 500', async () => {
    const user = userEvent.setup();
    render(<CashStep total={405} lines={lines} onSaved={vi.fn()} onBack={vi.fn()} />);
    const group = screen.getByRole('group', { name: 'Quick cash' });
    const names = within(group)
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(names).toEqual(['Exact', 'GH₵450.00', 'GH₵500.00']);
    await user.click(within(group).getByRole('button', { name: 'GH₵500.00' }));
    expect(screen.getByLabelText('Amount received')).toHaveValue('500.00');
    expect(screen.getByText('Change: GH₵95.00')).toBeInTheDocument();
  });

  it('blocks saving when amount received is less than the total', async () => {
    const user = userEvent.setup();
    render(<CashStep total={405} lines={lines} onSaved={vi.fn()} onBack={vi.fn()} />);
    const input = screen.getByLabelText('Amount received');
    await user.clear(input);
    await user.type(input, '400');
    expect(screen.getByText('Amount received is less than the total')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save sale' })).toBeDisabled();
  });

  it('save button disables while saving', async () => {
    let resolve!: (s: Sale) => void;
    createSale.mockReturnValue(new Promise<Sale>((r) => (resolve = r)));
    const { user, dialog } = await addPartAndOpen('Paid cash');

    const save = within(dialog).getByRole('button', { name: 'Save sale' });
    await user.click(save);
    const confirm = screen.getByRole('button', { name: 'Yes, save' });
    await user.click(confirm);
    // Second tap on either button while the first save is in flight.
    await user.click(confirm);
    await user.click(save);

    expect(createSale).toHaveBeenCalledTimes(1);
    expect(save).toBeDisabled();
    expect(createSale).toHaveBeenCalledWith({
      paymentMethod: 'CASH',
      amountReceived: 405,
      discountAmount: 0,
      items: [
        expect.objectContaining({ quantity: 1, unit_price: 405, total_price: 405 }),
      ],
    });

    resolve(makeSale());
    expect(await screen.findByRole('dialog', { name: 'Sale saved' })).toBeInTheDocument();
    expect(createSale).toHaveBeenCalledTimes(1);
  });

  it('keeps the sale and shows error when saving fails', async () => {
    createSale.mockRejectedValue(new Error('Failed to fetch'));
    const { user, slip, dialog } = await addPartAndOpen('Paid cash');
    const input = within(dialog).getByLabelText('Amount received');
    await user.clear(input);
    await user.type(input, '500');

    await user.click(within(dialog).getByRole('button', { name: 'Save sale' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));

    expect(await screen.findByText(SAVE_ERROR)).toBeInTheDocument();
    expect(within(slip).getByText('Brake pads (front)')).toBeInTheDocument();
    expect(within(slip).getByTestId('sale-total')).toHaveTextContent('GH₵405.00');
    expect(within(dialog).getByRole('button', { name: 'Save sale' })).toBeEnabled();
    expect(within(dialog).getByLabelText('Amount received')).toHaveValue('500');
    expect(screen.queryByRole('button', { name: 'Yes, save' })).not.toBeInTheDocument();
  });

  it('credit step requires a customer before saving', async () => {
    createSale.mockResolvedValue(
      makeSale({ payment_method: 'CREDIT', customer_id: 'c1', amount_paid_now: 50, outstanding_credit: 355 }),
    );
    const { user, dialog } = await addPartAndOpen('On credit');
    const save = within(dialog).getByRole('button', { name: 'Save sale' });
    expect(save).toBeDisabled();
    await user.click(save);
    expect(screen.queryByRole('button', { name: 'Yes, save' })).not.toBeInTheDocument();

    await user.click(await within(dialog).findByRole('button', { name: /Kofi Mensah/ }));
    const paid = within(dialog).getByLabelText('Paid now');
    await user.clear(paid);
    await user.type(paid, '50');
    await user.type(within(dialog).getByLabelText('Agreement note'), 'Pays Friday');
    expect(save).toBeEnabled();
    await user.click(save);
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));

    await waitFor(() => expect(createSale).toHaveBeenCalledTimes(1));
    expect(createSale).toHaveBeenCalledWith({
      paymentMethod: 'CREDIT',
      customerId: 'c1',
      amountPaidNow: 50,
      notes: 'Pays Friday',
      discountAmount: 0,
      items: [expect.objectContaining({ quantity: 1, unit_price: 405 })],
    });
  });

  it('credit step clamps paid now to the total', async () => {
    createSale.mockResolvedValue(makeSale({ payment_method: 'CREDIT' }));
    const { user, dialog } = await addPartAndOpen('On credit');
    await user.click(await within(dialog).findByRole('button', { name: /Kofi Mensah/ }));
    const paid = within(dialog).getByLabelText('Paid now');
    await user.clear(paid);
    await user.type(paid, '900');
    await user.click(within(dialog).getByRole('button', { name: 'Save sale' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    await waitFor(() => expect(createSale).toHaveBeenCalledTimes(1));
    expect(createSale.mock.calls[0][0].amountPaidNow).toBe(405);
  });

  it('shows loading text instead of no customers while loading', async () => {
    let resolve: (c: Customer[]) => void = () => {};
    getCustomers.mockReturnValue(new Promise<Customer[]>((r) => (resolve = r)));
    const { dialog } = await addPartAndOpen('On credit');
    expect(within(dialog).getByText('Loading customers…')).toBeInTheDocument();
    expect(within(dialog).queryByText('No customers found')).not.toBeInTheDocument();
    resolve([]);
    expect(await within(dialog).findByText('No customers found')).toBeInTheDocument();
    expect(within(dialog).queryByText('Loading customers…')).not.toBeInTheDocument();
  });

  it('results area keeps the same height while loading and loaded', async () => {
    let resolve: (c: Customer[]) => void = () => {};
    getCustomers.mockReturnValue(new Promise<Customer[]>((r) => (resolve = r)));
    const { dialog } = await addPartAndOpen('On credit');
    const loadingBox = within(dialog).getByTestId('customer-results');
    const loadingClass = loadingBox.className;
    expect(loadingClass).toMatch(/(^|\s)h-56(\s|$)/);
    resolve([customer]);
    await within(dialog).findByRole('button', { name: /Kofi Mensah/ });
    expect(within(dialog).getByTestId('customer-results').className).toBe(loadingClass);
  });

  it('selected customer shows name and phone', async () => {
    getCustomers.mockResolvedValue([customer, { ...customer, id: 'c2', phone: '0209999999' }]);
    const { user, dialog } = await addPartAndOpen('On credit');
    const selection = within(dialog).getByTestId('selected-customer');
    expect(selection).toHaveTextContent('Choose a customer first');
    const rows = await within(dialog).findAllByRole('button', { name: /Kofi Mensah/ });
    await user.click(rows[1]);
    expect(selection).toHaveTextContent('Selected: Kofi Mensah · 0209999999');
    await user.click(within(selection).getByRole('button', { name: 'Change' }));
    expect(selection).toHaveTextContent('Choose a customer first');
    expect(within(dialog).getByRole('button', { name: 'Save sale' })).toBeDisabled();
  });

  it('credit step adds a new customer inline and selects them', async () => {
    addCustomer.mockResolvedValue({ ...customer, id: 'c2', name: 'Ama Owusu', phone: '0200000000' });
    const { user, dialog } = await addPartAndOpen('On credit');
    await user.click(within(dialog).getByRole('button', { name: 'Add new customer' }));
    await user.type(within(dialog).getByLabelText('Name'), 'Ama Owusu');
    await user.type(within(dialog).getByLabelText('Phone'), '0200000000');
    await user.click(within(dialog).getByRole('button', { name: 'Save customer' }));
    expect(addCustomer).toHaveBeenCalledWith({ name: 'Ama Owusu', phone: '0200000000' });
    expect(await within(dialog).findByRole('button', { name: /Ama Owusu/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(dialog).getByRole('button', { name: 'Save sale' })).toBeEnabled();
  });

  it('credit step inline add asks to search when the connection drops', async () => {
    addCustomer.mockRejectedValue(new TypeError('Failed to fetch'));
    const { user, dialog } = await addPartAndOpen('On credit');
    await within(dialog).findByRole('button', { name: /Kofi Mensah/ });
    const callsBefore = getCustomers.mock.calls.length;
    getCustomers.mockResolvedValue([customer, { ...customer, id: 'c2', name: 'Ama Owusu', phone: '0200000000' }]);
    await user.click(within(dialog).getByRole('button', { name: 'Add new customer' }));
    await user.type(within(dialog).getByLabelText('Name'), 'Ama Owusu');
    await user.click(within(dialog).getByRole('button', { name: 'Save customer' }));
    expect(
      await within(dialog).findByText(
        "We couldn't confirm this customer was saved. Search for them before adding again.",
      ),
    ).toBeInTheDocument();
    expect(within(dialog).queryByText(/wasn't saved|Not saved/)).not.toBeInTheDocument();
    await waitFor(() => expect(getCustomers.mock.calls.length).toBe(callsBefore + 1));
    // The list is searched for the name so the owner can see if it went through.
    expect(await within(dialog).findByRole('button', { name: /Ama Owusu/ })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Kofi Mensah/ })).not.toBeInTheDocument();
  });

  it('credit step inline add keeps the form on a refused save', async () => {
    addCustomer.mockRejectedValue(new Error('Phone already used'));
    const { user, dialog } = await addPartAndOpen('On credit');
    await user.click(within(dialog).getByRole('button', { name: 'Add new customer' }));
    await user.type(within(dialog).getByLabelText('Name'), 'Ama Owusu');
    await user.click(within(dialog).getByRole('button', { name: 'Save customer' }));
    expect(await within(dialog).findByText("The customer wasn't saved. Phone already used")).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Ama Owusu');
  });

  it('successful save shows SaleDone and clears the sale', async () => {
    createSale.mockResolvedValue(makeSale({ change_given: 95, amount_received: 500 }));
    const { user, slip, dialog, onViewSale } = await addPartAndOpen('Paid cash');
    await user.click(within(dialog).getByRole('button', { name: 'Save sale' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));

    const done = await screen.findByRole('dialog', { name: 'Sale saved' });
    expect(within(done).getByText('GH₵405.00')).toBeInTheDocument();
    expect(within(slip).getByText('Tap a part to add it')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Paid cash' })).not.toBeInTheDocument();

    await user.click(within(done).getByRole('button', { name: 'Print receipt' }));
    expect(printReceipt).toHaveBeenCalledWith(expect.objectContaining({ id: 's1' }));

    await user.click(within(done).getByRole('button', { name: 'View sale' }));
    expect(onViewSale).toHaveBeenCalledWith('s1');
  });

  it('New sale returns to an empty Sell screen', async () => {
    createSale.mockResolvedValue(makeSale());
    const { user, dialog } = await addPartAndOpen('Paid cash');
    await user.click(within(dialog).getByRole('button', { name: 'Save sale' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    const done = await screen.findByRole('dialog', { name: 'Sale saved' });
    await user.click(within(done).getByRole('button', { name: 'New sale' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Tap a part to add it')).toBeInTheDocument();
  });

  it('closes the phone slip sheet when a step opens', async () => {
    const user = userEvent.setup();
    render(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} />);
    const tiles = await screen.findByTestId('part-tiles');
    await user.click(within(tiles).getByRole('button', { name: /Brake pads/ }));
    await user.click(screen.getByRole('button', { name: 'Take payment' }));
    const slipSheet = screen.getByRole('dialog', { name: 'Take payment' });
    await user.click(within(slipSheet).getByRole('button', { name: 'Paid cash' }));
    expect(screen.queryByRole('dialog', { name: 'Take payment' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Paid cash' })).toBeInTheDocument();
    expect(screen.getByLabelText('Amount received')).toHaveFocus();
  });

  it('connection error says the sale may be saved and to check Today', () => {
    expect(saleErrorMessage(new TypeError('Load failed'))).toBe(SAVE_ERROR);
    expect(saleErrorMessage(new Error('Failed to fetch'))).toBe(SAVE_ERROR);
    expect(saleErrorMessage(new Error('Network request timeout'))).toBe(SAVE_ERROR);
    expect(saleErrorMessage(undefined)).toBe(SAVE_ERROR);
    expect(saleErrorMessage(new Error(''))).toBe(SAVE_ERROR);
    const spy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(saleErrorMessage(new Error('Insufficient stock for Brake pads'))).toBe(SAVE_ERROR);
    spy.mockRestore();
  });

  it('validation error shows its message', async () => {
    expect(saleErrorMessage(new Error('Amount received cannot be less than the total sale amount.'))).toBe(
      "The sale wasn't saved. Amount received cannot be less than the total sale amount.",
    );
    expect(saleErrorMessage({ message: 'Insufficient stock for Brake pads (front)' })).toBe(
      "The sale wasn't saved. Insufficient stock for Brake pads (front)",
    );

    createSale.mockRejectedValue(new Error('Insufficient stock for Brake pads (front)'));
    const { user, slip, dialog } = await addPartAndOpen('Paid cash');
    await user.click(within(dialog).getByRole('button', { name: 'Save sale' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    expect(
      await screen.findByText("The sale wasn't saved. Insufficient stock for Brake pads (front)"),
    ).toBeInTheDocument();
    expect(within(slip).getByText('Brake pads (front)')).toBeInTheDocument();
  });

  it('reloads parts after a successful save so stock is fresh', async () => {
    createSale.mockResolvedValue(makeSale());
    const { user, dialog } = await addPartAndOpen('Paid cash');
    const callsBefore = getProducts.mock.calls.length;
    getProducts.mockResolvedValue([makeProduct({ stock_quantity: 0 })]);
    await user.click(within(dialog).getByRole('button', { name: 'Save sale' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    await screen.findByRole('dialog', { name: 'Sale saved' });
    await waitFor(() => expect(getProducts.mock.calls.length).toBe(callsBefore + 1));
    const tiles = screen.getByTestId('part-tiles');
    expect(await within(tiles).findByText('Out of stock')).toBeInTheDocument();
  });

  it('reloads parts when the connection drops while saving', async () => {
    createSale.mockRejectedValue(new TypeError('Failed to fetch'));
    const { user, slip, dialog } = await addPartAndOpen('Paid cash');
    const callsBefore = getProducts.mock.calls.length;
    await user.click(within(dialog).getByRole('button', { name: 'Save sale' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    expect(await screen.findByText(SAVE_ERROR)).toBeInTheDocument();
    await waitFor(() => expect(getProducts.mock.calls.length).toBe(callsBefore + 1));
    // The sale lines stay so a genuine retry is possible after checking.
    expect(within(slip).getByText('Brake pads (front)')).toBeInTheDocument();
  });

  it('does not reload parts when saving is refused', async () => {
    createSale.mockRejectedValue(new Error('Insufficient stock for Brake pads (front)'));
    const { user, dialog } = await addPartAndOpen('Paid cash');
    const callsBefore = getProducts.mock.calls.length;
    await user.click(within(dialog).getByRole('button', { name: 'Save sale' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    await screen.findByText("The sale wasn't saved. Insufficient stock for Brake pads (front)");
    expect(getProducts.mock.calls.length).toBe(callsBefore);
    expect(within(dialog).queryByRole('button', { name: 'Check Today' })).not.toBeInTheDocument();
  });

  it('connection failure offers Check Today', async () => {
    createSale.mockRejectedValue(new TypeError('Failed to fetch'));
    const { user, slip, dialog, onOpenToday } = await addPartAndOpen('Paid cash');
    await user.click(within(dialog).getByRole('button', { name: 'Save sale' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    await screen.findByText(SAVE_ERROR);
    await user.click(within(dialog).getByRole('button', { name: 'Check Today' }));
    expect(onOpenToday).toHaveBeenCalledTimes(1);
    expect(createSale).toHaveBeenCalledTimes(1);
    expect(within(slip).getByText('Brake pads (front)')).toBeInTheDocument();
  });

  it('confirm does not save when the total changed to invalid', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    const { rerender } = render(<CashStep total={405} lines={lines} onSaved={onSaved} onBack={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Save sale' }));
    expect(screen.getByRole('button', { name: 'Yes, save' })).toBeInTheDocument();
    // The total grows under the open confirmation, so 405 received is now short.
    const more: SaleLine[] = [{ product: makeProduct(), quantity: 2 }];
    rerender(<CashStep total={810} lines={more} onSaved={onSaved} onBack={vi.fn()} />);
    const yes = screen.queryByRole('button', { name: 'Yes, save' });
    if (yes) await user.click(yes);
    expect(createSale).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Yes, save' })).not.toBeInTheDocument();
  });

  it('a price change made elsewhere is used when the sale is saved', async () => {
    getProducts.mockResolvedValue([makeProduct({ selling_price: 180 })]);
    createSale.mockResolvedValue(makeSale({ total_amount: 200 }));
    const user = userEvent.setup();
    const { rerender } = render(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} active />);
    const tiles = await screen.findByTestId('part-tiles');
    await user.click(within(tiles).getByRole('button', { name: /Brake pads/ }));
    const slip = screen.getByRole('complementary', { name: 'Sale slip' });
    expect(within(slip).getByTestId('sale-total')).toHaveTextContent('GH₵180.00');

    // The owner changes the price on Stock, then comes back to Sell.
    getProducts.mockResolvedValue([makeProduct({ selling_price: 200 })]);
    rerender(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} active={false} />);
    rerender(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} active />);
    await waitFor(() => expect(within(slip).getByTestId('sale-total')).toHaveTextContent('GH₵200.00'));

    await user.click(within(slip).getByRole('button', { name: 'Paid cash' }));
    const dialog = await screen.findByRole('dialog', { name: 'Paid cash' });
    await user.click(within(dialog).getByRole('button', { name: 'Save sale' }));
    await user.click(screen.getByRole('button', { name: 'Yes, save' }));
    await waitFor(() => expect(createSale).toHaveBeenCalledTimes(1));
    expect(createSale.mock.calls[0][0].items).toEqual([
      expect.objectContaining({ quantity: 1, unit_price: 200, total_price: 200 }),
    ]);
    expect(createSale.mock.calls[0][0].amountReceived).toBe(200);
  });

  it('a part deleted elsewhere is removed from the sale with a notice', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} active />);
    const tiles = await screen.findByTestId('part-tiles');
    await user.click(within(tiles).getByRole('button', { name: /Brake pads/ }));
    getProducts.mockResolvedValue([makeProduct({ id: 'p2', name: 'Oil filter' })]);
    rerender(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} active={false} />);
    rerender(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} active />);
    expect(
      await screen.findByText(
        'Some parts were removed from the sale because they are no longer in stock or were deleted.',
      ),
    ).toBeInTheDocument();
    const slip = screen.getByRole('complementary', { name: 'Sale slip' });
    expect(within(slip).getByText('Tap a part to add it')).toBeInTheDocument();
  });

  async function addThenReturnWith(full: () => Promise<Product[]>) {
    const user = userEvent.setup();
    const { rerender } = render(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} active />);
    const tiles = await screen.findByTestId('part-tiles');
    await user.click(within(tiles).getByRole('button', { name: /Brake pads/ }));
    // The filtered reload no longer lists p1; the full active list answers with `full`.
    getProducts.mockImplementation((filter?: { category?: string }) =>
      filter && 'category' in filter
        ? Promise.resolve([makeProduct({ id: 'p2', name: 'Oil filter' })])
        : full(),
    );
    rerender(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} active={false} />);
    rerender(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} active />);
    await waitFor(() => expect(getProducts).toHaveBeenCalledWith({}));
    await screen.findAllByText('Oil filter');
  }

  it('capped full list keeps missing lines', async () => {
    const capped = Array.from({ length: 1000 }, (_, i) => makeProduct({ id: `x${i}`, name: `Part ${i}` }));
    await addThenReturnWith(() => Promise.resolve(capped));
    await new Promise((r) => setTimeout(r, 20));
    const slip = screen.getByRole('complementary', { name: 'Sale slip' });
    expect(within(slip).getByText('Brake pads (front)')).toBeInTheDocument();
    expect(screen.queryByText(/Some parts were removed/)).not.toBeInTheDocument();
    expect(getProductById).not.toHaveBeenCalled();
  });

  it('failed full-list lookup keeps lines', async () => {
    await addThenReturnWith(() => Promise.reject(new TypeError('Failed to fetch')));
    await new Promise((r) => setTimeout(r, 20));
    const slip = screen.getByRole('complementary', { name: 'Sale slip' });
    expect(within(slip).getByText('Brake pads (front)')).toBeInTheDocument();
    expect(screen.queryByText(/Some parts were removed/)).not.toBeInTheDocument();
    expect(getProductById).not.toHaveBeenCalled();
  });
});
