import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';

interface AuditRow {
  id: string;
  action: string;
  entity: string;
  entityId?: string | null;
  createdAt: string;
  ipAddress?: string | null;
  user?: {
    email: string;
    firstName: string;
    lastName: string;
    role: string;
  } | null;
}

export function AuditLogsPage() {
  const { user, logout } = useAuth();
  const [items, setItems] = useState<AuditRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<{
    redis: boolean;
    stats: { email?: { waiting: number; active: number; completed: number; failed: number } | null };
  } | null>(null);

  const load = async (p = page) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<AuditRow[]>('/admin/audit-logs', { page: p, limit: 25 });
      setItems(res.data || []);
      setTotal((res as { meta?: { total: number } }).meta?.total || 0);
      setPage(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  const loadJobs = async () => {
    try {
      const data = await api.requestData<{
        redis: boolean;
        stats: {
          email?: { waiting: number; active: number; completed: number; failed: number } | null;
        };
      }>('/admin/jobs');
      setJobs(data);
    } catch {
      setJobs(null);
    }
  };

  useEffect(() => {
    void load(1);
    void loadJobs();
  }, []);

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));
  const totalPages = Math.max(1, Math.ceil(total / 25));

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
              Platform
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Audit logs</h1>
            <p className="mt-1 text-sm text-slate-500">
              Security and ops trail for approvals, refunds, and account actions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void load(page);
              void loadJobs();
            }}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>

        {jobs ? (
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="sa-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                Redis
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {jobs.redis ? 'Connected' : 'Down'}
              </p>
            </div>
            <div className="sa-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                Email waiting
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {jobs.stats.email?.waiting ?? '—'}
              </p>
            </div>
            <div className="sa-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                Email completed
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {jobs.stats.email?.completed ?? '—'}
              </p>
            </div>
            <div className="sa-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                Email failed
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {jobs.stats.email?.failed ?? '—'}
              </p>
            </div>
          </div>
        ) : null}

        <section className="sa-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading audit trail…</p>
          ) : error ? (
            <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">No audit events yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">When</th>
                    <th className="px-5 py-3 font-semibold">Actor</th>
                    <th className="px-5 py-3 font-semibold">Action</th>
                    <th className="px-5 py-3 font-semibold">Entity</th>
                    <th className="px-5 py-3 font-semibold">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3.5 text-slate-600">
                        {new Date(row.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">
                          {row.user
                            ? `${row.user.firstName} ${row.user.lastName}`
                            : 'System'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {row.user?.email || '—'} · {row.user?.role || '—'}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 font-medium text-slate-900">{row.action}</td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {row.entity}
                        {row.entityId ? (
                          <span className="block text-[11px] text-slate-400">{row.entityId}</span>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5 text-slate-500">{row.ipAddress || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {totalPages > 1 ? (
          <div className="flex items-center justify-between gap-3 text-sm">
            <p className="text-slate-500">
              Page {page} of {totalPages} · {total} events
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => void load(page - 1)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => void load(page + 1)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </AppWorkspaceShell>
  );
}
