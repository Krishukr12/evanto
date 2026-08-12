import { useEffect, useState } from 'react';
import { SubscriptionPageChrome } from '@/components/subscription-page-chrome';
import { fetchOwnerSaasUsage, formatDate } from '@/lib/saas';

export function SubscriptionUsagePage() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchOwnerSaasUsage());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load usage');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const items = (data?.items as Array<Record<string, unknown>>) || [];

  return (
    <SubscriptionPageChrome
      title="Usage"
      subtitle="Live resource counts and period quotas for your plan."
      onRefresh={() => void load()}
      activePath="/subscription/usage"
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {loading && !data ? (
        <p className="ws-card px-6 py-12 text-center text-sm text-slate-500">Loading usage…</p>
      ) : (
        <section className="ws-card overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-slate-900">
              Plan: {String(data?.planCode || '—')}
            </p>
            <p className="text-xs text-slate-500">
              Resource meters update live; quotas reset per billing period.
            </p>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Feature</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Used</th>
                <th className="px-4 py-3">Limit</th>
                <th className="px-4 py-3">Remaining</th>
                <th className="px-4 py-3">Period</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={String(item.featureKey)} className="border-t border-slate-100">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{String(item.featureName)}</div>
                    <div className="font-mono text-xs text-slate-500">
                      {String(item.featureKey)}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {String(item.type)}
                    {item.metering ? (
                      <span className="block text-xs text-slate-400">{String(item.metering)}</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {item.used == null ? '—' : String(item.used)}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {item.unlimited ? '∞' : item.limit == null ? '—' : String(item.limit)}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {item.remaining == null ? '—' : String(item.remaining)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {item.periodStart
                      ? `${formatDate(String(item.periodStart))} – ${formatDate(String(item.periodEnd))}`
                      : '—'}
                  </td>
                </tr>
              ))}
              {!items.length ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No usage meters for this plan.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </section>
      )}
    </SubscriptionPageChrome>
  );
}
