/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { UserSession, Sale } from './types';
import { authService } from './services/authService';
import { receiptService } from './services/receiptService';
import { TopBar, PhoneHeader } from './ui/shell/TopBar';
import { StatusStrip } from './ui/shell/StatusStrip';
import { PhoneNav } from './ui/shell/PhoneNav';
import { DEFAULT_SECTION, type Section } from './ui/shell/sections';
import { LoginScreen } from './components/auth/LoginScreen';
import { PosScreen } from './components/pos/PosScreen';
import { ProductsScreen } from './components/products/ProductsScreen';
import { CustomersScreen } from './components/customers/CustomersScreen';
import { SalesHistoryScreen } from './components/sales/SalesHistoryScreen';
import { ReportsScreen } from './components/reports/ReportsScreen';
import { SettingsScreen } from './components/settings/SettingsScreen';
import { ThermalReceipt } from './components/common/ThermalReceipt';

const LEGACY_TAB_TO_SECTION: Record<string, Section> = {
  dashboard: 'sell',
  pos: 'sell',
  products: 'stock',
  customers: 'customers',
  credit: 'customers',
  sales: 'today',
  reports: 'today',
  settings: 'settings',
};

export default function App() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [section, setSection] = useState<Section>(DEFAULT_SECTION);
  const [selectedSaleId, setSelectedSaleId] = useState<string | undefined>(undefined);
  const [currentPrintSale, setCurrentPrintSale] = useState<Sale | null>(null);
  const [formattedPrintReceipt, setFormattedPrintReceipt] = useState<any>(null);

  // Initialize session
  useEffect(() => {
    authService.getSession().then((session) => {
      if (session.isLoggedIn) {
        setUser(session);
      }
    });

    // Listen for receipt print events
    const handlePrintEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ sale: Sale }>;
      if (customEvent.detail?.sale) {
        setCurrentPrintSale(customEvent.detail.sale);
      }
    };

    window.addEventListener('stella:print-receipt', handlePrintEvent);
    return () => {
      window.removeEventListener('stella:print-receipt', handlePrintEvent);
    };
  }, []);

  // Format receipt when currentPrintSale changes
  useEffect(() => {
    if (currentPrintSale) {
      receiptService.formatReceipt(currentPrintSale).then(setFormattedPrintReceipt);
    } else {
      setFormattedPrintReceipt(null);
    }
  }, [currentPrintSale]);

  const handleLogout = async () => {
    await authService.logout();
    setUser(null);
  };

  const handleLoginSuccess = (loggedInUser: UserSession) => {
    setUser(loggedInUser);
    setSection(DEFAULT_SECTION);
  };

  const goTo = (next: Section) => {
    setSelectedSaleId(undefined);
    setSection(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Old screens still navigate with their previous tab ids; map them to sections.
  const handleLegacyNavigate = (tab: string) => goTo(LEGACY_TAB_TO_SECTION[tab] ?? DEFAULT_SECTION);

  // If not authenticated, show two-account counter login
  if (!user || !user.isLoggedIn) {
    return <LoginScreen onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen bg-bg flex flex-col text-ink pb-20 md:pb-8">
      <TopBar
        section={section}
        onNavigate={goTo}
        userName={user.name || 'Admin'}
        onLogout={handleLogout}
      />
      <PhoneHeader section={section} onNavigate={goTo} onLogout={handleLogout} />

      <StatusStrip />

      <main className="flex-1 w-full">
        {section === 'sell' && (
          <PosScreen
            onViewSaleHistory={(saleId) => {
              setSelectedSaleId(saleId);
              setSection('today');
            }}
            onNavigate={handleLegacyNavigate}
          />
        )}

        {section === 'stock' && <ProductsScreen />}

        {section === 'customers' && <CustomersScreen />}

        {section === 'today' && (
          <>
            <SalesHistoryScreen initialSaleId={selectedSaleId} onNavigate={handleLegacyNavigate} />
            <ReportsScreen />
          </>
        )}

        {section === 'settings' && <SettingsScreen onLogout={handleLogout} user={user} />}
      </main>

      <PhoneNav section={section} onNavigate={goTo} />

      {/* Hidden Thermal Receipt Print Element for Browser Print */}
      {formattedPrintReceipt && (
        <div className="print-only hidden">
          <ThermalReceipt receipt={formattedPrintReceipt} />
        </div>
      )}
    </div>
  );
}
