import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { StatusBadge } from '@venue-manager/ui';
import { SaasPageChrome } from '@/components/saas-page-chrome';
import {
  assignSaasSubscription,
  fetchActivePlanVersions,
  fetchSaasOrganization,
  fetchSaasUsage,
} from '@/lib/saas';

export function SaasOrganizationDetailPage() {
  const { id = '' } = useParams();
  const [org, setOrg] = useState<Record<string, unknown> | null>(null);
  const [usage, setUsage] = useState<Record<string, unknown> | null>(null);
  const [planVersions, setPlanVersions] = useState<
    Array<{ id: string; label: string; planCode: string }>
  >([]);
  const [planVersionId, setPlanVersionId] = useState('');
  const [startTrial, setStartTrial] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      const [orgData, usageData, versions] = await Promise.all([
        fetchSaasOrganization(id),
        fetchSaasUsage(id),
        fetchActivePlanVersions(),
      ]);
      setOrg(orgData);
      setUsage(usageData);
      setPlanVersions(versions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load organization');
    }
  };

  useEffect(() => {
    if (id) void load();
  }, [id]);

  const assign = async () => {
    if (!planVersionId) return;
    setMessage(null);
    try {
      await assignSaasSubscription({
        organizationId: id,
        planVersionId,
        startTrial,
        billingInterval: 'MONTHLY',
        reason: 'Admin assign from org detail',
      });
      setMessage('Subscription assigned.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assign failed');
    }
  };

  const businesses = (org?.businesses as Array<Record<string, unknown>>) || [];
  const subscriptions = (org?.subscriptions as Array<Record<string, unknown>>) || [];
  const usageItems = (usage?.items as Array<Record<string, unknown>>) || [];

  return (
    <SaasPageChrome
      title={String(org?.name || 'Organization')}
      subtitle="Tenant detail, usage meters, and subscription assignment."
      onRefresh={() => void load()}
      activePath="/saas/organizations"
      actions={
        <Link
          to="/saas/organizations"
          className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm"
        >
          All customers
        </Link>
      }
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="sa-card p-5">
          <h2 className="text-sm font-semibold text-slate-900">Subscriptions</h2>
          <ul className="mt-3 space-y-2">
            {subscriptions.map((sub) => {
              const pv = sub.planVersion as Record<string, unknown> | undefined;
              const plan = pv?.plan as Record<string, unknown> | undefined;
              return (
                <li
                  key={String(sub.id)}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm"
                >
                  <span>
                    {String(plan?.name || 'Plan')} · {String(sub.billingInterval)}
                  </span>
                  <StatusBadge status={String(sub.status)} />
                </li>
              );
            })}
            {!subscriptions.length ? (
              <li className="text-sm text-slate-500">No subscriptions yet.</li>
            ) : null}
          </ul>

          <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold uppercase text-slate-500">Assign plan</p>
            <select
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
              value={planVersionId}
              onChange={(e) => setPlanVersionId(e.target.value)}
            >
              <option value="">Select active plan version…</option>
              {planVersions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={startTrial}
                onChange={(e) => setStartTrial(e.target.checked)}
              />
              Start trial (if plan has trial days)
            </label>
            <button
              type="button"
              onClick={() => void assign()}
              className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white"
            >
              Assign subscription
            </button>
            <p className="text-xs text-slate-500">
              Fails if a non-terminal subscription already exists — use Subscriptions → Change plan.
            </p>
          </div>
        </section>

        <section className="sa-card p-5">
          <h2 className="text-sm font-semibold text-slate-900">Businesses</h2>
          <ul className="mt-3 space-y-2">
            {businesses.map((b) => (
              <li key={String(b.id)} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
                <div className="font-medium text-slate-900">{String(b.businessName)}</div>
                <div className="text-xs text-slate-500">
                  {String(b.city)} · {String(b.status)}
                </div>
              </li>
            ))}
            {!businesses.length ? (
              <li className="text-sm text-slate-500">No linked businesses.</li>
            ) : null}
          </ul>
        </section>
      </div>

      <section className="sa-card overflow-hidden">
        <div className="border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Usage</h2>
          <p className="text-xs text-slate-500">
            Plan: {String(usage?.planCode || '—')} · live resource counts + period quotas
          </p>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Feature</th>
              <th className="px-4 py-3">Used</th>
              <th className="px-4 py-3">Limit</th>
              <th className="px-4 py-3">Remaining</th>
            </tr>
          </thead>
          <tbody>
            {usageItems.map((item) => (
              <tr key={String(item.featureKey)} className="border-t border-slate-100">
                <td className="px-4 py-2">
                  <div className="font-medium">{String(item.featureName)}</div>
                  <div className="font-mono text-xs text-slate-500">
                    {String(item.featureKey)}
                  </div>
                </td>
                <td className="px-4 py-2 tabular-nums">
                  {item.used == null ? '—' : String(item.used)}
                </td>
                <td className="px-4 py-2 tabular-nums">
                  {item.unlimited ? '∞' : item.limit == null ? '—' : String(item.limit)}
                </td>
                <td className="px-4 py-2 tabular-nums">
                  {item.remaining == null ? '—' : String(item.remaining)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </SaasPageChrome>
  );
}
