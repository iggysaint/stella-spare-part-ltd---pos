import { describe, it, expect, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

vi.mock('./services/authService', () => ({
  authService: {
    getSession: () => Promise.resolve({ isLoggedIn: true, name: 'Ama' }),
    logout: vi.fn(),
  },
}));
const setShopSettings = vi.hoisted(() => vi.fn());
const shopSettings = vi.hoisted(() => ({ shop_name: 'Loaded Shop' }));
vi.mock('./services/receiptService', () => ({
  PRINT_RECEIPT_EVENT: 'stella:print-receipt',
  receiptService: { setShopSettings },
}));
vi.mock('./services/settingsService', () => ({
  settingsService: { getSettings: () => Promise.resolve(shopSettings) },
}));
vi.mock('./features/account/LoginScreen', () => ({ LoginScreen: () => <div>login</div> }));
vi.mock('./features/sell/SellScreen', () => ({
  SellScreen: ({ onViewSale, onOpenToday }: { onViewSale: (id: string) => void; onOpenToday: () => void }) => (
    <>
      <button onClick={() => onViewSale('s1')}>view sale stub</button>
      <button onClick={onOpenToday}>check today stub</button>
    </>
  ),
}));
vi.mock('./features/today/TodayScreen', () => ({
  TodayScreen: ({ initialSaleId }: { initialSaleId?: string }) => <div>today {initialSaleId}</div>,
}));
vi.mock('./features/stock/StockScreen', () => ({ StockScreen: () => <div>products</div> }));
vi.mock('./features/customers/CustomersScreen', () => ({ CustomersScreen: () => <div>customers</div> }));
vi.mock('./features/account/SettingsScreen', () => ({ SettingsScreen: () => <div>settings</div> }));
vi.mock('./components/common/ThermalReceipt', () => ({
  ThermalReceipt: () => <div data-testid="receipt">receipt stub</div>,
}));
vi.mock('./hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

describe('App wiring', () => {
  it('opens on Sell and sends a viewed sale to Today with its id', async () => {
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    render(<App />);
    await userEvent.click(await screen.findByText('view sale stub'));
    expect(await screen.findByText('today s1')).toBeInTheDocument();
  });

  it('Check Today from Sell opens Today without a sale and keeps Sell mounted', async () => {
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    render(<App />);
    await userEvent.click(await screen.findByText('check today stub'));
    expect(await screen.findByText(/^today/)).toBeInTheDocument();
    // Sell stays mounted (hidden) so the unsaved sale lines survive the trip to Today.
    expect(screen.getByText('check today stub').closest('[hidden]')).not.toBeNull();
  });

  it('renders the print receipt outside the app container, straight under body', async () => {
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    const { container } = render(<App />);
    await screen.findByText('view sale stub');
    act(() => {
      window.dispatchEvent(new CustomEvent('stella:print-receipt', { detail: { sale: { id: 's1' }, receipt: { receiptNumber: 'R-1' } } }));
    });
    const receipt = await screen.findByTestId('receipt');
    const printContainer = document.body.querySelector('.print-container');
    expect(printContainer).not.toBeNull();
    expect(printContainer).toContainElement(receipt);
    expect(printContainer!.parentElement).toBe(document.body);
    expect(container.contains(printContainer)).toBe(false);
    expect(printContainer).toHaveClass('print-only');
    expect(printContainer).toHaveClass('hidden');
  });

  it('loads shop settings after login so printing never waits for them', async () => {
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    render(<App />);
    await screen.findByText('view sale stub');
    await waitFor(() => expect(setShopSettings).toHaveBeenCalledWith(shopSettings));
  });
});
