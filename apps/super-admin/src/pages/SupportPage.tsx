import { useEffect, useState, type FormEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  createAdminDispute,
  fetchAdminDisputes,
  updateAdminDispute,
} from '@/lib/admin';

const STATUSES = ['', 'OPEN', 'UNDER_REVIEW', 'RESOLVED', 'CLOSED'] as const;

export function SupportPage() {
  const { user, logout } = useAuth();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [resolutionDraft, setResolutionDraft] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminDisputes(statusFilter || undefined);
      setItems(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load disputes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await createAdminDispute({
        reason: reason.trim(),
        description: description.trim() || undefined,
      });
      setReason('');
      setDescription('');
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create dispute');
    } finally {
      setSaving(false);
    }
  };

  const resolve = async (id: string, status: 'RESOLVED' | 'CLOSED' | 'UNDER_REVIEW') => {
    setBusyId(id);
    try {
      await updateAdminDispute(id, {
        status,
        resolution: resolutionDraft[id]?.trim() || undefined,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update dispute');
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
              Operations
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Support</h1>
            <p className="mt-1 text-sm text-slate-500">Dispute inbox and resolution workflow.</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              {STATUSES.map((s) => (
                <option key={s || 'all'} value={s}>
                  {s || 'All statuses'}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void onCreate(e)} className="sa-card grid gap-3 p-5 sm:grid-cols-3">
          <input
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Dispute reason"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300 sm:col-span-2"
          />
          <button
            type="submit"
            disabled={saving}
            className="h-10 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Creating…' : 'Log dispute'}
          </button>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional details"
            rows={2}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300 sm:col-span-3"
          />
          {formError ? (
            <p className="text-sm text-red-600 sm:col-span-3">{formError}</p>
          ) : null}
        </form>

        <section className="sa-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading disputes…</p>
          ) : error ? (
            <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">No disputes found.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {items.map((d) => {
                const id = String(d.id);
                return (
                  <div key={id} className="space-y-3 px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-slate-900">{String(d.reason)}</p>
                        <p className="mt-1 text-sm text-slate-500">
                          {d.description ? String(d.description) : 'No description'}
                        </p>
                        <p className="mt-2 text-xs text-slate-400">
                          Booking: {d.bookingId ? String(d.bookingId) : '—'} · Raised{' '}
                          {d.createdAt
                            ? new Date(String(d.createdAt)).toLocaleString('en-IN')
                            : '—'}
                        </p>
                      </div>
                      <StatusBadge status={String(d.status || 'OPEN')} />
                    </div>
                    {d.status === 'OPEN' || d.status === 'UNDER_REVIEW' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={resolutionDraft[id] || ''}
                          onChange={(e) =>
                            setResolutionDraft((prev) => ({ ...prev, [id]: e.target.value }))
                          }
                          placeholder="Resolution notes"
                          className="h-9 min-w-[220px] flex-1 rounded-lg border border-slate-200 px-3 text-sm"
                        />
                        <button
                          type="button"
                          disabled={busyId === id}
                          onClick={() => void resolve(id, 'UNDER_REVIEW')}
                          className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          Review
                        </button>
                        <button
                          type="button"
                          disabled={busyId === id}
                          onClick={() => void resolve(id, 'RESOLVED')}
                          className="h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === id}
                          onClick={() => void resolve(id, 'CLOSED')}
                          className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          Close
                        </button>
                      </div>
                    ) : d.resolution ? (
                      <p className="text-sm text-slate-600">Resolution: {String(d.resolution)}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppWorkspaceShell>
  );
}
