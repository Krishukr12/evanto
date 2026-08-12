import { useEffect, useState, type FormEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  createAdminCoupon,
  fetchAdminCoupons,
  formatMoney,
  updateAdminCoupon,
} from '@/lib/admin';

export function CouponsPage() {
  const { user, logout } = useAuth();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState('');
  const [validFrom, setValidFrom] = useState('');
  const [validUntil, setValidUntil] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchAdminCoupons());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load coupons');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await createAdminCoupon({
        code: code.trim(),
        discountType,
        discountValue: Number(discountValue),
        validFrom,
        validUntil,
        isActive: true,
      });
      setCode('');
      setDiscountValue('');
      setValidFrom('');
      setValidUntil('');
      setDiscountType('percentage');
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create coupon');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (coupon: Record<string, unknown>) => {
    const id = String(coupon.id ?? '');
    if (!id) return;
    setBusyId(id);
    try {
      await updateAdminCoupon(id, { isActive: !Boolean(coupon.isActive) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update coupon');
    } finally {
      setBusyId(null);
    }
  };

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));

  return (
    <AppWorkspaceShell
      title={chrome.title}
      tagline={chrome.tagline}
      navGroups={navForRole(String(user.role))}
      userName={`${user.firstName} ${user.lastName}`}
      userEmail={user.email}
      userInitials={`${user.firstName[0]}${user.lastName[0]}`}
      onLogout={logout}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">
              Catalog
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Coupons</h1>
            <p className="mt-1 text-sm text-slate-500">Create and activate marketplace discounts.</p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>

        <form
          onSubmit={(e) => void onCreate(e)}
          className="sa-card grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Code"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300"
          />
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300"
          >
            <option value="percentage">Percentage</option>
            <option value="fixed">Fixed</option>
          </select>
          <input
            required
            type="number"
            min={0}
            step="0.01"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            placeholder="Discount value"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300"
          />
          <input
            required
            type="datetime-local"
            value={validFrom}
            onChange={(e) => setValidFrom(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300"
          />
          <input
            required
            type="datetime-local"
            value={validUntil}
            onChange={(e) => setValidUntil(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300"
          />
          <button
            type="submit"
            disabled={saving}
            className="h-10 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Creating…' : 'Create coupon'}
          </button>
          {formError ? (
            <p className="text-sm text-red-600 sm:col-span-2 lg:col-span-3">{formError}</p>
          ) : null}
        </form>

        <section className="sa-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading coupons…</p>
          ) : error ? (
            <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">No coupons yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Code</th>
                    <th className="px-5 py-3 font-semibold">Discount</th>
                    <th className="px-5 py-3 font-semibold">Validity</th>
                    <th className="px-5 py-3 font-semibold">Usage</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((c) => {
                    const id = String(c.id ?? '');
                    const type = String(c.discountType ?? 'percentage');
                    const value = Number(c.discountValue ?? 0);
                    return (
                      <tr key={id} className="hover:bg-slate-50/80">
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {String(c.code ?? '—')}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {type === 'fixed' ? formatMoney(value) : `${value}%`}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {c.validFrom
                            ? new Date(String(c.validFrom)).toLocaleDateString('en-IN')
                            : '—'}
                          {' → '}
                          {c.validUntil
                            ? new Date(String(c.validUntil)).toLocaleDateString('en-IN')
                            : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {Number(c.usedCount ?? 0)}
                          {c.usageLimit != null ? ` / ${Number(c.usageLimit)}` : ''}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={c.isActive ? 'ACTIVE' : 'INACTIVE'} />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            disabled={busyId === id}
                            onClick={() => void toggleActive(c)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            {busyId === id
                              ? 'Updating…'
                              : c.isActive
                                ? 'Deactivate'
                                : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppWorkspaceShell>
  );
}
