/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { UserSession, Sale } from './types';
import { authService } from './services/authService';
import { receiptService } from './services/receiptService';
import { TopBar, PhoneHeader } from './ui/shell/TopBar';
import { StatusStrip } from './ui/shell/StatusStrip';
import { PhoneNav } from './ui/shell/PhoneNav';
import { DEFAULT_SECTION, type Section } from './ui/shell/sections';
import { LoginScreen } from './features/account/LoginScreen';
import { SellScreen } from './features/sell/SellScreen';
import { StockScreen } from './features/stock/StockScreen';
import { CustomersScreen } from './features/customers/CustomersScreen';
import { TodayScreen } from './features/today/TodayScreen';
import { SettingsScreen } from './features/account/SettingsScreen';
import { ThermalReceipt } from './components/common/ThermalReceipt';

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
        {/* Sell stays mounted while hidden so an unsaved sale survives a trip to Today. */}
        <div hidden={section !== 'sell'}>
          <SellScreen
            active={section === 'sell'}
            onViewSale={(saleId) => {
              setSelectedSaleId(saleId);
              setSection('today');
            }}
            onOpenToday={() => goTo('today')}
          />
        </div>

        {section === 'stock' && <StockScreen />}

        {section === 'customers' && <CustomersScreen />}

        {section === 'today' && <TodayScreen initialSaleId={selectedSaleId} />}

        {section === 'settings' && <SettingsScreen onLogout={handleLogout} user={user} />}
      </main>

      <PhoneNav section={section} onNavigate={goTo} />

      {/* Hidden thermal receipt for browser print. Portaled to <body>, outside #root,
          because the print CSS hides everything in #root except .print-container. */}
      {formattedPrintReceipt &&
        createPortal(
          <div className="print-container print-only hidden">
            <ThermalReceipt receipt={formattedPrintReceipt} />
          </div>,
          document.body,
        )}
    </div>
  );
}
