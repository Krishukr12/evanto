import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CreditCard,
  RefreshCw,
  Users,
} from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import {
  AdminBookingsLineChart,
  AdminCategoryDonut,
  AdminCityBarChart,
  AdminRevenueAreaChart,
} from '@/components/admin-dashboard-charts';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  fetchAdminDashboard,
  formatMoney,
  type AdminDashboardData,
} from '@/lib/admin';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatType(name: string) {
  return name.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

export function DashboardPage() {
  const { user, logout, isSuperAdmin } = useAuth();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchAdminDashboard());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isSuperAdmin) return;
    void load();
  }, [isSuperAdmin]);

  if (!user) return null;
  if (!isSuperAdmin) return null;

  const firstName = user.firstName || 'Admin';
  const chrome = workspaceTitleForRole(String(user.role));
  const revenueSeries = (data?.charts.revenue || []).slice(-14);
  const bookingsSeries = (data?.charts.bookings || []).slice(-14);
  const categoryRows = (data?.rankings.topCategories || []).map((c) => ({
    name: formatType(c.name),
    count: c.count,
  }));

  const kpiCards = [
    {
      label: 'Live venues',
      value: data ? String(data.kpis.approvedBusinesses) : '—',
      hint: `${data?.kpis.totalBusinesses ?? '—'} total businesses`,
      icon: Building2,
      href: '/venues',
    },
    {
      label: 'Customers',
      value: data ? String(data.kpis.customers) : '—',
      hint: `${data?.kpis.owners ?? 0} owners · ${data?.kpis.salesExecs ?? 0} sales`,
      icon: Users,
      href: '/customers',
    },
    {
      label: 'Pending approvals',
      value: data ? String(data.kpis.pendingApprovals) : '—',
      hint: 'Sales submissions queue',
      icon: BadgeCheck,
      href: '/venue-approval',
      accent: true,
    },
    {
      label: 'Platform GMV',
      value: data ? formatMoney(data.kpis.revenue) : '—',
      hint: data
        ? `Commission ${formatMoney(data.kpis.platformCommission)} · ${data.kpis.revenueGrowth}% MoM`
        : 'This month',
      icon: CreditCard,
      href: '/payments',
    },
  ];

  return (
    <AppWorkspaceShell
      title={chrome.title}
      tagline={chrome.tagline}
      navGroups={navForRole(String(user.role))}
      userName={`${user.firstName} ${user.lastName}`}
      userEmail={user.email}
      userInitials={`${user.firstName[0]}${user.lastName[0]}`}
      searchPlaceholder="Search venues, customers, bookings…"
      onLogout={logout}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="ws-eyebrow">Super Admin</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[hsl(var(--ws-ink))]">
              {greeting()}, {firstName}
            </h1>
            <p className="mt-1 text-sm text-[hsl(var(--ws-ink-muted))]">
              Platform health, revenue, and venue verification at a glance.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 text-sm font-medium text-[hsl(var(--ws-ink))] transition hover:bg-[hsl(var(--ws-canvas))]"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
            <Link
              to="/venue-approval"
              className="ws-btn-primary inline-flex h-10 items-center gap-2 px-4 text-sm"
            >
              Venue approval
            </Link>
            <Link
              to="/reports"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-4 text-sm font-semibold text-[hsl(var(--ws-ink))] transition hover:bg-[hsl(var(--ws-canvas))]"
            >
              Reports
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="sa-card px-6 py-12 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
            Loading dashboard…
          </div>
        ) : error ? (
          <div className="sa-card px-6 py-12 text-center text-sm text-[hsl(var(--ws-danger))]">
            {error}
          </div>
        ) : data ? (
          <>
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {kpiCards.map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.label}
                    to={card.href}
                    className="sa-card group relative block p-5 transition hover:border-[hsl(var(--ws-mist))]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-ink-muted))]">
                        {card.label}
                      </p>
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[rgb(232_243_244)] text-[hsl(var(--ws-primary))]">
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums text-[hsl(var(--ws-ink))]">
                      {card.value}
                    </p>
                    <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">{card.hint}</p>
                    {card.accent ? (
                      <span className="sa-badge-warning absolute right-4 top-12">Queue</span>
                    ) : null}
                    <ArrowUpRight className="absolute bottom-5 right-5 h-4 w-4 text-[hsl(var(--ws-ink-muted))] opacity-0 transition group-hover:opacity-100" />
                  </Link>
                );
              })}
            </section>

            <section className="grid gap-6 lg:grid-cols-5">
              <div className="sa-card min-w-0 p-5 lg:col-span-3">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                      Platform revenue
                    </h2>
                    <p className="text-xs text-[hsl(var(--ws-ink-muted))]">
                      Last {revenueSeries.length || 14} days GMV
                    </p>
                  </div>
                  <Link
                    to="/reports"
                    className="text-xs font-semibold text-[hsl(var(--ws-primary))] hover:underline"
                  >
                    Full reports
                  </Link>
                </div>
                <AdminRevenueAreaChart data={revenueSeries} />
              </div>

              <div className="sa-card min-w-0 p-5 lg:col-span-2">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Bookings</h2>
                <p className="mb-1 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Daily booking volume · growth {data.kpis.bookingGrowth}%
                </p>
                <AdminBookingsLineChart data={bookingsSeries} />
              </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-5">
              <div className="sa-card min-w-0 p-5 lg:col-span-2">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                  Live categories
                </h2>
                <p className="mb-1 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Approved businesses by type
                </p>
                <AdminCategoryDonut data={categoryRows} />
              </div>

              <div className="sa-card min-w-0 p-5 lg:col-span-3">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Top cities</h2>
                <p className="mb-1 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Where live venues are concentrated
                </p>
                <AdminCityBarChart data={data.rankings.topCities || []} />
              </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-3">
              <div className="sa-card p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-ink-muted))]">
                  Commission earned
                </p>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                  {formatMoney(data.kpis.platformCommission)}
                </p>
                <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">
                  From {data.kpis.monthBookings} bookings this month
                </p>
                <Link
                  to="/payments"
                  className="mt-3 inline-flex text-xs font-semibold text-[hsl(var(--ws-primary))] hover:underline"
                >
                  View payments
                </Link>
              </div>
              <div className="sa-card p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-ink-muted))]">
                  Today’s bookings
                </p>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                  {data.kpis.todayBookings}
                </p>
                <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">Created today</p>
              </div>
              <div className="sa-card p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-ink-muted))]">
                  Total users
                </p>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                  {data.kpis.totalUsers}
                </p>
                <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Across customers, owners, sales
                </p>
              </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
              <div className="sa-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-[hsl(var(--ws-surface-muted)/0.9)] px-5 py-4">
                  <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                    Recent payments
                  </h2>
                  <Link
                    to="/payments"
                    className="text-xs font-semibold text-[hsl(var(--ws-primary))] hover:underline"
                  >
                    View all
                  </Link>
                </div>
                <div className="divide-y divide-[hsl(var(--ws-surface-muted)/0.9)]">
                  {(data.liveActivity.recentPayments || []).slice(0, 3).length === 0 ? (
                    <p className="px-5 py-10 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
                      No recent payments
                    </p>
                  ) : (
                    data.liveActivity.recentPayments.slice(0, 3).map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 px-5 py-3.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[hsl(var(--ws-ink))]">
                            {p.booking?.bookingNumber || 'Payment'}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-[hsl(var(--ws-ink-muted))]">
                            {p.booking?.business?.businessName || '—'}
                            {p.user ? ` · ${p.user.firstName} ${p.user.lastName}` : ''}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                            {formatMoney(p.amount)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[hsl(var(--ws-ink-muted))]">
                            {p.paidAt ? new Date(p.paidAt).toLocaleString('en-IN') : '—'}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="sa-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-[hsl(var(--ws-surface-muted)/0.9)] px-5 py-4">
                  <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                    Verification queue
                  </h2>
                  <Link
                    to="/venue-approval"
                    className="text-xs font-semibold text-[hsl(var(--ws-primary))] hover:underline"
                  >
                    Open queue
                  </Link>
                </div>
                <div className="divide-y divide-[hsl(var(--ws-surface-muted)/0.9)]">
                  {(data.verificationQueue || []).slice(0, 3).length === 0 ? (
                    <p className="px-5 py-10 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
                      No venues waiting for review
                    </p>
                  ) : (
                    data.verificationQueue.slice(0, 3).map((b) => (
                      <Link
                        key={b.id}
                        to={`/venue-approval/${b.id}`}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-[hsl(var(--ws-canvas))]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[hsl(var(--ws-ink))]">
                            {b.businessName}
                          </p>
                          <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                            {b.city} · {new Date(b.createdAt).toLocaleDateString('en-IN')}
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
              </div>
            </section>
          </>
        ) : null}
      </div>
    </AppWorkspaceShell>
  );
}
