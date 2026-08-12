import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@venue-manager/ui';
import { SaasPageChrome } from '@/components/saas-page-chrome';
import { createSaasPlan, fetchSaasPlans, formatInr } from '@/lib/saas';

export function SaasPlansPage() {
  const [plans, setPlans] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setError(null);
    try {
      setPlans(await fetchSaasPlans(true));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load plans');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const plan = await createSaasPlan({
        code: code.trim(),
        name: name.trim(),
        isPublic: true,
        isActive: true,
        trialDaysDefault: 14,
        graceDaysDefault: 7,
      });
      setCode('');
      setName('');
      await load();
      if (plan?.id) window.location.href = `/saas/plans/${plan.id}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SaasPageChrome
      title="Plans"
      subtitle="Commercial products. Edit entitlements via Plan Builder — never hardcode limits in the app."
      onRefresh={() => void load()}
      activePath="/saas/plans"
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <form onSubmit={(e) => void onCreate(e)} className="sa-card flex flex-wrap gap-3 p-5">
        <input
          className="h-10 min-w-[140px] flex-1 rounded-lg border border-slate-200 px-3 text-sm"
          placeholder="code (snake_case)"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          required
        />
        <input
          className="h-10 min-w-[160px] flex-1 rounded-lg border border-slate-200 px-3 text-sm"
          placeholder="Plan name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <button
          type="submit"
          disabled={saving}
          className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white"
        >
          {saving ? 'Creating…' : 'Create plan'}
        </button>
      </form>

      <div className="grid gap-3 md:grid-cols-2">
        {plans.map((plan) => {
          const versions = (plan.versions as Array<Record<string, unknown>>) || [];
          const active = versions.find((v) => v.status === 'ACTIVE') || versions[0];
          return (
            <Link
              key={String(plan.id)}
              to={`/saas/plans/${plan.id}`}
              className="sa-card block p-5 transition hover:border-emerald-300"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-mono text-slate-500">{String(plan.code)}</p>
                  <h2 className="mt-1 text-lg font-semibold text-slate-900">{String(plan.name)}</h2>
                </div>
                <div className="flex flex-wrap gap-1">
                  {plan.isLegacy ? <StatusBadge status="LEGACY" /> : null}
                  <StatusBadge status={plan.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  {plan.isPublic ? <StatusBadge status="PUBLIC" /> : <StatusBadge status="PRIVATE" />}
                </div>
              </div>
              <p className="mt-3 text-sm text-slate-600 line-clamp-2">
                {String(plan.description || 'No description')}
              </p>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-slate-500">
                  {active
                    ? `${formatInr(active.priceMonthly as number)}/mo · v${active.version}`
                    : 'No versions'}
                </span>
                <span className="font-medium text-emerald-700">Open builder →</span>
              </div>
            </Link>
          );
        })}
      </div>
    </SaasPageChrome>
  );
}
