import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartCard } from '@venue-manager/ui';
import { SaasPageChrome } from '@/components/saas-page-chrome';
import {
  fetchSaasAnalytics,
  formatInr,
  type SaasAnalytics,
} from '@/lib/saas';

const RANGE_PRESETS = [
  { label: '30d', days: 30 },
  { label: '90d', days: 90 },
  { label: '180d', days: 180 },
] as const;

export function SaasAnalyticsPage() {
  const [days, setDays] = useState(30);
  const [bucket, setBucket] = useState<'day' | 'week'>('day');
  const [data, setData] = useState<SaasAnalytics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchSaasAnalytics({ days, bucket }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [days, bucket]);

  const revenueChart = useMemo(
    () =>
      (data?.revenueSeries || []).map((row) => ({
        date: row.date,
        value: row.billedRevenue,
      })),
    [data],
  );

  const lifecycleChart = useMemo(
    () =>
      (data?.lifecycleSeries || []).map((row) => ({
        ...row,
        label: new Date(row.date).toLocaleDateString('en-IN', {
          month: 'short',
          day: 'numeric',
        }),
      })),
    [data],
  );

  const summaryCards = [
    { label: 'MRR (now)', value: formatInr(data?.snapshot.mrr) },
    { label: 'ARR (now)', value: formatInr(data?.snapshot.arr) },
    { label: 'Billed (period)', value: formatInr(data?.summary.billedRevenue) },
    { label: 'Collected (period)', value: formatInr(data?.summary.paymentsCollected) },
    {
      label: 'Trial → paid',
      value:
        data?.summary.trialToPaidRate != null ? `${data.summary.trialToPaidRate}%` : '—',
    },
    {
      label: 'Logo churn',
      value:
        data?.summary.logoChurnRate != null ? `${data.summary.logoChurnRate}%` : '—',
      hint: 'Cancellations ÷ paying base',
    },
  ];

  return (
    <SaasPageChrome
      title="Analytics"
      subtitle="Subscription revenue, lifecycle events, and conversion over time."
      onRefresh={() => void load()}
      activePath="/saas/analytics"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
            {RANGE_PRESETS.map((p) => (
              <button
                key={p.days}
                type="button"
                onClick={() => setDays(p.days)}
                className={
                  days === p.days
                    ? 'rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white'
                    : 'rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50'
                }
              >
                {p.label}
              </button>
            ))}
          </div>
          <select
            value={bucket}
            onChange={(e) => setBucket(e.target.value === 'week' ? 'week' : 'day')}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            <option value="day">Daily</option>
            <option value="week">Weekly</option>
          </select>
        </div>
      }
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {loading && !data ? (
        <p className="text-sm text-slate-500">Loading analytics…</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {summaryCards.map((card) => (
              <div key={card.label} className="sa-card p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {card.label}
                </p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">{card.value}</p>
                {card.hint ? <p className="mt-1 text-xs text-slate-500">{card.hint}</p> : null}
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard
              title="Billed revenue"
              description={`PAID SaaS invoices by ${bucket}`}
              data={revenueChart}
              valueFormatter={(v) => formatInr(v)}
              color="#059669"
              height={240}
            />

            <section className="sa-card min-w-0 p-5">
              <h2 className="text-sm font-semibold text-slate-900">Lifecycle events</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Trials, activations, cancellations, expirations
              </p>
              {lifecycleChart.length === 0 ? (
                <p className="mt-8 text-center text-sm text-slate-500">No lifecycle events yet.</p>
              ) : (
                <div className="mt-4 h-60 min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={lifecycleChart} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 12,
                          border: '1px solid #e2e8f0',
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Line type="monotone" dataKey="trialsStarted" name="Trials" stroke="#0ea5e9" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="activated" name="Activated" stroke="#059669" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="cancelled" name="Cancelled" stroke="#e11d48" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="expired" name="Expired" stroke="#a855f7" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="sa-card p-5">
              <h2 className="text-sm font-semibold text-slate-900">Period funnel</h2>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                {[
                  ['Trials started', data?.funnel.trialsStarted],
                  ['Activated', data?.funnel.activated],
                  ['Renewed', data?.summary.renewed],
                  ['Reactivated', data?.funnel.reactivated],
                  ['Cancelled', data?.funnel.cancelled],
                  ['Expired', data?.funnel.expired],
                  ['Grace started', data?.summary.graceStarted],
                  ['Past due events', data?.summary.pastDueEvents],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-lg bg-slate-50 px-3 py-3">
                    <dt className="text-xs text-slate-500">{label}</dt>
                    <dd className="mt-1 text-lg font-semibold text-slate-900">{value ?? '—'}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="sa-card p-5">
              <h2 className="text-sm font-semibold text-slate-900">Plan mix (live)</h2>
              <ul className="mt-4 space-y-2">
                {(data?.distribution || []).map((row) => (
                  <li
                    key={row.planVersionId}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-slate-800">
                      {row.planName || row.planCode}
                      {row.isLegacy ? (
                        <span className="ml-2 text-xs text-amber-700">legacy</span>
                      ) : null}
                    </span>
                    <span className="tabular-nums text-slate-600">{row.count}</span>
                  </li>
                ))}
                {!data?.distribution?.length ? (
                  <li className="text-sm text-slate-500">No active subscriptions yet.</li>
                ) : null}
              </ul>
            </section>
          </div>
        </>
      )}
    </SaasPageChrome>
  );
}
