import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, Loader2, Minus, Table2 } from 'lucide-react';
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
  formatFeatureValue,
  highlightFeatures,
  normalizeCatalogPlans,
  type CatalogPlan,
} from '@/lib/plan-catalog';

type Interval = 'MONTHLY' | 'YEARLY';

export function SubscriptionPlansPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [plans, setPlans] = useState<CatalogPlan[]>([]);
  const [currentCode, setCurrentCode] = useState<string | null>(null);
  const [currentInterval, setCurrentInterval] = useState<string | null>(null);
  const [hasSubscription, setHasSubscription] = useState(false);
  const [interval, setInterval] = useState<Interval>('MONTHLY');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [subscribingId, setSubscribingId] = useState<string | null>(null);
  const [result, setResult] = useState<OwnerSubscribeResult | null>(null);
  const [expandedCode, setExpandedCode] = useState<string | null>(null);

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
      setCurrentInterval(sub?.billingInterval ? String(sub.billingInterval) : null);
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

  const recommendedCode = useMemo(() => {
    if (!plans.length) return null;
    if (plans.some((p) => p.code === 'professional')) return 'professional';
    return plans[Math.min(1, plans.length - 1)]?.code ?? null;
  }, [plans]);

  return (
    <SubscriptionPageChrome
      title="Plans"
      subtitle="See exactly what each plan includes, then start a trial or subscribe. Payment checkout comes later."
      onRefresh={() => void load()}
      activePath="/subscription/plans"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/subscription/compare"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Table2 className="h-4 w-4" />
            Compare plans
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
            <div className="space-y-1">
              <p className="font-semibold">
                {result.action === 'ASSIGNED'
                  ? result.quote.trialDays > 0
                    ? `${result.quote.planName} trial started`
                    : `Subscribed to ${result.quote.planName}`
                  : result.action === 'CHANGED'
                    ? `Switched to ${result.quote.planName}`
                    : `Already on ${result.quote.planName}`}
              </p>
              <p>
                Selected amount:{' '}
                <strong>
                  {formatInr(result.quote.amount)}
                  {result.quote.billingInterval === 'YEARLY' ? '/yr' : '/mo'}
                </strong>
                {result.quote.amountDueNow === 0 && result.quote.trialDays > 0
                  ? ` · due after ${result.quote.trialDays}-day trial`
                  : null}
              </p>
              {result.invoice ? (
                <p>
                  Invoice {String(result.invoice.invoiceNumber)} is open for{' '}
                  {formatInr(result.invoice.totalAmount as number)}. View it under{' '}
                  <Link to="/subscription/invoices" className="font-semibold underline">
                    SaaS invoices
                  </Link>
                  .
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/subscription')}
                  className="inline-flex h-9 items-center rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white"
                >
                  View subscription
                </button>
                <Link
                  to="/"
                  className="inline-flex h-9 items-center rounded-lg border border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-900"
                >
                  Go to dashboard
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {!hasSubscription && !result ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          You don’t have a plan yet. Review features below, then start a trial or subscribe.
        </div>
      ) : null}

      {loading && !plans.length ? (
        <p className="ws-card px-6 py-12 text-center text-sm text-slate-500">Loading plans…</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent =
              currentCode === plan.code &&
              (currentInterval == null ||
                currentInterval === 'LIFETIME' ||
                currentInterval === interval);
            const price = interval === 'YEARLY' ? plan.priceYearly : plan.priceMonthly;
            const canTrial = !hasSubscription && plan.trialDays > 0;
            const busy = subscribingId === plan.planVersionId;
            const isRecommended = plan.code === recommendedCode && !isCurrent;
            const shown = highlightFeatures(plan, 8);
            const allFeatures = plan.features;
            const isExpanded = expandedCode === plan.code;

            return (
              <article
                key={plan.id}
                className={
                  isCurrent
                    ? 'ws-card flex flex-col border-emerald-300 p-5 ring-1 ring-emerald-200'
                    : isRecommended
                      ? 'ws-card flex flex-col border-slate-900/10 p-5 ring-1 ring-slate-900/10'
                      : 'ws-card flex flex-col p-5'
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{plan.name}</h2>
                    <p className="font-mono text-xs text-slate-500">{plan.code}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {isCurrent ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                        Current
                      </span>
                    ) : null}
                    {isRecommended ? (
                      <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white">
                        Popular
                      </span>
                    ) : null}
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-slate-600">{plan.description}</p>

                <p className="mt-4 text-2xl font-semibold text-slate-900">
                  {formatInr(price)}
                  <span className="text-sm font-normal text-slate-500">
                    {interval === 'YEARLY' ? '/yr' : '/mo'}
                  </span>
                </p>
                {plan.trialDays > 0 ? (
                  <p className="mt-1 text-xs font-medium text-emerald-700">
                    {plan.trialDays}-day free trial
                    {!hasSubscription ? ' available' : ''}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">No trial on this plan</p>
                )}

                <div className="mt-4 border-t border-slate-100 pt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                    What you get
                  </p>
                  <ul className="mt-2 space-y-2">
                    {(isExpanded ? allFeatures : shown).map((feature) => {
                      const included = feature.enabled;
                      return (
                        <li key={feature.key} className="flex items-start gap-2 text-sm">
                          {included ? (
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          ) : (
                            <Minus className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          <span className={included ? 'text-slate-800' : 'text-slate-400'}>
                            <span className="font-medium">{feature.name}</span>
                            {feature.type !== 'BOOLEAN' && included ? (
                              <span className="text-slate-500">
                                {' '}
                                · {formatFeatureValue(feature)}
                              </span>
                            ) : null}
                            {!included ? (
                              <span className="text-slate-400"> · not included</span>
                            ) : null}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  {allFeatures.length > shown.length ? (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCode(isExpanded ? null : plan.code)
                      }
                      className="mt-3 text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      {isExpanded
                        ? 'Show less'
                        : `Show all ${allFeatures.length} features`}
                    </button>
                  ) : null}
                </div>

                <div className="mt-auto space-y-2 pt-5">
                  {isCurrent ? (
                    <p className="text-sm font-medium text-emerald-800">This is your current plan.</p>
                  ) : (
                    <>
                      {canTrial ? (
                        <button
                          type="button"
                          disabled={!!subscribingId}
                          onClick={() => void onSubscribe(plan.planVersionId, true)}
                          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[hsl(var(--ws-primary))] text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                        >
                          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                          Start {plan.trialDays}-day trial
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={!!subscribingId}
                        onClick={() => void onSubscribe(plan.planVersionId, false)}
                        className={
                          canTrial
                            ? 'inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60'
                            : 'inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[hsl(var(--ws-primary))] text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60'
                        }
                      >
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                        {hasSubscription
                          ? `Switch · ${formatInr(price)}${interval === 'YEARLY' ? '/yr' : '/mo'}`
                          : `Subscribe · ${formatInr(price)}${interval === 'YEARLY' ? '/yr' : '/mo'}`}
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </SubscriptionPageChrome>
  );
}
