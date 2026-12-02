import { Sale, ShopSettings } from '../types';
import { settingsService } from './settingsService';
import { formatReceiptDate } from '../utils/date';
import { formatCedi, roundMoney } from '../utils/currency';

export interface FormattedReceiptData {
  shopName: string;
  phoneNumber: string;
  address: string;
  receiptNumber: string;
  dateFormatted: string;
  customerName?: string;
  items: {
    name: string;
    qtyAndPrice: string;
    total: string;
  }[];
  subtotal: string;
  discount?: string;
  total: string;
  paymentMethod: string;
  // Cash details
  received?: string;
  change?: string;
  // Credit details
  amountPaidNow?: string;
  outstandingBalance?: string;
  footerText: string;
  paperSize: '58mm' | '80mm';
}

export const PRINT_RECEIPT_EVENT = 'stella:print-receipt';

export interface PrintReceiptDetail {
  sale: Sale;
  receipt: FormattedReceiptData;
}

class ReceiptService {
  // Shop settings loaded ahead of time (App loads them after login) so printing never waits on the network.
  private shopSettings: ShopSettings | null = null;

  setShopSettings(settings: ShopSettings | null): void {
    this.shopSettings = settings ? { ...settings } : null;
  }

  getShopSettings(): ShopSettings {
    return this.shopSettings ? { ...this.shopSettings } : settingsService.getDefaultSettings();
  }

  async formatReceipt(sale: Sale, settings?: ShopSettings): Promise<FormattedReceiptData> {
    const shop = settings || await settingsService.getSettings();
    return this.formatReceiptSync(sale, shop);
  }

  formatReceiptSync(sale: Sale, shop: ShopSettings): FormattedReceiptData {
    const items = (sale.items || []).map((item) => ({
      name: item.product_name,
      qtyAndPrice: `${item.quantity} x ${formatCedi(item.unit_price)}`,
      total: formatCedi(item.total_price),
    }));

    const gross = (sale.items || []).reduce((acc, i) => roundMoney(acc + i.total_price), 0);

    const formatted: FormattedReceiptData = {
      shopName: shop.shop_name,
      phoneNumber: shop.phone_number,
      address: shop.address,
      receiptNumber: sale.receipt_number,
      dateFormatted: formatReceiptDate(sale.created_at),
      customerName: sale.customer_name || undefined,
      items,
      subtotal: formatCedi(gross),
      discount: sale.discount_amount > 0 ? formatCedi(sale.discount_amount) : undefined,
      total: formatCedi(sale.total_amount),
      paymentMethod: sale.payment_method,
      footerText: shop.receipt_footer,
      paperSize: shop.receipt_paper_size,
    };

    if (sale.payment_method === 'CASH') {
      formatted.received = formatCedi(sale.amount_received);
      formatted.change = formatCedi(sale.change_given);
    } else if (sale.payment_method === 'CREDIT') {
      formatted.amountPaidNow = formatCedi(sale.amount_paid_now);
      formatted.outstandingBalance = formatCedi(sale.outstanding_credit);
    }

    return formatted;
  }

  /**
   * Prints synchronously. iPhone (WebKit) only honours window.print() inside the tap itself,
   * so the receipt is rendered into the print container (ReceiptPrintHost, via flushSync) by
   * the event below and window.print() runs in the same call stack — no timers, no awaits.
   */
  printReceipt(sale: Sale): boolean {
    try {
      const receipt = this.formatReceiptSync(sale, this.getShopSettings());
      window.dispatchEvent(
        new CustomEvent<PrintReceiptDetail>(PRINT_RECEIPT_EVENT, {
          detail: { sale, receipt },
        })
      );
      window.print();
      return true;
    } catch (err) {
      console.error('Print failed:', err);
      return false;
    }
  }
}

export const receiptService = new ReceiptService();
