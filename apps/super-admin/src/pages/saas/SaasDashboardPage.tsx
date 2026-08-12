import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SaasPageChrome } from '@/components/saas-page-chrome';
import { fetchSaasOverview, formatInr, type SaasOverview } from '@/lib/saas';

export function SaasDashboardPage() {
  const [data, setData] = useState<SaasOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchSaasOverview());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load SaaS overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const cards = [
    { label: 'MRR', value: formatInr(data?.mrr), href: '/saas/revenue', hint: 'Paying subs only' },
    { label: 'ARR', value: formatInr(data?.arr), href: '/saas/revenue', hint: 'MRR × 12' },
    {
      label: 'Active subs',
      value: data ? String(data.activeSubscriptions) : '—',
      href: '/saas/subscriptions',
      hint: `${data?.payingSubscriptions ?? '—'} paying`,
    },
    {
      label: 'Trialing',
      value: data ? String(data.trialing) : '—',
      href: '/saas/subscriptions?status=TRIALING',
      hint: 'In trial window',
    },
    {
      label: 'Grace period',
      value: data ? String(data.grace) : '—',
      href: '/saas/subscriptions?status=GRACE_PERIOD',
      hint: 'Soft grace',
    },
    {
      label: 'Tenants',
      value: data ? String(data.organizations) : '—',
      href: '/saas/organizations',
      hint: 'Organizations',
    },
  ];

  return (
    <SaasPageChrome
      title="Subscription control"
      subtitle="Plans, entitlements, tenants, and recurring revenue at a glance."
      onRefresh={() => void load()}
      activePath="/saas"
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {loading && !data ? (
        <p className="text-sm text-slate-500">Loading SaaS metrics…</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => (
              <Link
                key={card.label}
                to={card.href}
                className="sa-card block p-5 transition hover:border-emerald-300"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {card.label}
                </p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">{card.value}</p>
                <p className="mt-1 text-xs text-slate-500">{card.hint}</p>
              </Link>
            ))}
          </div>

          <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 text-sm text-emerald-900">
            Need trends? Open{' '}
            <Link to="/saas/analytics" className="font-semibold underline underline-offset-2">
              Analytics
            </Link>{' '}
            for period revenue, lifecycle charts, and trial conversion.
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="sa-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Plan distribution</h2>
                <Link to="/saas/plans" className="text-xs font-medium text-emerald-700">
                  Manage plans
                </Link>
              </div>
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

            <section className="sa-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Attention</h2>
                <Link to="/saas/subscriptions" className="text-xs font-medium text-emerald-700">
                  View all
                </Link>
              </div>
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">Trials ending</p>
                  <ul className="mt-2 space-y-1.5">
                    {(data?.recentTrials || []).slice(0, 5).map((row) => {
                      const org = row.organization as { name?: string } | undefined;
                      return (
                        <li key={String(row.id)} className="text-sm text-slate-700">
                          {org?.name || 'Organization'} · ends{' '}
                          {row.trialEndsAt
                            ? new Date(String(row.trialEndsAt)).toLocaleDateString()
                            : '—'}
                        </li>
                      );
                    })}
                    {!data?.recentTrials?.length ? (
                      <li className="text-sm text-slate-500">No active trials.</li>
                    ) : null}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">Grace period</p>
                  <ul className="mt-2 space-y-1.5">
                    {(data?.recentGrace || []).slice(0, 5).map((row) => {
                      const org = row.organization as { name?: string } | undefined;
                      return (
                        <li key={String(row.id)} className="text-sm text-slate-700">
                          {org?.name || 'Organization'} · grace until{' '}
                          {row.graceEndsAt
                            ? new Date(String(row.graceEndsAt)).toLocaleDateString()
                            : '—'}
                        </li>
                      );
                    })}
                    {!data?.recentGrace?.length ? (
                      <li className="text-sm text-slate-500">No tenants in grace.</li>
                    ) : null}
                  </ul>
                </div>
              </div>
            </section>
          </div>
        </>
      )}
    </SaasPageChrome>
  );
}
