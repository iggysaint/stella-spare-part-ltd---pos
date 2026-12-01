import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

vi.mock('./services/authService', () => ({
  authService: {
    getSession: () => Promise.resolve({ isLoggedIn: true, name: 'Ama' }),
    logout: vi.fn(),
  },
}));
vi.mock('./services/receiptService', () => ({ receiptService: { formatReceipt: vi.fn() } }));
vi.mock('./components/auth/LoginScreen', () => ({ LoginScreen: () => <div>login</div> }));
vi.mock('./components/pos/PosScreen', () => ({
  PosScreen: ({ onViewSaleHistory }: { onViewSaleHistory: (id: string) => void }) => (
    <button onClick={() => onViewSaleHistory('s1')}>view sale stub</button>
  ),
}));
vi.mock('./components/sales/SalesHistoryScreen', () => ({
  SalesHistoryScreen: ({ initialSaleId }: { initialSaleId?: string }) => (
    <div>history {initialSaleId}</div>
  ),
}));
vi.mock('./components/reports/ReportsScreen', () => ({ ReportsScreen: () => <div>reports</div> }));
vi.mock('./components/products/ProductsScreen', () => ({ ProductsScreen: () => <div>products</div> }));
vi.mock('./components/customers/CustomersScreen', () => ({ CustomersScreen: () => <div>customers</div> }));
vi.mock('./components/settings/SettingsScreen', () => ({ SettingsScreen: () => <div>settings</div> }));
vi.mock('./components/common/ThermalReceipt', () => ({ ThermalReceipt: () => null }));
vi.mock('./hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

describe('App wiring', () => {
  it('opens on Sell and sends a viewed sale to Today with its id', async () => {
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    render(<App />);
    await userEvent.click(await screen.findByText('view sale stub'));
    expect(await screen.findByText('history s1')).toBeInTheDocument();
    expect(screen.getByText('reports')).toBeInTheDocument();
  });
});
