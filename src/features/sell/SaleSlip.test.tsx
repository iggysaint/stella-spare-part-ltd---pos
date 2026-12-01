import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Product } from '../../types';
import { SaleSlip } from './SaleSlip';

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    name: 'Brake pads (front)',
    category: 'Brakes',
    selling_price: 180,
    cost_price: 100,
    stock_quantity: 10,
    low_stock_threshold: 2,
    compatible_vehicles: ['Sprinter'],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

const lines = [
  { product: makeProduct(), quantity: 2 },
  { product: makeProduct({ id: 'p2', name: 'Oil filter', selling_price: 45 }), quantity: 1 },
];

describe('SaleSlip', () => {
  it('shows total 405 for 2x180 + 1x45', () => {
    render(<SaleSlip lines={lines} onSetQuantity={vi.fn()} onPayCash={vi.fn()} onPayCredit={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'This sale' })).toBeInTheDocument();
    expect(screen.getByTestId('sale-total')).toHaveTextContent('GH₵405.00');
  });

  it('disables pay buttons when empty', () => {
    render(<SaleSlip lines={[]} onSetQuantity={vi.fn()} onPayCash={vi.fn()} onPayCredit={vi.fn()} />);
    expect(screen.getByText('Tap a part to add it')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Paid cash' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'On credit' })).toBeDisabled();
  });

  it('plus calls onSetQuantity with quantity+1', async () => {
    const onSet = vi.fn();
    render(<SaleSlip lines={lines} onSetQuantity={onSet} onPayCash={vi.fn()} onPayCredit={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add one Brake pads (front)' }));
    expect(onSet).toHaveBeenCalledWith('p1', 3);
    await userEvent.click(screen.getByRole('button', { name: 'Remove one Oil filter' }));
    expect(onSet).toHaveBeenCalledWith('p2', 0);
  });
});
