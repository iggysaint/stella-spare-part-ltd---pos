import { describe, it, expect, vi } from 'vitest';
import { StatusStrip } from './StatusStrip';

vi.mock('../../hooks/useOnlineStatus', () => ({ useOnlineStatus: () => false }));
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TopBar, PhoneHeader } from './TopBar';
import { PhoneNav } from './PhoneNav';
import { NAV_SECTIONS, DEFAULT_SECTION, legacyTabToSection } from './sections';

function renderBar(section: Parameters<typeof TopBar>[0]['section'] = DEFAULT_SECTION, onNavigate = vi.fn(), onLogout = vi.fn()) {
  render(<TopBar section={section} onNavigate={onNavigate} userName="Ama" onLogout={onLogout} />);
  return { onNavigate, onLogout };
}

describe('app shell', () => {
  it('opens on Sell', () => {
    expect(DEFAULT_SECTION).toBe('sell');
    renderBar();
    expect(screen.getByRole('button', { name: 'Sell' })).toHaveAttribute('aria-current', 'page');
  });

  it('nav shows exactly Sell, Stock, Customers, Today', () => {
    expect(NAV_SECTIONS.map((s) => s.label)).toEqual(['Sell', 'Stock', 'Customers', 'Today']);
    render(<PhoneNav section="sell" onNavigate={() => {}} />);
    const nav = screen.getByRole('navigation');
    expect(within(nav).getAllByRole('button').map((b) => b.textContent)).toEqual(['Sell', 'Stock', 'Customers', 'Today']);
  });

  it("clicking Stock calls onNavigate('stock')", async () => {
    const { onNavigate } = renderBar();
    await userEvent.click(screen.getByRole('button', { name: 'Stock' }));
    expect(onNavigate).toHaveBeenCalledWith('stock');
  });

  it('active tab has aria-current=page', () => {
    render(<PhoneNav section="customers" onNavigate={() => {}} />);
    expect(screen.getByRole('button', { name: 'Customers' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Sell' })).not.toHaveAttribute('aria-current');
  });

  it('account menu offers Settings and Log out', async () => {
    const { onNavigate, onLogout } = renderBar();
    await userEvent.click(screen.getByRole('button', { name: /Account/ }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Settings' }));
    expect(onNavigate).toHaveBeenCalledWith('settings');
    await userEvent.click(screen.getByRole('button', { name: /Account/ }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Log out' }));
    expect(onLogout).toHaveBeenCalled();
  });

  it('shell renders the offline indicator', () => {
    render(<StatusStrip />);
    expect(screen.getByText(/offline/i)).toBeInTheDocument();
  });

  it('phone header shows the section title and an account menu', async () => {
    const onNavigate = vi.fn();
    const onLogout = vi.fn();
    render(<PhoneHeader section="stock" onNavigate={onNavigate} onLogout={onLogout} />);
    expect(screen.getByRole('heading', { name: 'Stock' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Account' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Settings' }));
    expect(onNavigate).toHaveBeenCalledWith('settings');
    await userEvent.click(screen.getByRole('button', { name: 'Account' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Log out' }));
    expect(onLogout).toHaveBeenCalled();
  });

  it('maps old tab ids to sections', () => {
    expect(legacyTabToSection('pos')).toBe('sell');
    expect(legacyTabToSection('products')).toBe('stock');
    expect(legacyTabToSection('credit')).toBe('customers');
    expect(legacyTabToSection('reports')).toBe('today');
    expect(legacyTabToSection('dashboard')).toBe('sell');
    expect(legacyTabToSection('nonsense')).toBe('sell');
  });
});
