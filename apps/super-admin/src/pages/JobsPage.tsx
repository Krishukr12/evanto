import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { fetchAdminJobs, retryAdminEmailJob } from '@/lib/admin';

export function JobsPage() {
  const { user, logout } = useAuth();
  const [redis, setRedis] = useState(false);
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [failed, setFailed] = useState<
    Array<{
      id?: string;
      name?: string;
      failedReason?: string;
      attemptsMade?: number;
      timestamp?: number;
      data?: { to?: string; subject?: string };
    }>
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminJobs();
      setRedis(Boolean(data.redis));
      setStats(data.stats?.email ?? null);
      setFailed(Array.isArray(data.failed) ? data.failed : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load jobs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const retry = async (id: string) => {
    setBusyId(id);
    try {
      await retryAdminEmailJob(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setBusyId(null);
    }
  };

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));

  const cards = [
    { label: 'Redis', value: redis ? 'Connected' : 'Down' },
    { label: 'Waiting', value: stats?.waiting ?? '—' },
    { label: 'Active', value: stats?.active ?? '—' },
    { label: 'Completed', value: stats?.completed ?? '—' },
    { label: 'Failed', value: stats?.failed ?? '—' },
    { label: 'Delayed', value: stats?.delayed ?? '—' },
  ];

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
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Jobs</h1>
            <p className="mt-1 text-sm text-slate-500">
              BullMQ email queue depth and failed-job retry.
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

        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {cards.map((c) => (
            <div key={c.label} className="sa-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                {c.label}
              </p>
              <p className="mt-2 text-xl font-semibold text-slate-900">{String(c.value)}</p>
            </div>
          ))}
        </div>

        <section className="sa-card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Failed email jobs</h2>
          </div>
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading…</p>
          ) : failed.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">No failed jobs.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {failed.map((job) => (
                <div
                  key={String(job.id)}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {job.data?.subject || job.name || 'Email job'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      To: {job.data?.to || '—'} · Attempts: {job.attemptsMade ?? 0}
                      {job.failedReason ? ` · ${job.failedReason}` : ''}
                    </p>
                  </div>
                  {job.id ? (
                    <button
                      type="button"
                      disabled={busyId === job.id}
                      onClick={() => void retry(job.id!)}
                      className="h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {busyId === job.id ? 'Retrying…' : 'Retry'}
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppWorkspaceShell>
  );
}
