import { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { fetchAdminSettings, updateAdminSetting } from '@/lib/admin';

type SettingRow = { id: string; key: string; value: string; type: string };

const TAX_KEYS = ['gst_percent', 'platform_commission', 'advance_payment_percent'] as const;

const LABELS: Record<(typeof TAX_KEYS)[number], string> = {
  gst_percent: 'GST percent',
  platform_commission: 'Platform commission %',
  advance_payment_percent: 'Advance payment %',
};

export function TaxesPage() {
  const { user, logout } = useAuth();
  const [items, setItems] = useState<SettingRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchAdminSettings();
      setItems(rows);
      setDrafts(Object.fromEntries(rows.map((r) => [r.key, r.value])));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tax settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const highlighted = useMemo(() => {
    return TAX_KEYS.map((key) => {
      const existing = items.find((r) => r.key === key);
      return (
        existing || {
          id: key,
          key,
          value: drafts[key] ?? '',
          type: 'number',
        }
      );
    });
  }, [items, drafts]);

  const save = async (row: SettingRow) => {
    setBusyKey(row.key);
    setError(null);
    try {
      await updateAdminSetting(row.key, drafts[row.key] ?? row.value, row.type || 'number');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save setting');
    } finally {
      setBusyKey(null);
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
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Taxes</h1>
            <p className="mt-1 text-sm text-slate-500">
              GST, platform commission, and advance payment percentages.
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

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <section className="sa-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading tax settings…</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {highlighted.map((row) => (
                <div
                  key={row.key}
                  className="flex flex-col gap-3 bg-amber-50/40 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-[220px] flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {LABELS[row.key as (typeof TAX_KEYS)[number]] || row.key}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">{row.key}</p>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    value={drafts[row.key] ?? ''}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [row.key]: e.target.value }))
                    }
                    className="h-10 w-full max-w-xs rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-300"
                  />
                  <button
                    type="button"
                    disabled={busyKey === row.key}
                    onClick={() => void save(row)}
                    className="h-10 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {busyKey === row.key ? 'Saving…' : 'Save'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppWorkspaceShell>
  );
}
