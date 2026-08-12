import { useEffect, useState, type FormEvent } from 'react';
import { StatusBadge } from '@venue-manager/ui';
import { SaasPageChrome } from '@/components/saas-page-chrome';
import {
  allocateEnquiry,
  assignEnquiry,
  createAllocationEnquiry,
  fetchAllocationEnquiries,
  fetchAllocationRule,
  updateAllocationRule,
} from '@/lib/saas';

export function SaasLeadAllocationPage() {
  const [tab, setTab] = useState<'queue' | 'rules'>('queue');
  const [enquiries, setEnquiries] = useState<Array<Record<string, unknown>>>([]);
  const [rule, setRule] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [assignBusinessId, setAssignBusinessId] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    firstName: '',
    phone: '',
    city: '',
    budget: '',
    guestCount: '',
    email: '',
  });

  const [ruleForm, setRuleForm] = useState({
    strategies: 'CITY,BUDGET_BAND,PLAN_PRIORITY,ROUND_ROBIN',
    budgetTolerancePercent: '25',
    excludeLegacyUnlimited: true,
    requireCrmModule: true,
    requireLeadQuota: true,
    planPriorityJson: '{\n  "enterprise": 100,\n  "professional": 80,\n  "starter": 50,\n  "legacy_unlimited": 10\n}',
  });

  const load = async () => {
    setError(null);
    try {
      const [enq, r] = await Promise.all([
        fetchAllocationEnquiries({ status: statusFilter || undefined }),
        fetchAllocationRule(),
      ]);
      setEnquiries(enq.data);
      setRule(r);
      const strategies = Array.isArray(r.strategies) ? (r.strategies as string[]).join(',') : '';
      setRuleForm({
        strategies: strategies || 'CITY,BUDGET_BAND,PLAN_PRIORITY,ROUND_ROBIN',
        budgetTolerancePercent: String(r.budgetTolerancePercent ?? 25),
        excludeLegacyUnlimited: Boolean(r.excludeLegacyUnlimited),
        requireCrmModule: Boolean(r.requireCrmModule),
        requireLeadQuota: Boolean(r.requireLeadQuota),
        planPriorityJson: JSON.stringify(r.planPriority || {}, null, 2),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load allocation');
    }
  };

  useEffect(() => {
    void load();
  }, [statusFilter]);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    try {
      await createAllocationEnquiry({
        firstName: form.firstName.trim(),
        phone: form.phone.trim(),
        city: form.city.trim(),
        email: form.email.trim() || undefined,
        budget: form.budget ? Number(form.budget) : undefined,
        guestCount: form.guestCount ? Number(form.guestCount) : undefined,
        autoAllocate: true,
      });
      setForm({ firstName: '', phone: '', city: '', budget: '', guestCount: '', email: '' });
      setMessage('Enquiry created and allocation attempted.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    }
  };

  const onSaveRule = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    try {
      const planPriority = JSON.parse(ruleForm.planPriorityJson) as Record<string, number>;
      await updateAllocationRule(String(rule?.key || 'default'), {
        strategies: ruleForm.strategies
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        planPriority,
        budgetTolerancePercent: Number(ruleForm.budgetTolerancePercent),
        excludeLegacyUnlimited: ruleForm.excludeLegacyUnlimited,
        requireCrmModule: ruleForm.requireCrmModule,
        requireLeadQuota: ruleForm.requireLeadQuota,
      });
      setMessage('Allocation rule saved.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rule save failed');
    }
  };

  return (
    <SaasPageChrome
      title="Lead allocation"
      subtitle="Route platform enquiries to subscribed venues by city, plan priority, budget band, and round-robin."
      onRefresh={() => void load()}
      activePath="/saas/allocation"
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

      <div className="flex gap-2">
        {(['queue', 'rules'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={
              tab === t
                ? 'rounded-full bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white'
                : 'rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600'
            }
          >
            {t === 'queue' ? 'Enquiry queue' : 'Rules'}
          </button>
        ))}
      </div>

      {tab === 'queue' ? (
        <>
          <form onSubmit={(e) => void onCreate(e)} className="sa-card grid gap-3 p-5 md:grid-cols-3">
            <input
              className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
              placeholder="First name"
              required
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            />
            <input
              className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
              placeholder="Phone"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <input
              className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
              placeholder="City"
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
            <input
              className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
              placeholder="Email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <input
              className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
              placeholder="Budget (INR)"
              type="number"
              value={form.budget}
              onChange={(e) => setForm({ ...form, budget: e.target.value })}
            />
            <input
              className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
              placeholder="Guest count"
              type="number"
              value={form.guestCount}
              onChange={(e) => setForm({ ...form, guestCount: e.target.value })}
            />
            <button
              type="submit"
              className="h-10 rounded-lg bg-slate-900 text-sm font-medium text-white md:col-span-3 md:w-fit md:px-4"
            >
              Create & auto-allocate
            </button>
          </form>

          <div className="flex gap-2">
            <select
              className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              {['PENDING', 'ALLOCATED', 'UNALLOCATED', 'MANUALLY_ASSIGNED', 'CANCELLED'].map(
                (s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ),
              )}
            </select>
          </div>

          <div className="sa-card overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Enquiry</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">City</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {enquiries.map((row) => {
                  const lead = row.allocatedLead as Record<string, unknown> | null | undefined;
                  return (
                    <tr key={String(row.id)} className="border-t border-slate-100 align-top">
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs">{String(row.enquiryNumber)}</div>
                        {lead ? (
                          <div className="mt-1 text-xs text-emerald-700">
                            Lead {String(lead.leadNumber)}
                          </div>
                        ) : null}
                        {row.allocationReason ? (
                          <div className="mt-1 max-w-xs text-xs text-slate-500">
                            {String(row.allocationReason)}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        {String(row.firstName)} {String(row.lastName || '')}
                        <div className="text-xs text-slate-500">{String(row.phone)}</div>
                      </td>
                      <td className="px-4 py-3">{String(row.city)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={String(row.status)} />
                      </td>
                      <td className="px-4 py-3">
                        {(row.status === 'PENDING' || row.status === 'UNALLOCATED') && (
                          <div className="space-y-2">
                            <button
                              type="button"
                              className="text-xs font-medium text-emerald-700"
                              onClick={() =>
                                void allocateEnquiry(String(row.id))
                                  .then(() => load())
                                  .catch((err) =>
                                    setError(
                                      err instanceof Error ? err.message : 'Allocate failed',
                                    ),
                                  )
                              }
                            >
                              Retry allocate
                            </button>
                            <div className="flex gap-1">
                              <input
                                className="h-8 w-40 rounded border border-slate-200 px-2 text-xs"
                                placeholder="businessId"
                                value={assignBusinessId[String(row.id)] || ''}
                                onChange={(e) =>
                                  setAssignBusinessId((m) => ({
                                    ...m,
                                    [String(row.id)]: e.target.value,
                                  }))
                                }
                              />
                              <button
                                type="button"
                                className="h-8 rounded bg-slate-900 px-2 text-xs text-white"
                                onClick={() => {
                                  const businessId = assignBusinessId[String(row.id)];
                                  if (!businessId) return;
                                  void assignEnquiry(String(row.id), { businessId })
                                    .then(() => load())
                                    .catch((err) =>
                                      setError(
                                        err instanceof Error ? err.message : 'Assign failed',
                                      ),
                                    );
                                }}
                              >
                                Assign
                              </button>
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!enquiries.length ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No platform enquiries yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <form onSubmit={(e) => void onSaveRule(e)} className="sa-card space-y-4 p-5">
          <div>
            <label className="text-xs font-semibold uppercase text-slate-500">
              Strategies (ordered, comma-separated)
            </label>
            <input
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
              value={ruleForm.strategies}
              onChange={(e) => setRuleForm({ ...ruleForm, strategies: e.target.value })}
            />
            <p className="mt-1 text-xs text-slate-500">
              Supported: CITY, BUDGET_BAND, PLAN_PRIORITY, ROUND_ROBIN. Stubs for later:
              DISTANCE, AI_SCORE.
            </p>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-slate-500">
              Plan priority JSON
            </label>
            <textarea
              className="mt-1 min-h-[140px] w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
              value={ruleForm.planPriorityJson}
              onChange={(e) => setRuleForm({ ...ruleForm, planPriorityJson: e.target.value })}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-slate-700">
              Budget tolerance %
              <input
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm"
                type="number"
                min={0}
                max={100}
                value={ruleForm.budgetTolerancePercent}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, budgetTolerancePercent: e.target.value })
                }
              />
            </label>
            <div className="space-y-2 pt-5 text-sm text-slate-700">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={ruleForm.excludeLegacyUnlimited}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, excludeLegacyUnlimited: e.target.checked })
                  }
                />
                Exclude Legacy Unlimited
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={ruleForm.requireCrmModule}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, requireCrmModule: e.target.checked })
                  }
                />
                Require module.crm
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={ruleForm.requireLeadQuota}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, requireLeadQuota: e.target.checked })
                  }
                />
                Require leads.monthly headroom
              </label>
            </div>
          </div>
          <button type="submit" className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white">
            Save rule
          </button>
        </form>
      )}
    </SaasPageChrome>
  );
}
