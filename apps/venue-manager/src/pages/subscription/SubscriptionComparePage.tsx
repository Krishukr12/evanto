import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, Loader2, Minus, X } from 'lucide-react';
import { SubscriptionPageChrome } from '@/components/subscription-page-chrome';
import {
  fetchOwnerSaasPlans,
  fetchOwnerSaasSubscription,
  formatInr,
  subscribeOwnerSaasPlan,
  type OwnerSubscribeResult,
} from '@/lib/saas';
import { formatSaasApiError } from '@/lib/saas-errors';
import {
  buildCompareMatrix,
  categoryLabel,
  formatFeatureValue,
  normalizeCatalogPlans,
  type CatalogPlan,
} from '@/lib/plan-catalog';

type Interval = 'MONTHLY' | 'YEARLY';

export function SubscriptionComparePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [plans, setPlans] = useState<CatalogPlan[]>([]);
  const [currentCode, setCurrentCode] = useState<string | null>(null);
  const [hasSubscription, setHasSubscription] = useState(false);
  const [interval, setInterval] = useState<Interval>('MONTHLY');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [subscribingId, setSubscribingId] = useState<string | null>(null);
  const [result, setResult] = useState<OwnerSubscribeResult | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, sub] = await Promise.all([
        fetchOwnerSaasPlans(),
        fetchOwnerSaasSubscription(),
      ]);
      setPlans(normalizeCatalogPlans(list));
      setHasSubscription(Boolean(sub));
      const pv = sub?.planVersion as Record<string, unknown> | undefined;
      const plan = pv?.plan as Record<string, unknown> | undefined;
      setCurrentCode(plan?.code ? String(plan.code) : null);
      if (sub?.billingInterval === 'YEARLY' || sub?.billingInterval === 'MONTHLY') {
        setInterval(sub.billingInterval);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load plans');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const matrix = useMemo(() => buildCompareMatrix(plans), [plans]);
  const categories = useMemo(() => {
    const seen: string[] = [];
    for (const row of matrix) {
      if (!seen.includes(row.category)) seen.push(row.category);
    }
    return seen;
  }, [matrix]);

  const onSubscribe = async (planVersionId: string, startTrial: boolean) => {
    setSubscribingId(planVersionId);
    setError(null);
    setResult(null);
    try {
      const data = await subscribeOwnerSaasPlan({
        planVersionId,
        billingInterval: interval,
        startTrial,
      });
      setResult(data);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['owner-saas-entitlements'] }),
        queryClient.invalidateQueries({ queryKey: ['owner-saas-usage'] }),
        load(),
      ]);
    } catch (err) {
      setError(formatSaasApiError(err));
    } finally {
      setSubscribingId(null);
    }
  };

  return (
    <SubscriptionPageChrome
      title="Compare plans"
      subtitle="Side-by-side view of every feature and limit across public Evanto plans."
      onRefresh={() => void load()}
      activePath="/subscription/compare"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/subscription/plans"
            className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Card view
          </Link>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-sm">
            {(
              [
                ['MONTHLY', 'Monthly'],
                ['YEARLY', 'Yearly'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setInterval(value)}
                className={
                  interval === value
                    ? 'rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white'
                    : 'rounded-lg px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-50'
                }
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      }
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {result ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm text-emerald-900">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">
                {result.quote.planName} selected · {formatInr(result.quote.amount)}
                {result.quote.billingInterval === 'YEARLY' ? '/yr' : '/mo'}
              </p>
              <button
                type="button"
                onClick={() => navigate('/subscription')}
                className="mt-2 text-xs font-semibold underline"
              >
                View subscription
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {loading && !plans.length ? (
        <p className="ws-card px-6 py-12 text-center text-sm text-slate-500">Loading comparison…</p>
      ) : !plans.length ? (
        <p className="ws-card px-6 py-12 text-center text-sm text-slate-500">
          No public plans available.
        </p>
      ) : (
        <div className="ws-card overflow-x-auto">
          <table className="min-w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80">
                <th className="sticky left-0 z-10 min-w-[220px] bg-slate-50 px-4 py-4 text-left text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                  Feature
                </th>
                {plans.map((plan) => {
                  const price = interval === 'YEARLY' ? plan.priceYearly : plan.priceMonthly;
                  const isCurrent = currentCode === plan.code;
                  const canTrial = !hasSubscription && plan.trialDays > 0;
                  const busy = subscribingId === plan.planVersionId;
                  return (
                    <th
                      key={plan.id}
                      className="min-w-[180px] px-4 py-4 text-left align-bottom font-normal"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="text-base font-semibold text-slate-900">{plan.name}</p>
                          {isCurrent ? (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                              Current
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs leading-relaxed text-slate-500 line-clamp-3">
                          {plan.description}
                        </p>
                        <p className="pt-1 text-lg font-semibold text-slate-900">
                          {formatInr(price)}
                          <span className="text-xs font-normal text-slate-500">
                            {interval === 'YEARLY' ? '/yr' : '/mo'}
                          </span>
                        </p>
                        {plan.trialDays > 0 ? (
                          <p className="text-[11px] font-medium text-emerald-700">
                            {plan.trialDays}-day trial
                          </p>
                        ) : null}
                        {!isCurrent ? (
                          <div className="flex flex-col gap-1.5 pt-2">
                            {canTrial ? (
                              <button
                                type="button"
                                disabled={!!subscribingId}
                                onClick={() => void onSubscribe(plan.planVersionId, true)}
                                className="inline-flex h-8 items-center justify-center gap-1 rounded-lg bg-[hsl(var(--ws-primary))] px-2 text-xs font-semibold text-white disabled:opacity-60"
                              >
                                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                                Start trial
                              </button>
                            ) : null}
                            <button
                              type="button"
                              disabled={!!subscribingId}
                              onClick={() => void onSubscribe(plan.planVersionId, false)}
                              className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-800 disabled:opacity-60"
                            >
                              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                              {hasSubscription ? 'Switch' : 'Subscribe'}
                            </button>
                          </div>
                        ) : (
                          <p className="pt-2 text-xs font-medium text-emerald-700">Your plan</p>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => (
                <Fragment key={category}>
                  <tr className="border-y border-slate-200 bg-slate-50">
                    <td
                      colSpan={plans.length + 1}
                      className="px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500"
                    >
                      {categoryLabel(category)}
                    </td>
                  </tr>
                  {matrix
                    .filter((row) => row.category === category)
                    .map((row) => (
                      <tr key={row.key} className="border-b border-slate-100">
                        <td className="sticky left-0 z-10 bg-white px-4 py-3 align-top">
                          <p className="font-medium text-slate-900">{row.name}</p>
                          {row.description ? (
                            <p className="mt-0.5 text-xs text-slate-500">{row.description}</p>
                          ) : null}
                        </td>
                        {plans.map((plan) => {
                          const value = row.values[plan.code];
                          const included = Boolean(value?.enabled);
                          return (
                            <td key={plan.code} className="px-4 py-3 align-top">
                              {row.type === 'BOOLEAN' ? (
                                included ? (
                                  <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                                    <Check className="h-4 w-4" />
                                    Yes
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-slate-400">
                                    <X className="h-4 w-4" />
                                    No
                                  </span>
                                )
                              ) : included && value ? (
                                <span className="font-semibold tabular-nums text-slate-900">
                                  {formatFeatureValue(value)}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-slate-400">
                                  <Minus className="h-4 w-4" />
                                  —
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SubscriptionPageChrome>
  );
}
