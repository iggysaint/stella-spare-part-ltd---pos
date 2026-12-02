import { useEffect, useState } from 'react';
import { salesService } from '../../services/salesService';
import { paymentService } from '../../services/paymentService';
import { reportService, type ReportSummary } from '../../services/reportService';
import { Button, Chip, EmptyState, MoneyText } from '../../ui';
import { drawerSummary, MAX_ROWS, type DrawerSummary } from './drawer';
import { PERIODS, periodRange, type Period } from './period';
import { PastSales } from './PastSales';

function Part({ label, amount }: { label: string; amount: number }) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-3 py-1 text-[15px] text-ink-soft">
      <span className="min-w-0 break-words">{label}</span>
      <MoneyText amount={amount} size="sm" />
    </li>
  );
}

export function TodayScreen({ initialSaleId }: { initialSaleId?: string | null }) {
  const [period, setPeriod] = useState<Period>('today');
  // `tooMany` is set instead of a summary when sales hit the row cap.
  const [drawer, setDrawer] = useState<DrawerSummary | null>(null);
  const [tooMany, setTooMany] = useState(false);
  const [drawerError, setDrawerError] = useState(false);
  const [report, setReport] = useState<ReportSummary | null>(null);
  const [reportError, setReportError] = useState(false);
  const [drawerKey, setDrawerKey] = useState(0);
  const [reportKey, setReportKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setDrawer(null);
    setTooMany(false);
    setDrawerError(false);
    const { start, end } = periodRange(period);
    // Both must load; a drawer total built from only one of them would be wrong.
    Promise.all([salesService.getSales({ period }), paymentService.getPaymentsBetween(start, end)])
      .then(([sales, payments]) => {
        if (cancelled) return;
        if (sales.length >= MAX_ROWS) {
          setTooMany(true);
          return;
        }
        // Throws (and shows the drawer error) if payments lack sale_id.
        setDrawer(drawerSummary(sales, payments));
      })
      .catch((err) => {
        console.error('Drawer total failed:', err);
        if (!cancelled) setDrawerError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [period, drawerKey]);

  useEffect(() => {
    let cancelled = false;
    setReport(null);
    setReportError(false);
    reportService
      .getReport(period)
      .then((r) => {
        if (!cancelled) setReport(r);
      })
      .catch(() => {
        if (!cancelled) setReportError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [period, reportKey]);

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-4 md:px-5 md:pb-6">
      <h1 className="sr-only">Today</h1>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Period">
        {PERIODS.map((p) => (
          <Chip key={p.id} selected={period === p.id} onClick={() => setPeriod(p.id)}>
            {p.label}
          </Chip>
        ))}
      </div>

      <section aria-label="Cash in the drawer" className="rounded-[16px] border border-line bg-surface p-4">
        <h2 className="text-[16px] font-bold text-ink-soft">Cash in the drawer</h2>
        {drawerError ? (
          <div role="alert" className="flex flex-col items-start gap-2 py-2">
            <p className="text-[16px] text-low">
              The drawer total could not load. Check the connection and try again.
            </p>
            <Button variant="secondary" onClick={() => setDrawerKey((k) => k + 1)}>
              Try again
            </Button>
          </div>
        ) : tooMany ? (
          <p role="alert" className="py-2 text-[16px] text-low">
            Too many sales to add up for this period.
            {period === 'all' && ' Choose Today, This week or This month.'}
          </p>
        ) : !drawer ? (
          <p className="py-2 text-[16px] text-ink-soft">Loading...</p>
        ) : (
          <>
            <div className="py-1 text-ink">
              <MoneyText amount={drawer.total} size="xl" />
            </div>
            <ul aria-label="What is in the drawer" className="mt-2 border-t border-line pt-2">
              <Part label="Cash sales" amount={drawer.cashSales} />
              <Part label="Paid up front on credit sales" amount={drawer.paidUpfront} />
              <Part label="Payments on old debts" amount={drawer.debtPayments} />
            </ul>
          </>
        )}
      </section>

      <section aria-label="Sales report" className="mt-4">
        {reportError ? (
          <EmptyState
            title="The report could not load. Check the connection and try again."
            action={
              <Button variant="secondary" onClick={() => setReportKey((k) => k + 1)}>
                Try again
              </Button>
            }
          />
        ) : !report ? (
          <p className="py-4 text-[16px] text-ink-soft">Loading report...</p>
        ) : report.transactionsCount >= MAX_ROWS ? (
          // The report is built from at most MAX_ROWS sales, so its numbers may be cut short.
          <p role="alert" className="py-2 text-[16px] text-low">
            Too many sales to add up for this period.
          </p>
        ) : (
          <>
            <ul aria-label="Sales totals" className="space-y-1">
              <li className="flex flex-wrap items-baseline justify-between gap-x-3 text-[16px] text-ink">
                <span className="font-bold">Total sales</span>
                <MoneyText amount={report.totalSales} size="md" />
              </li>
              <li className="flex flex-wrap items-baseline justify-between gap-x-3 text-[16px] text-ink">
                <span className="font-bold">Number of sales</span>
                <span className="font-bold" style={{ fontFeatureSettings: '"tnum"' }}>
                  {report.transactionsCount}
                </span>
              </li>
              <li className="flex flex-wrap items-baseline justify-between gap-x-3 text-[16px] text-ink">
                <span className="font-bold">Credit given</span>
                <MoneyText amount={report.creditSales} size="md" />
              </li>
            </ul>
            <h2 className="mb-1 mt-4 text-[20px] font-bold text-ink">Top items</h2>
            {report.topProducts.length === 0 ? (
              <p className="py-2 text-[16px] text-ink-soft">No items sold yet</p>
            ) : (
              <ul aria-label="Top items">
                {report.topProducts.map((p) => (
                  <li
                    key={p.id}
                    className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-line py-2"
                  >
                    <span className="min-w-0 flex-1 basis-40 break-words text-[16px] text-ink">
                      {p.name} <span className="text-ink-soft">× {p.quantitySold}</span>
                    </span>
                    <MoneyText amount={p.totalRevenue} size="sm" />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <PastSales period={period} initialSaleId={initialSaleId} />
    </div>
  );
}
