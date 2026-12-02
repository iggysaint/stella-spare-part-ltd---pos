import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { ShopSettings, UserSession } from '../../types';
import { settingsService } from '../../services/settingsService';
import { productService } from '../../services/productService';
import { customerService } from '../../services/customerService';
import { salesService } from '../../services/salesService';
import { receiptService } from '../../services/receiptService';
import { getStoredTheme, applyTheme } from '../../utils/theme';
import type { Theme } from '../../utils/theme';
import { PWAInstallButton } from '../../components/common/PWAInstallButton';
import { Button, Chip } from '../../ui';

const fieldClass =
  'min-h-[48px] w-full rounded-[14px] border border-line bg-surface px-3.5 text-[16px] text-ink placeholder:text-ink-soft';
const labelClass = 'mb-1 block text-[15px] font-medium text-ink-soft';
const cardClass = 'space-y-4 rounded-2xl border border-line bg-surface p-5';

export function SettingsScreen({ onLogout, user }: { onLogout(): void; user: UserSession }) {
  const [settings, setSettings] = useState<ShopSettings>(settingsService.getDefaultSettings());
  const [theme, setTheme] = useState<Theme>('light');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    let alive = true;
    settingsService.getSettings().then((s) => {
      if (alive) setSettings(s);
    });
    setTheme(getStoredTheme());
    const onThemeChange = (e: Event) => {
      const next = (e as CustomEvent<{ theme: Theme }>).detail?.theme;
      if (next) setTheme(next);
    };
    window.addEventListener('stella:theme-change', onThemeChange);
    return () => {
      alive = false;
      window.removeEventListener('stella:theme-change', onThemeChange);
    };
  }, []);

  const chooseTheme = (next: Theme) => {
    setTheme(next);
    applyTheme(next);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setStatus(null);
    try {
      const saved = await settingsService.saveSettings(settings);
      receiptService.setShopSettings(saved);
      setStatus({ ok: true, text: 'Saved' });
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setStatus({ ok: false, text: `Not saved. ${message}`.trim() });
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  const handleTestPrint = () => {
    const testSale = {
      id: 'test_print',
      receipt_number: 'REC-TEST-PRINT',
      customer_id: null,
      customer_name: 'Test Customer',
      total_amount: 330,
      discount_amount: 0,
      payment_method: 'CASH' as const,
      amount_received: 350,
      amount_paid_now: 330,
      change_given: 20,
      outstanding_credit: 0,
      created_at: new Date().toISOString(),
      items: [
        {
          id: 't_item_1',
          sale_id: 'test_print',
          product_id: 'prod_test_01',
          product_name: 'Brake Pad (Front) - Test',
          quantity: 1,
          unit_price: 250,
          total_price: 250,
        },
        {
          id: 't_item_2',
          sale_id: 'test_print',
          product_id: 'prod_test_02',
          product_name: 'Oil Filter (Diesel) - Test',
          quantity: 1,
          unit_price: 80,
          total_price: 80,
        },
      ],
    };

    receiptService.printReceipt(testSale);
  };

  const handleExportData = async () => {
    const [products, customers, sales, currentSettings] = await Promise.all([
      productService.getProducts(),
      customerService.getCustomers(),
      salesService.getSales(),
      settingsService.getSettings(),
    ]);

    const backup = {
      products,
      customers,
      sales,
      settings: currentSettings,
      exportedAt: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stella_pos_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-5 text-ink md:py-6">
      <h1 className="text-[24px] font-extrabold">Settings</h1>

      <form onSubmit={save} className={cardClass}>
        <h2 className="text-[18px] font-bold">Shop details</h2>
        <label className="block">
          <span className={labelClass}>Shop name</span>
          <input
            type="text"
            required
            value={settings.shop_name}
            onChange={(e) => setSettings({ ...settings, shop_name: e.target.value })}
            className={fieldClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Phone</span>
          <input
            type="tel"
            required
            value={settings.phone_number}
            onChange={(e) => setSettings({ ...settings, phone_number: e.target.value })}
            className={fieldClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Address</span>
          <input
            type="text"
            required
            value={settings.address}
            onChange={(e) => setSettings({ ...settings, address: e.target.value })}
            className={fieldClass}
          />
        </label>
        <label className="block">
          <span className={labelClass}>Receipt footer</span>
          <textarea
            rows={2}
            value={settings.receipt_footer}
            onChange={(e) => setSettings({ ...settings, receipt_footer: e.target.value })}
            className={`${fieldClass} py-2.5`}
          />
        </label>

        <div>
          <span className={labelClass}>Receipt paper size</span>
          <div className="flex gap-2">
            <Chip
              selected={settings.receipt_paper_size === '80mm'}
              onClick={() => setSettings({ ...settings, receipt_paper_size: '80mm' })}
            >
              80mm
            </Chip>
            <Chip
              selected={settings.receipt_paper_size === '58mm'}
              onClick={() => setSettings({ ...settings, receipt_paper_size: '58mm' })}
            >
              58mm
            </Chip>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" busy={saving}>
            Save changes
          </Button>
          {status && (
            <p
              role={status.ok ? 'status' : 'alert'}
              className={`text-[15px] font-medium ${status.ok ? 'text-ink-soft' : 'text-low'}`}
            >
              {status.text}
            </p>
          )}
        </div>
      </form>

      <section className={cardClass}>
        <h2 className="text-[18px] font-bold">Appearance</h2>
        <div className="flex gap-2">
          <Chip selected={theme === 'light'} onClick={() => chooseTheme('light')}>
            Light
          </Chip>
          <Chip selected={theme === 'dark'} onClick={() => chooseTheme('dark')}>
            Dark
          </Chip>
        </div>
      </section>

      <section className={cardClass}>
        <h2 className="text-[18px] font-bold">This device</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={handleTestPrint}>
            Test print
          </Button>
          <Button variant="secondary" onClick={handleExportData}>
            Download backup
          </Button>
          <PWAInstallButton />
        </div>
      </section>

      <section className={`${cardClass} flex flex-wrap items-center justify-between gap-3`}>
        <p className="text-[15px] text-ink-soft">Logged in as {user.name || 'Administrator'}</p>
        <Button variant="danger" onClick={onLogout}>
          Log out
        </Button>
      </section>
    </div>
  );
}
