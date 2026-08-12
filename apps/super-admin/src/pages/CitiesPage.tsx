import { useEffect, useState, type FormEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { createAdminCity, fetchAdminCities } from '@/lib/admin';

export function CitiesPage() {
  const { user, logout } = useAuth();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [state, setState] = useState('');
  const [isPopular, setIsPopular] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchAdminCities());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load cities');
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
      await createAdminCity({
        name: name.trim(),
        state: state.trim(),
        isPopular,
      });
      setName('');
      setState('');
      setIsPopular(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create city');
    } finally {
      setSaving(false);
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
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Cities</h1>
            <p className="mt-1 text-sm text-slate-500">Manage marketplace city coverage.</p>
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

        <form onSubmit={(e) => void onCreate(e)} className="sa-card grid gap-3 p-5 sm:grid-cols-4">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="City name"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300"
          />
          <input
            required
            value={state}
            onChange={(e) => setState(e.target.value)}
            placeholder="State"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300"
          />
          <label className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={isPopular}
              onChange={(e) => setIsPopular(e.target.checked)}
              className="rounded border-slate-300"
            />
            Popular city
          </label>
          <button
            type="submit"
            disabled={saving}
            className="h-10 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Creating…' : 'Add city'}
          </button>
          {formError ? (
            <p className="text-sm text-red-600 sm:col-span-4">{formError}</p>
          ) : null}
        </form>

        <section className="sa-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading cities…</p>
          ) : error ? (
            <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">No cities yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">City</th>
                    <th className="px-5 py-3 font-semibold">State</th>
                    <th className="px-5 py-3 font-semibold">Slug</th>
                    <th className="px-5 py-3 font-semibold">Popular</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((c) => (
                    <tr key={String(c.id)} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {String(c.name ?? '—')}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{String(c.state ?? '—')}</td>
                      <td className="px-5 py-3.5 text-slate-600">{String(c.slug ?? '—')}</td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {c.isPopular ? 'Yes' : 'No'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppWorkspaceShell>
  );
}
