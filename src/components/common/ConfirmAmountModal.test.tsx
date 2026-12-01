import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmAmountModal } from './ConfirmAmountModal';

describe('ConfirmAmountModal', () => {
  it('confirm modal focuses cancel on open', () => {
    render(<ConfirmAmountModal isOpen amount={50} onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'No, go back' })).toHaveFocus();
  });
});
