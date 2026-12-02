/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { UserSession } from './types';
import { authService } from './services/authService';
import { receiptService } from './services/receiptService';
import { settingsService } from './services/settingsService';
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
import { ReceiptPrintHost } from './components/common/ReceiptPrintHost';

export default function App() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [section, setSection] = useState<Section>(DEFAULT_SECTION);
  const [selectedSaleId, setSelectedSaleId] = useState<string | undefined>(undefined);

  // Initialize session
  useEffect(() => {
    authService.getSession().then((session) => {
      if (session.isLoggedIn) {
        setUser(session);
      }
    });
  }, []);

  // Load shop settings once after login so printing can format the receipt without waiting.
  const loggedIn = !!user?.isLoggedIn;
  useEffect(() => {
    if (!loggedIn) return;
    let cancelled = false;
    settingsService
      .getSettings()
      .then((settings) => {
        if (!cancelled) receiptService.setShopSettings(settings);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [loggedIn]);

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

      <ReceiptPrintHost />
    </div>
  );
}
