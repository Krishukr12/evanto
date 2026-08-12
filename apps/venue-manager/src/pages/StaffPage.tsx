import { useEffect, useState, type FormEvent } from 'react';
import { StatusBadge, TableFrame, TablePagination, useClientPagination } from '@venue-manager/ui';
import { CrmPageFrame } from '@/components/crm-page-frame';
import { useEntitlements } from '@/lib/entitlement-context';
import { formatSaasApiError } from '@/lib/saas-errors';
import { useVenue } from '@/lib/venue-context';
import { createOwnerStaff, fetchOwnerStaff, updateOwnerStaff } from '@/lib/owner';

export function StaffPage() {
  const { venues, businessIdParam, selectedId, isAllVenues } = useVenue();
  const { canConsume, getUsage, refresh } = useEntitlements();
  const quotaOk = canConsume('staff.max');
  const quota = getUsage('staff.max');
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ businessId: '', name: '', phone: '', role: 'MANAGER' });
  const { page, pageSize, total, pageItems, setPage } = useClientPagination(items, 10);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchOwnerStaff(businessIdParam));
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to load staff'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessIdParam]);

  useEffect(() => {
    const preferred =
      (!isAllVenues && venues.find((b) => b.id === selectedId)?.id) || venues[0]?.id || '';
    if (preferred) setForm((f) => ({ ...f, businessId: preferred }));
  }, [selectedId, isAllVenues, venues]);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createOwnerStaff({
        businessId: form.businessId,
        name: form.name.trim(),
        phone: form.phone.trim() || undefined,
        role: form.role,
      });
      setForm((f) => ({ ...f, name: '', phone: '' }));
      await load();
      await refresh();
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to add staff'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <CrmPageFrame
      eyebrow="Operations"
      title="Staff"
      featureKey="module.staff"
      subtitle="People working at your venues."
      onRefresh={() => void load()}
    >
      {!quotaOk ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Staff limit reached
          {quota && !quota.unlimited
            ? ` (${quota.used ?? '—'} of ${quota.limit ?? '—'})`
            : ''}
          . Upgrade to add more staff.
        </div>
      ) : null}
      <form onSubmit={(e) => void onCreate(e)} className="ws-card grid gap-3 p-5 sm:grid-cols-5">
        <select
          required
          value={form.businessId}
          onChange={(e) => setForm({ ...form, businessId: e.target.value })}
          className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
        >
          <option value="">Business</option>
          {venues.map((b) => (
            <option key={b.id} value={b.id}>
              {b.businessName}
            </option>
          ))}
        </select>
        <input
          required
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Full name"
          className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
        />
        <input
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          placeholder="Phone"
          className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
        />
        <select
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value })}
          className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
        >
          {['MANAGER', 'FRONT_DESK', 'CHEF', 'DECOR', 'STAFF'].map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={saving || !form.businessId || !quotaOk}
          className="ws-btn-primary disabled:opacity-50"
        >
          {saving ? 'Adding…' : 'Add staff'}
        </button>
      </form>

      <section className="ws-card overflow-hidden">
        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">Loading staff…</p>
        ) : error ? (
          <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
        ) : items.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">No staff yet.</p>
        ) : (
          <TableFrame
              footer={
                <TablePagination
                  page={page}
                  pageSize={pageSize}
                  total={total}
                  onPageChange={setPage}
                />
              }
            >
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Name</th>
                    <th className="px-5 py-3 font-semibold">Role</th>
                    <th className="px-5 py-3 font-semibold">Business</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageItems.map((s) => {
                    const biz = s.business as { businessName?: string } | undefined;
                    return (
                      <tr key={String(s.id)} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-5 py-3.5 font-semibold">
                          {String(s.name)}
                          {s.phone ? (
                            <span className="block text-xs text-slate-500">{String(s.phone)}</span>
                          ) : null}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{String(s.role)}</td>
                        <td className="px-5 py-3.5 text-slate-600">{biz?.businessName || '—'}</td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={String(s.status)} />
                        </td>
                        <td className="px-5 py-3.5">
                          <button
                            type="button"
                            className="text-xs font-semibold text-[hsl(var(--ws-primary))] hover:underline"
                            onClick={() =>
                              void updateOwnerStaff(String(s.id), {
                                status: s.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
                              }).then(load)
                            }
                          >
                            {s.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
          </TableFrame>
        )}
      </section>
    </CrmPageFrame>
  );
}
