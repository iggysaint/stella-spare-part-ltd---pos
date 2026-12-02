import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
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
  it('phone sale bar hidden when the sale is empty', async () => {
    render(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} />);
    await screen.findByTestId('part-tiles');
    expect(screen.queryByText(/in this sale/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Take payment' })).not.toBeInTheDocument();
  });

  it('phone sale bar says 1 part, then 2 parts', async () => {
    render(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} />);
    const tiles = await screen.findByTestId('part-tiles');
    await userEvent.click(within(tiles).getByRole('button', { name: /Brake pads/ }));
    expect(screen.getByText('1 part in this sale')).toBeInTheDocument();
    await userEvent.click(within(tiles).getByRole('button', { name: /Oil filter/ }));
    expect(screen.getByText('2 parts in this sale')).toBeInTheDocument();
  });

  it('sell parts error offers Try again and reloads', async () => {
    getProducts.mockRejectedValueOnce(new Error('offline'));
    render(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} />);
    expect(await screen.findByText(/Parts could not load/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('part-tiles')).toHaveTextContent('Brake pads (front)');
    expect(screen.queryByText(/Parts could not load/)).not.toBeInTheDocument();
  });

  it('tapping a tile adds it to the slip', async () => {
    render(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} />);
    const tiles = await screen.findByTestId('part-tiles');
    await userEvent.click(within(tiles).getByRole('button', { name: /Brake pads/ }));
    const slip = screen.getByRole('complementary', { name: 'Sale slip' });
    expect(within(slip).getByText('Brake pads (front)')).toBeInTheDocument();
    expect(within(slip).getByTestId('sale-total')).toHaveTextContent('GH₵180.00');
  });

  it('Sprinter chip hides HiAce-only parts', async () => {
    render(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} />);
    const tiles = await screen.findByTestId('part-tiles');
    expect(within(tiles).getByText('Oil filter')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Sprinter' }));
    expect(within(tiles).queryByText('Oil filter')).not.toBeInTheDocument();
    expect(within(tiles).getByText('Brake pads (front)')).toBeInTheDocument();
  });

  it('out-of-stock tile cannot be added', async () => {
    getProducts.mockResolvedValue([makeProduct({ stock_quantity: 0 })]);
    render(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} />);
    const tiles = await screen.findByTestId('part-tiles');
    await userEvent.click(within(tiles).getByRole('button', { name: /Brake pads/ }));
    expect(within(tiles).getByText('Out of stock')).toBeInTheDocument();
    expect(screen.getByText('Tap a part to add it')).toBeInTheDocument();
  });

  it('tile grid uses two columns on tablet', async () => {
    render(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} />);
    const tiles = await screen.findByTestId('part-tiles');
    const classes = tiles.className.split(/\s+/);
    expect(classes).toEqual(expect.arrayContaining(['md:grid-cols-2', 'xl:grid-cols-3', '2xl:grid-cols-4']));
    expect(tiles.className).not.toMatch(/min-\[1200px\]/);
    // Price and stock sit on their own lines so neither wraps beside the other.
    const tile = within(tiles).getByRole('button', { name: /Brake pads/ });
    expect(within(tile).getByText('10 left').parentElement?.className).toContain('flex-col');
  });

  it('a tile in the sale uses the sky-soft token, not a fixed colour, and 15px stock text', async () => {
    render(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} />);
    const tiles = await screen.findByTestId('part-tiles');
    const tile = within(tiles).getByRole('button', { name: /Brake pads/ });
    await userEvent.click(tile);
    expect(tile.className).toContain('bg-sky-soft');
    expect(tile.className).not.toMatch(/\[#/);
    expect(within(tile).getByText('10 left').className).toContain('text-[15px]');
  });

  it('keeps the sale while hidden and reloads parts when shown again', async () => {
    const { rerender } = render(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} active />);
    const tiles = await screen.findByTestId('part-tiles');
    await userEvent.click(within(tiles).getByRole('button', { name: /Brake pads/ }));
    rerender(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} active={false} />);
    const callsBefore = getProducts.mock.calls.length;
    rerender(<SellScreen onViewSale={vi.fn()} onOpenToday={vi.fn()} active />);
    await waitFor(() => expect(getProducts.mock.calls.length).toBe(callsBefore + 1));
    const slip = screen.getByRole('complementary', { name: 'Sale slip' });
    expect(within(slip).getByText('Brake pads (front)')).toBeInTheDocument();
  });
});
