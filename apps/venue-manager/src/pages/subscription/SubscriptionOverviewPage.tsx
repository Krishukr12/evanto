import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@venue-manager/ui';
import { SubscriptionPageChrome } from '@/components/subscription-page-chrome';
import {
  fetchOwnerSaasOrganization,
  fetchOwnerSaasSubscription,
  fetchOwnerSaasUsage,
  formatDate,
  formatInr,
  subscriptionStatusMessage,
} from '@/lib/saas';

export function SubscriptionOverviewPage() {
  const [org, setOrg] = useState<Record<string, unknown> | null>(null);
  const [sub, setSub] = useState<Record<string, unknown> | null>(null);
  const [usage, setUsage] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [organization, subscription, usageSummary] = await Promise.all([
        fetchOwnerSaasOrganization(),
        fetchOwnerSaasSubscription(),
        fetchOwnerSaasUsage(),
      ]);
      setOrg(organization);
      setSub(subscription);
      setUsage(usageSummary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load subscription');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const planVersion = sub?.planVersion as Record<string, unknown> | undefined;
  const plan = planVersion?.plan as Record<string, unknown> | undefined;
  const status = sub ? String(sub.status) : null;
  const banner = subscriptionStatusMessage(status);
  const usageItems = (usage?.items as Array<Record<string, unknown>>) || [];
  const nearLimit = usageItems
    .filter((i) => i.type === 'LIMIT' && !i.unlimited && i.limit != null && i.used != null)
    .filter((i) => {
      const used = Number(i.used);
      const limit = Number(i.limit);
      return limit > 0 && used / limit >= 0.8;
    })
    .slice(0, 4);

  const toneClass =
    banner?.tone === 'danger'
      ? 'border-rose-200 bg-rose-50 text-rose-800'
      : banner?.tone === 'warn'
        ? 'border-amber-200 bg-amber-50 text-amber-900'
        : banner?.tone === 'info'
          ? 'border-sky-200 bg-sky-50 text-sky-900'
          : 'border-emerald-200 bg-emerald-50 text-emerald-900';

  return (
    <SubscriptionPageChrome
      title="Subscription"
      subtitle="Your Evanto plan, billing period, and upgrade options."
      onRefresh={() => void load()}
      activePath="/subscription"
      actions={
        <Link
          to="/subscription/plans"
          className="inline-flex h-10 items-center rounded-xl bg-[hsl(var(--ws-primary))] px-4 text-sm font-semibold text-white"
        >
          {sub ? 'Change plan' : 'Choose a plan'}
        </Link>
      }
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {loading && !org ? (
        <p className="ws-card px-6 py-12 text-center text-sm text-slate-500">Loading subscription…</p>
      ) : (
        <>
          {banner ? (
            <div className={`rounded-xl border px-4 py-3 text-sm ${toneClass}`}>
              <p className="font-semibold">{banner.title}</p>
              <p className="mt-0.5 opacity-90">{banner.body}</p>
              {!sub ? (
                <Link
                  to="/subscription/plans"
                  className="mt-2 inline-flex text-sm font-semibold underline underline-offset-2"
                >
                  Choose a plan →
                </Link>
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-3">
            <section className="ws-card space-y-3 p-5 lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                    Current plan
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-slate-900">
                    {String(plan?.name || usage?.planCode || 'No plan')}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {plan?.code ? String(plan.code) : '—'}
                    {planVersion?.version != null ? ` · v${String(planVersion.version)}` : ''}
                  </p>
                </div>
                {status ? <StatusBadge status={status} /> : null}
              </div>

              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Billing interval</dt>
                  <dd className="text-sm font-medium text-slate-900">
                    {sub ? String(sub.billingInterval) : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Price</dt>
                  <dd className="text-sm font-medium text-slate-900">
                    {planVersion
                      ? `${formatInr(planVersion.priceMonthly as number)}/mo · ${formatInr(planVersion.priceYearly as number)}/yr`
                      : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Period</dt>
                  <dd className="text-sm font-medium text-slate-900">
                    {formatDate(sub?.currentPeriodStart as string)} –{' '}
                    {formatDate(sub?.currentPeriodEnd as string)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Trial ends</dt>
                  <dd className="text-sm font-medium text-slate-900">
                    {formatDate(sub?.trialEndsAt as string)}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                <Link
                  to="/subscription/plans"
                  className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700"
                >
                  Compare plans
                </Link>
                <Link
                  to="/subscription/usage"
                  className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700"
                >
                  View usage
                </Link>
                <Link
                  to="/subscription/invoices"
                  className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700"
                >
                  SaaS invoices
                </Link>
              </div>
            </section>

            <section className="ws-card space-y-3 p-5">
              <h2 className="text-sm font-semibold text-slate-900">Organization</h2>
              <p className="text-lg font-semibold text-slate-900">{String(org?.name || '—')}</p>
              <p className="font-mono text-xs text-slate-500">{String(org?.slug || '')}</p>
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Billing email</dt>
                  <dd>{String(org?.billingEmail || '—')}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Status</dt>
                  <dd>
                    {org?.status ? <StatusBadge status={String(org.status)} /> : '—'}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {nearLimit.length ? (
            <section className="ws-card p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Approaching limits</h2>
                <Link to="/subscription/usage" className="text-xs font-medium text-emerald-700">
                  All usage
                </Link>
              </div>
              <ul className="mt-3 space-y-2">
                {nearLimit.map((item) => (
                  <li
                    key={String(item.featureKey)}
                    className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-slate-900">{String(item.featureName)}</span>
                    <span className="tabular-nums text-slate-600">
                      {String(item.used)} / {String(item.limit)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </SubscriptionPageChrome>
  );
}
