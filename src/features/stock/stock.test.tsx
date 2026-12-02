import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Product } from '../../types';

const getProducts = vi.fn();
const addProduct = vi.fn();
const updateProduct = vi.fn();
const quickAdjustStock = vi.fn();
const quickUpdatePrice = vi.fn();
const deleteProduct = vi.fn();
vi.mock('../../services/productService', () => ({
  productService: {
    getProducts: (...a: unknown[]) => getProducts(...a),
    addProduct: (...a: unknown[]) => addProduct(...a),
    updateProduct: (...a: unknown[]) => updateProduct(...a),
    quickAdjustStock: (...a: unknown[]) => quickAdjustStock(...a),
    quickUpdatePrice: (...a: unknown[]) => quickUpdatePrice(...a),
    deleteProduct: (...a: unknown[]) => deleteProduct(...a),
  },
}));

import { StockScreen } from './StockScreen';

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    name: 'Brake pads (front)',
    category: 'Brakes',
    selling_price: 180,
    cost_price: 100,
    stock_quantity: 10,
    low_stock_threshold: 4,
    compatible_vehicles: ['Mercedes-Benz Sprinter'],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

const products = [
  makeProduct(),
  makeProduct({ id: 'p2', name: 'Oil filter', selling_price: 45, stock_quantity: 4 }),
];

beforeEach(() => {
  [getProducts, addProduct, updateProduct, quickAdjustStock, quickUpdatePrice, deleteProduct].forEach((m) =>
    m.mockReset(),
  );
  getProducts.mockResolvedValue(products);
  quickAdjustStock.mockResolvedValue(11);
  quickUpdatePrice.mockResolvedValue(200);
  deleteProduct.mockResolvedValue(undefined);
  addProduct.mockResolvedValue(undefined);
});

describe('StockScreen', () => {
  it('stock load error offers Try again and reloads', async () => {
    getProducts.mockRejectedValueOnce(new Error('offline'));
    render(<StockScreen />);
    expect(await screen.findByText(/Parts could not load/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Oil filter')).toBeInTheDocument();
    expect(screen.queryByText(/Parts could not load/)).not.toBeInTheDocument();
  });

  it('shows low stock section when a part is at threshold', async () => {
    render(<StockScreen />);
    expect(await screen.findByText('Low stock (1)')).toBeInTheDocument();
    expect(screen.getByText('Oil filter')).toBeInTheDocument();
  });

  it('plus one calls quickAdjustStock(id, 1)', async () => {
    render(<StockScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add one Brake pads (front)' }));
    expect(quickAdjustStock).toHaveBeenCalledWith('p1', 1);
    expect(await screen.findByText('11')).toBeInTheDocument();
  });

  it('double tap on plus one sends one adjustment while pending', async () => {
    let resolve!: (n: number) => void;
    quickAdjustStock.mockReturnValue(new Promise<number>((r) => (resolve = r)));
    render(<StockScreen />);
    const plus = await screen.findByRole('button', { name: 'Add one Brake pads (front)' });
    await userEvent.click(plus);
    await userEvent.click(plus);
    expect(quickAdjustStock).toHaveBeenCalledTimes(1);
    expect(plus).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add one Oil filter' })).toBeEnabled();
    resolve(11);
    expect(await screen.findByText('11')).toBeInTheDocument();
    expect(plus).toBeEnabled();
  });

  it('minus one is disabled at zero stock', async () => {
    getProducts.mockResolvedValue([makeProduct({ stock_quantity: 0 })]);
    render(<StockScreen />);
    expect(await screen.findByRole('button', { name: 'Take one Brake pads (front)' })).toBeDisabled();
  });

  it('delete asks "Remove part?" before calling deleteProduct', async () => {
    render(<StockScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Brake pads (front)' }));
    expect(screen.getByText('Remove part?')).toBeInTheDocument();
    expect(deleteProduct).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Remove part' }));
    expect(deleteProduct).toHaveBeenCalledWith('p1');
  });

  it('keep it closes the confirmation without deleting', async () => {
    render(<StockScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Brake pads (front)' }));
    await userEvent.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(deleteProduct).not.toHaveBeenCalled();
    expect(screen.queryByText('Remove part?')).not.toBeInTheDocument();
  });

  it('inline price edit saves on Enter', async () => {
    render(<StockScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Edit price of Brake pads (front)' }));
    const input = screen.getByRole('textbox', { name: 'Price of Brake pads (front)' });
    await userEvent.clear(input);
    await userEvent.type(input, '200{Enter}');
    expect(quickUpdatePrice).toHaveBeenCalledWith('p1', 200);
  });

  it('inline price edit cancels on Escape', async () => {
    render(<StockScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Edit price of Brake pads (front)' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Price of Brake pads (front)' }), '5{Escape}');
    expect(quickUpdatePrice).not.toHaveBeenCalled();
    expect(screen.queryByRole('textbox', { name: 'Price of Brake pads (front)' })).not.toBeInTheDocument();
  });

  it('rejects an invalid price', async () => {
    render(<StockScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Edit price of Brake pads (front)' }));
    const input = screen.getByRole('textbox', { name: 'Price of Brake pads (front)' });
    await userEvent.clear(input);
    await userEvent.type(input, '0{Enter}');
    expect(quickUpdatePrice).not.toHaveBeenCalled();
    expect(await screen.findByText('Enter an amount like 50 or 12.50')).toBeInTheDocument();
  });

  it('inline price rejects "12,50"', async () => {
    render(<StockScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Edit price of Brake pads (front)' }));
    const input = screen.getByRole('textbox', { name: 'Price of Brake pads (front)' });
    await userEvent.clear(input);
    await userEvent.type(input, '12,50{Enter}');
    expect(quickUpdatePrice).not.toHaveBeenCalled();
    expect(await screen.findByText('Enter an amount like 50 or 12.50')).toBeInTheDocument();
  });

  it('part form rejects a non-numeric price', async () => {
    render(<StockScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add part' }));
    await userEvent.type(screen.getByLabelText('Part name'), 'Wiper blade');
    await userEvent.type(screen.getByLabelText('Selling price (GH₵)'), '1,250');
    await userEvent.click(screen.getByRole('button', { name: 'Save part' }));
    expect(addProduct).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter an amount like 50 or 12.50');
  });

  it('part form rejects a fractional stock quantity', async () => {
    render(<StockScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add part' }));
    await userEvent.type(screen.getByLabelText('Part name'), 'Wiper blade');
    await userEvent.type(screen.getByLabelText('Selling price (GH₵)'), '100');
    const stock = screen.getByLabelText('In stock');
    await userEvent.clear(stock);
    await userEvent.type(stock, '2.5');
    await userEvent.click(screen.getByRole('button', { name: 'Save part' }));
    expect(addProduct).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the stock as a whole number, like 10');
  });

  it('adds a part with the same data shape as before', async () => {
    render(<StockScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add part' }));
    await userEvent.type(screen.getByLabelText('Part name'), 'Wiper blade');
    await userEvent.type(screen.getByLabelText('Selling price (GH₵)'), '100');
    await userEvent.click(screen.getByRole('button', { name: 'Save part' }));
    expect(addProduct).toHaveBeenCalledWith({
      name: 'Wiper blade',
      category: 'Brakes',
      selling_price: 100,
      cost_price: 75,
      stock_quantity: 10,
      low_stock_threshold: 4,
      compatible_vehicles: ['Mercedes-Benz Sprinter / Toyota HiAce'],
      image_url: null,
    });
  });

  it('edit saves through updateProduct', async () => {
    render(<StockScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Brake pads (front)' }));
    const name = screen.getByLabelText('Part name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Brake discs');
    await userEvent.click(screen.getByRole('button', { name: 'Save part' }));
    expect(updateProduct).toHaveBeenCalledWith('p1', expect.objectContaining({ name: 'Brake discs', selling_price: 180 }));
  });
});
