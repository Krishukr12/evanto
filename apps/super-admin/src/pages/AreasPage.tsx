import { useEffect, useState, type FormEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  createAdminArea,
  fetchAdminAreas,
  fetchAdminCities,
  updateAdminArea,
} from '@/lib/admin';

export function AreasPage() {
  const { user, logout } = useAuth();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [cities, setCities] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [cityId, setCityId] = useState('');
  const [isPopular, setIsPopular] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [areas, cityRows] = await Promise.all([fetchAdminAreas(), fetchAdminCities()]);
      setItems(areas);
      setCities(cityRows);
      if (!cityId && cityRows[0]?.id) setCityId(String(cityRows[0].id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load areas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await createAdminArea({ name: name.trim(), cityId, isPopular });
      setName('');
      setIsPopular(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create area');
    } finally {
      setSaving(false);
    }
  };

  const togglePopular = async (area: Record<string, unknown>) => {
    const id = String(area.id ?? '');
    if (!id) return;
    setBusyId(id);
    try {
      await updateAdminArea(id, { isPopular: !Boolean(area.isPopular) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update area');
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
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Areas</h1>
            <p className="mt-1 text-sm text-slate-500">
              Neighborhoods under each marketplace city.
            </p>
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
            placeholder="Area name"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300"
          />
          <select
            required
            value={cityId}
            onChange={(e) => setCityId(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300"
          >
            <option value="">Select city</option>
            {cities.map((c) => (
              <option key={String(c.id)} value={String(c.id)}>
                {String(c.name)} ({String(c.state)})
              </option>
            ))}
          </select>
          <label className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={isPopular}
              onChange={(e) => setIsPopular(e.target.checked)}
              className="rounded border-slate-300"
            />
            Popular
          </label>
          <button
            type="submit"
            disabled={saving || !cityId}
            className="h-10 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Creating…' : 'Add area'}
          </button>
          {formError ? (
            <p className="text-sm text-red-600 sm:col-span-4">{formError}</p>
          ) : null}
        </form>

        <section className="sa-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading areas…</p>
          ) : error ? (
            <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">No areas yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Area</th>
                    <th className="px-5 py-3 font-semibold">City</th>
                    <th className="px-5 py-3 font-semibold">Slug</th>
                    <th className="px-5 py-3 font-semibold">Popular</th>
                    <th className="px-5 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((a) => {
                    const city = a.city as { name?: string; state?: string } | undefined;
                    return (
                      <tr key={String(a.id)} className="hover:bg-slate-50/80">
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {String(a.name ?? '—')}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {city?.name ? `${city.name}, ${city.state ?? ''}` : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{String(a.slug ?? '—')}</td>
                        <td className="px-5 py-3.5 text-slate-600">{a.isPopular ? 'Yes' : 'No'}</td>
                        <td className="px-5 py-3.5">
                          <button
                            type="button"
                            disabled={busyId === String(a.id)}
                            onClick={() => void togglePopular(a)}
                            className="text-xs font-semibold text-blue-600 hover:underline disabled:opacity-50"
                          >
                            Toggle popular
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
