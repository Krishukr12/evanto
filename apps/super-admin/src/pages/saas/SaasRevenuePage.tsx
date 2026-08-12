import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChartCard } from '@venue-manager/ui';
import { SaasPageChrome } from '@/components/saas-page-chrome';
import {
  fetchSaasAnalytics,
  fetchSaasOverview,
  formatInr,
  type SaasAnalytics,
  type SaasOverview,
} from '@/lib/saas';

export function SaasRevenuePage() {
  const [overview, setOverview] = useState<SaasOverview | null>(null);
  const [analytics, setAnalytics] = useState<SaasAnalytics | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      const [ov, an] = await Promise.all([
        fetchSaasOverview(),
        fetchSaasAnalytics({ days: 30, bucket: 'day' }),
      ]);
      setOverview(ov);
      setAnalytics(an);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load revenue');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const revenueChart = useMemo(
    () =>
      (analytics?.revenueSeries || []).map((row) => ({
        date: row.date,
        value: row.billedRevenue,
      })),
    [analytics],
  );

  return (
    <SaasPageChrome
      title="Revenue"
      subtitle="MRR, ARR, and billed SaaS invoice totals. Marketplace GMV stays under Finance → Reports."
      onRefresh={() => void load()}
      activePath="/saas/revenue"
      actions={
        <Link
          to="/saas/analytics"
          className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-emerald-700 hover:bg-slate-50"
        >
          Full analytics
        </Link>
      }
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="grid gap-3 md:grid-cols-3">
        <div className="sa-card p-6">
          <p className="text-xs font-semibold uppercase text-slate-500">MRR</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">{formatInr(overview?.mrr)}</p>
          <p className="mt-2 text-xs text-slate-500">
            Excludes trials and legacy unlimited. Yearly plans contribute price/12.
          </p>
        </div>
        <div className="sa-card p-6">
          <p className="text-xs font-semibold uppercase text-slate-500">ARR</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">{formatInr(overview?.arr)}</p>
          <p className="mt-2 text-xs text-slate-500">Annualized from current MRR.</p>
        </div>
        <div className="sa-card p-6">
          <p className="text-xs font-semibold uppercase text-slate-500">Paid SaaS invoices</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">
            {formatInr(overview?.billedRevenue)}
          </p>
          <p className="mt-2 text-xs text-slate-500">All-time sum of PAID billing invoices.</p>
        </div>
      </div>

      <ChartCard
        title="Billed revenue (last 30 days)"
        description="Daily PAID SaaS invoice totals"
        data={revenueChart}
        valueFormatter={(v) => formatInr(v)}
        color="#059669"
        height={220}
      />

      <section className="sa-card p-5">
        <h2 className="text-sm font-semibold text-slate-900">Subscription health</h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Paying', overview?.payingSubscriptions],
            ['Trialing', overview?.trialing],
            ['Grace', overview?.grace],
            ['Past due', overview?.pastDue],
            ['Cancelled', overview?.cancelled],
            ['Expired', overview?.expired],
            ['Open invoices', overview?.openInvoices],
            ['Active (all non-terminal)', overview?.activeSubscriptions],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-lg bg-slate-50 px-3 py-3">
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className="mt-1 text-lg font-semibold text-slate-900">{value ?? '—'}</dd>
            </div>
          ))}
        </dl>
      </section>
    </SaasPageChrome>
  );
}
