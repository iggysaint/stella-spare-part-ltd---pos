import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Product } from '../../types';

const getProducts = vi.fn();
vi.mock('../../services/productService', () => ({
  productService: { getProducts: (...a: unknown[]) => getProducts(...a) },
}));

import { SellScreen } from './SellScreen';

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    name: 'Brake pads (front)',
    category: 'Brakes',
    selling_price: 180,
    cost_price: 100,
    stock_quantity: 10,
    low_stock_threshold: 2,
    compatible_vehicles: ['Mercedes-Benz Sprinter'],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

const products = [
  makeProduct(),
  makeProduct({ id: 'p2', name: 'Oil filter', selling_price: 45, compatible_vehicles: ['Toyota HiAce'] }),
];

beforeEach(() => {
  getProducts.mockReset();
  getProducts.mockResolvedValue(products);
});

describe('SellScreen', () => {
  it('tapping a tile adds it to the slip', async () => {
    render(<SellScreen onViewSale={vi.fn()} />);
    const tiles = await screen.findByTestId('part-tiles');
    await userEvent.click(within(tiles).getByRole('button', { name: /Brake pads/ }));
    const slip = screen.getByRole('complementary', { name: 'Sale slip' });
    expect(within(slip).getByText('Brake pads (front)')).toBeInTheDocument();
    expect(within(slip).getByTestId('sale-total')).toHaveTextContent('GH₵180.00');
  });

  it('Sprinter chip hides HiAce-only parts', async () => {
    render(<SellScreen onViewSale={vi.fn()} />);
    const tiles = await screen.findByTestId('part-tiles');
    expect(within(tiles).getByText('Oil filter')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Sprinter' }));
    expect(within(tiles).queryByText('Oil filter')).not.toBeInTheDocument();
    expect(within(tiles).getByText('Brake pads (front)')).toBeInTheDocument();
  });

  it('out-of-stock tile cannot be added', async () => {
    getProducts.mockResolvedValue([makeProduct({ stock_quantity: 0 })]);
    render(<SellScreen onViewSale={vi.fn()} />);
    const tiles = await screen.findByTestId('part-tiles');
    await userEvent.click(within(tiles).getByRole('button', { name: /Brake pads/ }));
    expect(within(tiles).getByText('Out of stock')).toBeInTheDocument();
    expect(screen.getByText('Tap a part to add it')).toBeInTheDocument();
  });
});
