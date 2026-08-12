import { useEffect, useState } from 'react';
import { StatusBadge } from '@venue-manager/ui';
import { SubscriptionPageChrome } from '@/components/subscription-page-chrome';
import { fetchOwnerSaasEntitlements } from '@/lib/saas';

export function SubscriptionFeaturesPage() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchOwnerSaasEntitlements());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load entitlements');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const entitlements = (data?.entitlements as Array<Record<string, unknown>>) || [];

  return (
    <SubscriptionPageChrome
      title="Features"
      subtitle="What your current plan includes — booleans and limits."
      onRefresh={() => void load()}
      activePath="/subscription/features"
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {loading && !data ? (
        <p className="ws-card px-6 py-12 text-center text-sm text-slate-500">
          Loading features…
        </p>
      ) : (
        <section className="ws-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {String(data?.planName || data?.planCode || 'No plan')}
              </p>
              <p className="text-xs text-slate-500">
                Subscription: {data?.status ? String(data.status) : '—'}
              </p>
            </div>
            {data?.status ? <StatusBadge status={String(data.status)} /> : null}
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Feature</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Enabled</th>
                <th className="px-4 py-3">Limit</th>
              </tr>
            </thead>
            <tbody>
              {entitlements.map((row) => (
                <tr key={String(row.featureKey)} className="border-t border-slate-100">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{String(row.featureName)}</div>
                    <div className="font-mono text-xs text-slate-500">
                      {String(row.featureKey)}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{String(row.category || '—')}</td>
                  <td className="px-4 py-3">{String(row.type)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={row.enabled ? 'ENABLED' : 'DISABLED'} />
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {row.type === 'LIMIT'
                      ? row.limitValue == null
                        ? '∞'
                        : String(row.limitValue)
                      : '—'}
                  </td>
                </tr>
              ))}
              {!entitlements.length ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No entitlements available. Activate a plan to see features.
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
