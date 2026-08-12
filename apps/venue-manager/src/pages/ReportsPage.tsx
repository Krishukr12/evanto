import { useEffect, useState } from 'react';
import { CrmPageFrame } from '@/components/crm-page-frame';
import { formatSaasApiError } from '@/lib/saas-errors';
import { useVenue } from '@/lib/venue-context';
import { fetchOwnerReports, formatMoney } from '@/lib/owner';

export function ReportsPage() {
  const { businessIdParam } = useVenue();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchOwnerReports>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchOwnerReports(days, businessIdParam));
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to load reports'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, businessIdParam]);

  const max = Math.max(1, ...(data?.revenueSeries.map((p) => p.value) || [1]));

  return (
    <CrmPageFrame
      eyebrow="Operations"
      title="Reports"
      featureKey="module.reports"
      subtitle="Revenue and booking performance for your businesses."
      onRefresh={() => void load()}
      actions={
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
        >
          {[7, 30, 90].map((d) => (
            <option key={d} value={d}>
              Last {d} days
            </option>
          ))}
        </select>
      }
    >
      {loading ? (
        <p className="ws-card px-6 py-12 text-center text-sm text-slate-500">Loading reports…</p>
      ) : error ? (
        <p className="ws-card px-6 py-12 text-center text-sm text-red-600">{error}</p>
      ) : data ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'GMV', value: formatMoney(data.kpis.gmv) },
              { label: 'Bookings', value: String(data.kpis.bookingCount) },
              { label: 'Confirmed', value: String(data.kpis.confirmedBookings) },
              { label: 'Lead conversion', value: `${data.kpis.conversionRate}%` },
            ].map((c) => (
              <div key={c.label} className="ws-card p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  {c.label}
                </p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">{c.value}</p>
              </div>
            ))}
          </section>

          <section className="ws-card p-5">
            <h2 className="text-sm font-semibold text-slate-900">Revenue series</h2>
            <div className="mt-4 flex h-48 items-end gap-1 overflow-x-auto">
              {data.revenueSeries.map((p) => (
                <div key={p.date} className="flex min-w-[8px] flex-1 flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t bg-[hsl(var(--ws-primary))]"
                    style={{ height: `${Math.max(4, (p.value / max) * 100)}%` }}
                    title={`${p.date}: ${formatMoney(p.value)}`}
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="ws-card overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3">
              <h2 className="text-sm font-semibold text-slate-900">By business</h2>
            </div>
            {data.byBusiness.length === 0 ? (
              <p className="px-6 py-8 text-center text-sm text-slate-500">No business breakdown.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.byBusiness.map((b) => (
                  <div key={b.name} className="flex items-center justify-between px-5 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-slate-900">{b.name}</p>
                      <p className="text-xs text-slate-500">{b.bookings} bookings</p>
                    </div>
                    <p className="font-semibold">{formatMoney(b.revenue)}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </CrmPageFrame>
  );
}
