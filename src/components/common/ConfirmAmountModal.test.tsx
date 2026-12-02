import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmAmountModal } from './ConfirmAmountModal';

describe('ConfirmAmountModal', () => {
  it('confirm modal focuses cancel on open', () => {
    render(<ConfirmAmountModal isOpen amount={50} onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'No, go back' })).toHaveFocus();
  });

  it('confirm modal keeps Tab focus inside', async () => {
    render(
      <>
        <button>Behind</button>
        <ConfirmAmountModal isOpen amount={50} onConfirm={vi.fn()} onCancel={vi.fn()} />
      </>,
    );
    const cancel = screen.getByRole('button', { name: 'No, go back' });
    const confirm = screen.getByRole('button', { name: 'Yes, save' });
    confirm.focus();
    await userEvent.tab();
    expect(cancel).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(confirm).toHaveFocus();
  });
});
