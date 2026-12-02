import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button, Chip, MoneyText, Sheet } from './index';

describe('ui primitives', () => {
  it('Button busy disables and sets aria-busy', () => {
    render(<Button busy>Save sale</Button>);
    const b = screen.getByRole('button', { name: 'Save sale' });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute('aria-busy', 'true');
  });

  it('Chip exposes aria-pressed', () => {
    render(<Chip selected onClick={() => {}}>Brakes</Chip>);
    expect(screen.getByRole('button', { name: 'Brakes' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('Sheet closes on Escape', async () => {
    const onClose = vi.fn();
    render(<Sheet open onClose={onClose} title="Take payment"><button>Inside</button></Sheet>);
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Sheet keeps Tab focus inside the panel', async () => {
    render(
      <>
        <button>Behind</button>
        <Sheet open onClose={() => {}} title="Take payment">
          <button>First</button>
          <button>Last</button>
        </Sheet>
      </>,
    );
    const first = screen.getByRole('button', { name: 'First' });
    const last = screen.getByRole('button', { name: 'Last' });
    last.focus();
    await userEvent.tab();
    expect(first).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(last).toHaveFocus();
  });

  it('Sheet ignores Escape while inside a hidden ancestor', async () => {
    const onClose = vi.fn();
    render(
      <div hidden>
        <Sheet open onClose={onClose} title="Paid cash">
          <button>Inside</button>
        </Sheet>
      </div>,
    );
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('Sheet keeps focus on an autofocused child', () => {
    render(
      <Sheet open onClose={() => {}} title="Paid cash">
        <label>
          Amount received
          <input autoFocus />
        </label>
      </Sheet>,
    );
    expect(screen.getByLabelText('Amount received')).toHaveFocus();
  });

  it('Sheet returns focus to the opener after an autofocused child', () => {
    function Host({ open }: { open: boolean }) {
      return (
        <>
          <button>Opener</button>
          <Sheet open={open} onClose={() => {}} title="Paid cash">
            <input aria-label="Amount received" autoFocus />
          </Sheet>
        </>
      );
    }
    const { rerender } = render(<Host open={false} />);
    const opener = screen.getByRole('button', { name: 'Opener' });
    opener.focus();
    rerender(<Host open />);
    expect(screen.getByLabelText('Amount received')).toHaveFocus();
    rerender(<Host open={false} />);
    expect(opener).toHaveFocus();
  });

  it('Sheet renders nothing when closed', () => {
    render(<Sheet open={false} onClose={() => {}} title="x">hi</Sheet>);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('MoneyText formats cedis', () => {
    render(<MoneyText amount={405} />);
    expect(screen.getByText('GH₵405.00')).toBeInTheDocument();
  });
});
