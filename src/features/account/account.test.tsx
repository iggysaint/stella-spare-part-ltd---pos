import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const login = vi.fn();
const getSettings = vi.fn();
const saveSettings = vi.fn();

vi.mock('../../services/authService', () => ({
  authService: { login: (...a: unknown[]) => login(...a) },
}));
vi.mock('../../services/settingsService', () => ({
  settingsService: {
    getSettings: (...a: unknown[]) => getSettings(...a),
    saveSettings: (...a: unknown[]) => saveSettings(...a),
    getDefaultSettings: () => ({
      shop_name: '',
      phone_number: '',
      address: '',
      receipt_footer: '',
      receipt_paper_size: '80mm',
      currency_symbol: 'GH₵',
    }),
  },
}));
vi.mock('../../services/productService', () => ({ productService: { getProducts: vi.fn() } }));
vi.mock('../../services/customerService', () => ({ customerService: { getCustomers: vi.fn() } }));
vi.mock('../../services/salesService', () => ({ salesService: { getSales: vi.fn() } }));
vi.mock('../../services/paymentService', () => ({ paymentService: {} }));
vi.mock('../../services/receiptService', () => ({ receiptService: { printReceipt: vi.fn(), setShopSettings: vi.fn() } }));
vi.mock('../../hooks/usePWAInstall', () => ({
  usePWAInstall: () => ({ isInstallable: false, isInstalled: false, isIOS: false, install: vi.fn() }),
}));

import { LoginScreen } from './LoginScreen';
import { SettingsScreen } from './SettingsScreen';

const shop = {
  shop_name: 'Stella Spare Part Ltd',
  phone_number: '024 000 0000',
  address: 'Kumasi',
  receipt_footer: 'Thank you',
  receipt_paper_size: '80mm' as const,
  currency_symbol: 'GH₵',
};

beforeEach(() => {
  vi.clearAllMocks();
  getSettings.mockResolvedValue(shop);
  saveSettings.mockResolvedValue(undefined);
  localStorage.clear();
});

describe('LoginScreen', () => {
  it('login requires choosing an account', async () => {
    const user = userEvent.setup();
    render(<LoginScreen onLoginSuccess={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Log in' });
    await user.type(screen.getByLabelText('Password'), 'secret123');
    expect(button).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /Mama Stella/ }));
    expect(button).toBeEnabled();
  });

  it('shows error from authService on wrong password', async () => {
    login.mockResolvedValue({ error: 'Wrong password', user: { isLoggedIn: false } });
    const onLoginSuccess = vi.fn();
    const user = userEvent.setup();
    render(<LoginScreen onLoginSuccess={onLoginSuccess} />);
    await user.click(screen.getByRole('button', { name: /Administrator/ }));
    await user.type(screen.getByLabelText('Password'), 'nope1234{Enter}');
    expect(await screen.findByText('Wrong password')).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith({ account: 'admin', password: 'nope1234' });
    expect(onLoginSuccess).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Administrator/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('calls onLoginSuccess with the user', async () => {
    const session = { isLoggedIn: true, name: 'Mama Stella' };
    login.mockResolvedValue({ user: session });
    const onLoginSuccess = vi.fn();
    const user = userEvent.setup();
    render(<LoginScreen onLoginSuccess={onLoginSuccess} />);
    await user.click(screen.getByRole('button', { name: /Mama Stella/ }));
    await user.type(screen.getByLabelText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(onLoginSuccess).toHaveBeenCalledWith(session));
  });

  it('password toggle has an accessible name', async () => {
    const user = userEvent.setup();
    render(<LoginScreen onLoginSuccess={vi.fn()} />);
    const toggle = screen.getByRole('button', { name: 'Show password' });
    await user.click(toggle);
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeInTheDocument();
  });

  it('login error clears when typing', async () => {
    login.mockResolvedValue({ error: 'Wrong password', user: { isLoggedIn: false } });
    const user = userEvent.setup();
    render(<LoginScreen onLoginSuccess={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: /Administrator/ }));
    await user.type(screen.getByLabelText('Password'), 'nope1234{Enter}');
    expect(await screen.findByText('Wrong password')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Password'), 'x');
    expect(screen.queryByText('Wrong password')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Wrong password')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Mama Stella/ }));
    expect(screen.queryByText('Wrong password')).toBeNull();
  });
});

describe('SettingsScreen', () => {
  const user0 = { isLoggedIn: true, name: 'Mama Stella' } as never;

  it('settings saves shop name via saveSettings', async () => {
    const user = userEvent.setup();
    render(<SettingsScreen onLogout={vi.fn()} user={user0} />);
    const name = await screen.findByLabelText('Shop name');
    await waitFor(() => expect(name).toHaveValue('Stella Spare Part Ltd'));
    await user.clear(name);
    await user.type(name, 'Stella Motors');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(saveSettings).toHaveBeenCalledWith(expect.objectContaining({ shop_name: 'Stella Motors' })),
    );
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  });

  it('shows Not saved when saving fails', async () => {
    saveSettings.mockRejectedValue(new Error('Disk full'));
    const user = userEvent.setup();
    render(<SettingsScreen onLogout={vi.fn()} user={user0} />);
    await waitFor(() => expect(screen.getByLabelText('Shop name')).toHaveValue('Stella Spare Part Ltd'));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Not saved. Disk full')).toBeInTheDocument();
  });

  it('theme switch toggles dark class on html', async () => {
    localStorage.setItem('stella_theme', 'light');
    const user = userEvent.setup();
    render(<SettingsScreen onLogout={vi.fn()} user={user0} />);
    await user.click(await screen.findByRole('button', { name: 'Dark' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Light' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('log out calls onLogout', async () => {
    const onLogout = vi.fn();
    const user = userEvent.setup();
    render(<SettingsScreen onLogout={onLogout} user={user0} />);
    await user.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(onLogout).toHaveBeenCalled();
  });
});
