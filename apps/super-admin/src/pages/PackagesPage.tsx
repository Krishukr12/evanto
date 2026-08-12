import { useEffect, useState, type FormEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  createAdminPackage,
  fetchAdminPackages,
  formatMoney,
  updateAdminPackage,
} from '@/lib/admin';

const PACKAGE_TYPES = ['VENUE', 'DECOR', 'CATERING', 'COMBO', 'ADDON'] as const;

export function PackagesPage() {
  const { user, logout } = useAuth();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [type, setType] = useState<(typeof PACKAGE_TYPES)[number]>('VENUE');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchAdminPackages());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load packages');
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
      await createAdminPackage({
        name: name.trim(),
        type,
        price: Number(price),
        description: description.trim() || undefined,
        isActive: true,
      });
      setName('');
      setPrice('');
      setDescription('');
      setType('VENUE');
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create package');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (pkg: Record<string, unknown>) => {
    const id = String(pkg.id ?? '');
    if (!id) return;
    setBusyId(id);
    try {
      await updateAdminPackage(id, { isActive: !Boolean(pkg.isActive) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update package');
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
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Packages</h1>
            <p className="mt-1 text-sm text-slate-500">Platform package catalog (legacy Package).</p>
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

        <form onSubmit={(e) => void onCreate(e)} className="sa-card grid gap-3 p-5 sm:grid-cols-5">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Package name"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300 sm:col-span-2"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as (typeof PACKAGE_TYPES)[number])}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300"
          >
            {PACKAGE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            required
            type="number"
            min="1"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Price (INR)"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300"
          />
          <button
            type="submit"
            disabled={saving}
            className="h-10 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Creating…' : 'Add package'}
          </button>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300 sm:col-span-5"
          />
          {formError ? (
            <p className="text-sm text-red-600 sm:col-span-5">{formError}</p>
          ) : null}
        </form>

        <section className="sa-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading packages…</p>
          ) : error ? (
            <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">No packages yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Name</th>
                    <th className="px-5 py-3 font-semibold">Type</th>
                    <th className="px-5 py-3 font-semibold">Price</th>
                    <th className="px-5 py-3 font-semibold">Venue</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((p) => {
                    const venue = p.venue as { name?: string } | undefined;
                    return (
                      <tr key={String(p.id)} className="hover:bg-slate-50/80">
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {String(p.name ?? '—')}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{String(p.type ?? '—')}</td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {formatMoney(p.price as string | number)}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{venue?.name || 'Platform'}</td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={p.isActive ? 'ACTIVE' : 'INACTIVE'} />
                        </td>
                        <td className="px-5 py-3.5">
                          <button
                            type="button"
                            disabled={busyId === String(p.id)}
                            onClick={() => void toggleActive(p)}
                            className="text-xs font-semibold text-blue-600 hover:underline disabled:opacity-50"
                          >
                            {p.isActive ? 'Deactivate' : 'Activate'}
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
