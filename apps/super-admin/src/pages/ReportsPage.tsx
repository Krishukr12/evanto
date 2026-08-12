import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { cn } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { fetchAdminReports, formatMoney } from '@/lib/admin';

type ReportsData = Awaited<ReturnType<typeof fetchAdminReports>>;

export function ReportsPage() {
  const { user, logout } = useAuth();
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchAdminReports(30));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));
  const series = (data?.series || []).slice(-14);
  const maxRevenue = Math.max(1, ...series.map((p) => p.revenue));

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
              Finance
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Reports</h1>
            <p className="mt-1 text-sm text-slate-500">
              Platform performance over the last {data?.rangeDays ?? 30} days.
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

        {loading ? (
          <div className="sa-card px-6 py-12 text-center text-sm text-slate-500">
            Loading reports…
          </div>
        ) : error ? (
          <div className="sa-card px-6 py-12 text-center text-sm text-red-600">{error}</div>
        ) : data ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: 'GMV', value: formatMoney(data.summary.gmv) },
                { label: 'Commission', value: formatMoney(data.summary.commission) },
                { label: 'Refunds', value: formatMoney(data.summary.refunds) },
                { label: 'Bookings', value: String(data.summary.bookings) },
              ].map((card) => (
                <div key={card.label} className="sa-card p-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                    {card.label}
                  </p>
                  <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">
                    {card.value}
                  </p>
                </div>
              ))}
            </div>

            <section className="sa-card p-5">
              <div className="mb-5">
                <h2 className="text-base font-semibold text-slate-900">Revenue (last 14 days)</h2>
                <p className="text-sm text-slate-500">Daily GMV from platform analytics</p>
              </div>
              {series.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">No series data yet.</p>
              ) : (
                <>
                  <div className="flex h-52 items-end gap-2 rounded-xl bg-slate-50/80 px-3 pb-4 pt-8 sm:gap-3 sm:px-4">
                    {series.map((point, i) => {
                      const height = Math.max(6, (point.revenue / maxRevenue) * 100);
                      const label = new Date(point.date).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      });
                      return (
                        <div
                          key={`${point.date}-${i}`}
                          className="flex flex-1 flex-col items-center gap-2"
                        >
                          <div
                            className={cn(
                              'w-full rounded-full',
                              i === series.length - 1 ? 'bg-blue-600' : 'bg-slate-200',
                            )}
                            style={{ height: `${height}%` }}
                            title={`${label}: ${formatMoney(point.revenue)}`}
                          />
                          <span className="hidden text-[10px] font-medium text-slate-400 sm:block">
                            {label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100">
                    {series.map((point) => (
                      <li
                        key={String(point.date)}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                      >
                        <span className="text-slate-600">
                          {new Date(point.date).toLocaleDateString('en-IN', {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                          })}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {formatMoney(point.revenue)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </>
        ) : null}
      </div>
    </AppWorkspaceShell>
  );
}
