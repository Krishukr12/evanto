import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ClipboardList,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import {
  SalesCityBarChart,
  SalesStatusDonutChart,
  SalesSubmissionsTrendChart,
  SalesTypeBreakdownList,
} from '@/components/sales-dashboard-charts';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  fetchSalesDashboard,
  formatBusinessType,
  type SalesDashboardData,
} from '@/lib/business';

function formatActivityAction(action: string) {
  return action.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatRelative(iso: string) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const diff = Date.now() - t;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d ago`;
  return new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function SalesDashboardPage() {
  const { user, logout } = useAuth();
  const [data, setData] = useState<SalesDashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchSalesDashboard());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));
  const firstName = user.firstName || 'there';

  const kpiCards = data
    ? [
        {
          label: 'Pending verification',
          value: data.attention.pendingVerifications,
          hint: 'Awaiting admin review',
          icon: BadgeCheck,
          href: '/sales/submitted',
        },
        {
          label: 'Onboarded this month',
          value: data.kpis.monthOnboarded,
          hint: `Target ${data.kpis.monthlyTarget}`,
          icon: Building2,
          href: '/sales/submitted',
        },
        {
          label: 'Follow-ups',
          value: data.attention.followUps,
          hint: 'Drafts & changes requested',
          icon: ClipboardList,
          href: '/sales/drafts',
        },
        {
          label: 'Approval rate',
          value: `${data.kpis.approvalRate}%`,
          hint: `${data.kpis.approved} approved · ${data.kpis.rejected} rejected`,
          icon: CheckCircle2,
          href: '/sales/submitted',
        },
      ]
    : [];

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
            <p className="ws-eyebrow">Sales Portal</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[hsl(var(--ws-ink))]">
              Welcome back, {firstName}
            </h1>
            <p className="mt-1 text-sm text-[hsl(var(--ws-ink-muted))]">
              Track onboarding progress, approvals, and monthly targets.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 text-sm font-medium text-[hsl(var(--ws-ink))] transition hover:bg-[hsl(var(--ws-canvas))]"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
            <Link to="/sales/venues/new" className="ws-btn-primary inline-flex h-10 items-center gap-2 px-4 text-sm">
              <Plus className="h-4 w-4" />
              Create Business
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="sa-card px-6 py-12 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
            Loading sales metrics…
          </div>
        ) : error ? (
          <div className="sa-card px-6 py-12 text-center text-sm text-[hsl(var(--ws-danger))]">
            {error}
          </div>
        ) : data ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {kpiCards.map((card) => (
                <Link
                  key={card.label}
                  to={card.href}
                  className="sa-card block p-5 transition hover:border-[hsl(var(--ws-mist))]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-ink-muted))]">
                      {card.label}
                    </p>
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[rgb(232_243_244)] text-[hsl(var(--ws-primary))]">
                      <card.icon className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums text-[hsl(var(--ws-ink))]">
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">{card.hint}</p>
                </Link>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <section className="sa-card min-w-0 p-5 lg:col-span-3">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                  Submissions trend
                </h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Last 6 months — submitted vs approved
                </p>
                <div className="mt-3">
                  <SalesSubmissionsTrendChart data={data.charts?.submissionsTrend || []} />
                </div>
              </section>

              <section className="sa-card min-w-0 p-5 lg:col-span-2">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Status mix</h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Your pipeline by verification status
                </p>
                <div className="mt-1">
                  <SalesStatusDonutChart data={data.charts?.statusBreakdown || []} />
                </div>
              </section>
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <section className="sa-card min-w-0 p-5 lg:col-span-3">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Top cities</h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Where your onboarded businesses are concentrated
                </p>
                <div className="mt-3">
                  <SalesCityBarChart data={data.cityBreakdown || []} />
                </div>
              </section>

              <section className="sa-card overflow-hidden lg:col-span-2">
                <div className="border-b border-[hsl(var(--ws-surface-muted)/0.9)] px-5 py-4">
                  <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Monthly progress</h2>
                  <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                    Target and performance score
                  </p>
                </div>
                <div className="space-y-4 p-5">
                  <div>
                    <div className="mb-2 flex justify-between text-xs text-[hsl(var(--ws-ink-muted))]">
                      <span>
                        {data.kpis.monthOnboarded} / {data.kpis.monthlyTarget} target
                      </span>
                      <span className="font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                        {data.kpis.monthlyProgress}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[hsl(var(--ws-surface-muted))]">
                      <div
                        className="h-full rounded-full bg-[hsl(var(--ws-primary))] transition-[width]"
                        style={{ width: `${Math.min(100, data.kpis.monthlyProgress)}%` }}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <div className="rounded-xl bg-[hsl(var(--ws-canvas))] px-3 py-3">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[hsl(var(--ws-ink-muted))]">
                        Score
                      </p>
                      <p className="mt-1 text-lg font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                        {data.kpis.performanceScore}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[hsl(var(--ws-canvas))] px-3 py-3">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[hsl(var(--ws-ink-muted))]">
                        Approved
                      </p>
                      <p className="mt-1 text-lg font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                        {data.kpis.approved}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[hsl(var(--ws-canvas))] px-3 py-3">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[hsl(var(--ws-ink-muted))]">
                        Rejected
                      </p>
                      <p className="mt-1 text-lg font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                        {data.kpis.rejected}
                      </p>
                    </div>
                  </div>
                  <div>
                    <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-ink-muted))]">
                      Business types
                    </p>
                    <div className="-mx-5 -mb-5 border-t border-[hsl(var(--ws-surface-muted)/0.9)]">
                      <SalesTypeBreakdownList data={data.charts?.typeBreakdown || []} />
                    </div>
                  </div>
                </div>
              </section>
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <section className="sa-card overflow-hidden lg:col-span-3">
                <div className="flex items-center justify-between border-b border-[hsl(var(--ws-surface-muted)/0.9)] px-5 py-4">
                  <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                    Recent submissions
                  </h2>
                  <Link
                    to="/sales/submitted"
                    className="text-xs font-semibold text-[hsl(var(--ws-primary))] hover:underline"
                  >
                    View all
                  </Link>
                </div>
                <div className="divide-y divide-[hsl(var(--ws-surface-muted)/0.9)]">
                  {data.recent.slice(0, 3).length === 0 ? (
                    <p className="px-5 py-10 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
                      No businesses yet. Create your first business submission.
                    </p>
                  ) : (
                    data.recent.slice(0, 3).map((b) => (
                      <Link
                        key={b.id}
                        to={`/sales/businesses/${b.id}`}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-[hsl(var(--ws-canvas))]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[hsl(var(--ws-ink))]">
                            {b.businessName}
                          </p>
                          <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                            {formatBusinessType(String(b.type))} · {b.city}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={String(b.status)} />
                          <ArrowUpRight className="h-4 w-4 text-[hsl(var(--ws-ink-muted))]" />
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              </section>

              <section className="sa-card overflow-hidden lg:col-span-2">
                <div className="border-b border-[hsl(var(--ws-surface-muted)/0.9)] px-5 py-4">
                  <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                    Verification activity
                  </h2>
                  <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                    Latest status changes on your businesses
                  </p>
                </div>
                <div className="divide-y divide-[hsl(var(--ws-surface-muted)/0.9)]">
                  {(data.activity || []).slice(0, 3).length === 0 ? (
                    <p className="px-5 py-10 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
                      No verification activity yet.
                    </p>
                  ) : (
                    data.activity.slice(0, 3).map((row) => (
                      <div key={row.id} className="px-5 py-3.5">
                        <p className="text-sm font-medium text-[hsl(var(--ws-ink))]">
                          {formatActivityAction(row.action)}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[hsl(var(--ws-ink-muted))]">
                          {row.business?.businessName || 'Business'}
                          {row.actor
                            ? ` · ${row.actor.firstName} ${row.actor.lastName}`
                            : ''}
                        </p>
                        <p className="mt-1 text-[11px] text-[hsl(var(--ws-ink-muted))]">
                          {formatRelative(row.createdAt)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          </>
        ) : null}
      </div>
    </AppWorkspaceShell>
  );
}
