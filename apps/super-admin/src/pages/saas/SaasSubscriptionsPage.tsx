import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { StatusBadge } from '@venue-manager/ui';
import { SaasPageChrome } from '@/components/saas-page-chrome';
import {
  cancelSaasSubscription,
  changeSaasSubscriptionPlan,
  fetchActivePlanVersions,
  fetchSaasSubscriptions,
  formatInr,
  reactivateSaasSubscription,
} from '@/lib/saas';

const FILTERS = [
  { value: '', label: 'All live' },
  { value: 'TRIALING', label: 'Trial' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'GRACE_PERIOD', label: 'Grace' },
  { value: 'PAST_DUE', label: 'Past due' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'EXPIRED', label: 'Expired' },
];

export function SaasSubscriptionsPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [planVersions, setPlanVersions] = useState<
    Array<{ id: string; label: string; planCode: string }>
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [changeMap, setChangeMap] = useState<Record<string, string>>({});

  const load = async () => {
    setError(null);
    try {
      const [subs, versions] = await Promise.all([
        fetchSaasSubscriptions({ status: status || undefined, q: q || undefined }),
        fetchActivePlanVersions(),
      ]);
      setItems(subs.data);
      setPlanVersions(versions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load subscriptions');
    }
  };

  useEffect(() => {
    void load();
  }, [status]);

  return (
    <SaasPageChrome
      title="Subscriptions"
      subtitle="Assign, change, cancel, and reactivate tenant subscriptions. Filter trials and grace periods."
      onRefresh={() => void load()}
      activePath="/saas/subscriptions"
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value || 'all'}
            type="button"
            onClick={() => {
              if (f.value) setParams({ status: f.value });
              else setParams({});
            }}
            className={
              status === f.value
                ? 'rounded-full bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white'
                : 'rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600'
            }
          >
            {f.label}
          </button>
        ))}
        <input
          className="ml-auto h-9 rounded-lg border border-slate-200 px-3 text-sm"
          placeholder="Search org…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void load();
          }}
        />
      </div>

      <div className="sa-card overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Organization</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Interval</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((sub) => {
              const org = sub.organization as Record<string, unknown> | undefined;
              const pv = sub.planVersion as Record<string, unknown> | undefined;
              const plan = pv?.plan as Record<string, unknown> | undefined;
              const id = String(sub.id);
              return (
                <tr key={id} className="border-t border-slate-100 align-top">
                  <td className="px-4 py-3">
                    {org?.id ? (
                      <Link
                        to={`/saas/organizations/${org.id}`}
                        className="font-medium text-emerald-700"
                      >
                        {String(org.name)}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {String(plan?.name || '—')}
                    <div className="text-xs text-slate-500">{String(plan?.code || '')}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={String(sub.status)} />
                  </td>
                  <td className="px-4 py-3">{String(sub.billingInterval)}</td>
                  <td className="px-4 py-3">{formatInr(pv?.priceMonthly as number)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap gap-1">
                        <select
                          className="h-8 max-w-[180px] rounded border border-slate-200 px-2 text-xs"
                          value={changeMap[id] || ''}
                          onChange={(e) =>
                            setChangeMap((m) => ({ ...m, [id]: e.target.value }))
                          }
                        >
                          <option value="">Change plan…</option>
                          {planVersions.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="h-8 rounded bg-slate-900 px-2 text-xs text-white"
                          onClick={() => {
                            const planVersionId = changeMap[id];
                            if (!planVersionId) return;
                            void changeSaasSubscriptionPlan(id, { planVersionId })
                              .then(load)
                              .catch((err) =>
                                setError(err instanceof Error ? err.message : 'Change failed'),
                              );
                          }}
                        >
                          Apply
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2 text-xs">
                        <button
                          type="button"
                          className="text-rose-700"
                          onClick={() =>
                            void cancelSaasSubscription(id, { reason: 'Admin cancel' })
                              .then(load)
                              .catch((err) =>
                                setError(err instanceof Error ? err.message : 'Cancel failed'),
                              )
                          }
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="text-emerald-700"
                          onClick={() =>
                            void reactivateSaasSubscription(id)
                              .then(load)
                              .catch((err) =>
                                setError(
                                  err instanceof Error ? err.message : 'Reactivate failed',
                                ),
                              )
                          }
                        >
                          Reactivate
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!items.length ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No subscriptions for this filter.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </SaasPageChrome>
  );
}
