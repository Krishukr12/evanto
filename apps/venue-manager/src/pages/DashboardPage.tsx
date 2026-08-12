import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  CreditCard,
  RefreshCw,
} from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import {
  OwnerBookingsBarChart,
  OwnerRevenueAreaChart,
  OwnerStatusDonut,
} from '@/components/owner-dashboard-charts';
import { venueManagerNavGroups } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { useVenue } from '@/lib/venue-context';
import {
  fetchOwnerDashboard,
  formatMoney,
  type OwnerDashboardData,
} from '@/lib/owner';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function dashboardInsight(data: OwnerDashboardData | null, scopeLabel: string): string {
  if (!data) return 'Pulling the latest pulse for your venues…';

  const pending = data.attention.pendingRequests;
  const today = data.attention.todayBookings;
  const upcoming = data.upcomingEvents?.length ?? 0;
  const monthRevenue = data.kpis.monthRevenue;
  const occupancy = data.kpis.occupancyRate;
  const confirmed = data.kpis.confirmedBookings;
  const total = data.kpis.totalBookings;

  if (pending > 0) {
    return pending === 1
      ? `1 booking is waiting on your approval — a quick decision keeps ${scopeLabel} moving.`
      : `${pending} booking requests need your eye — clear them and unlock the next deposits.`;
  }

  if (today > 0) {
    return today === 1
      ? `One event is live today at ${scopeLabel}. Staff and inventory are the make-or-break.`
      : `${today} events are on today across ${scopeLabel}. Peak ops mode.`;
  }

  if (upcoming > 0) {
    const next = data.upcomingEvents[0];
    const when = next?.eventDate
      ? new Date(next.eventDate).toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        })
      : 'soon';
    const name = next?.customer
      ? `${next.customer.firstName} ${next.customer.lastName || ''}`.trim()
      : 'your next guest';
    return `Next up: ${name} on ${when}. ${upcoming} event${upcoming === 1 ? '' : 's'} in the next week.`;
  }

  if (monthRevenue > 0) {
    return `This month’s collected revenue is ${formatMoney(monthRevenue)} — ${confirmed} confirmed of ${total} bookings so far.`;
  }

  if (occupancy > 0) {
    return `Calendar heat is at ${occupancy}% blocked this week. Open dates still convert if you follow up leads today.`;
  }

  return `Quiet board for ${scopeLabel}. A walk-in booking or a lead follow-up can change the week.`;
}

export function DashboardPage() {
  const { user, logout } = useAuth();
  const { businessIdParam, scopeLabel } = useVenue();
  const [data, setData] = useState<OwnerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchOwnerDashboard(businessIdParam));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessIdParam]);

  if (!user) return null;
  const firstName = user.firstName || 'Owner';
  const revenueSeries = data?.charts?.revenue || data?.revenueChart || [];
  const bookingsSeries = data?.charts?.bookings || [];
  const statusBreakdown = data?.charts?.statusBreakdown || [];

  return (
    <AppWorkspaceShell
      title="Evanto"
      tagline="Venue CRM workspace"
      brandIcon={<Building2 className="h-5 w-5 text-white" />}
      navGroups={venueManagerNavGroups}
      userName={`${user.firstName} ${user.lastName}`}
      userEmail={user.email}
      userInitials={`${user.firstName[0]}${user.lastName[0]}`}
      searchPlaceholder="Search bookings, businesses…"
      onLogout={logout}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="ws-eyebrow">Venue CRM · {scopeLabel}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[hsl(var(--ws-ink))]">
              {greeting()}, {firstName}
            </h1>
            <p className="mt-1 text-sm text-[hsl(var(--ws-ink-muted))]">
              {dashboardInsight(loading ? null : data, scopeLabel)}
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
              to="/bookings"
              className="ws-btn-primary inline-flex h-10 items-center gap-2 px-4 text-sm"
            >
              Review bookings
            </Link>
            <Link
              to="/businesses"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-4 text-sm font-semibold text-[hsl(var(--ws-ink))] transition hover:bg-[hsl(var(--ws-canvas))]"
            >
              My businesses
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="ws-card px-6 py-12 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
            Loading CRM metrics…
          </div>
        ) : error ? (
          <div className="ws-card px-6 py-12 text-center text-sm text-[hsl(var(--ws-danger))]">
            {error}
          </div>
        ) : data ? (
          <>
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: 'Pending approvals',
                  value: data.attention.pendingRequests,
                  hint: 'Awaiting your decision',
                  icon: CalendarDays,
                  href: '/bookings',
                },
                {
                  label: 'Total bookings',
                  value: data.kpis.totalBookings,
                  hint: `${data.kpis.confirmedBookings} confirmed`,
                  icon: CalendarDays,
                  href: '/bookings',
                },
                {
                  label: 'Businesses',
                  value: data.kpis.businessCount,
                  hint: `${data.kpis.approvedCount} live · ${data.kpis.occupancyRate}% week occupancy`,
                  icon: Building2,
                  href: '/businesses',
                },
                {
                  label: 'Month revenue',
                  value: formatMoney(data.kpis.monthRevenue),
                  hint: `Lifetime ${formatMoney(data.kpis.revenue)}`,
                  icon: CreditCard,
                  href: '/bookings',
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.label}
                    to={card.href}
                    className="ws-card group relative block p-5 transition hover:border-[hsl(var(--ws-mist))]"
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
                    <ArrowUpRight className="absolute bottom-5 right-5 h-4 w-4 text-[hsl(var(--ws-ink-muted))] opacity-0 transition group-hover:opacity-100" />
                  </Link>
                );
              })}
            </section>

            <section className="grid gap-6 lg:grid-cols-5">
              <div className="ws-card min-w-0 p-5 lg:col-span-3">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                  Revenue (14 days)
                </h2>
                <p className="mb-1 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Completed payments linked to your businesses
                </p>
                <OwnerRevenueAreaChart data={revenueSeries} />
              </div>

              <div className="ws-card min-w-0 p-5 lg:col-span-2">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                  Booking status
                </h2>
                <p className="mb-1 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Pipeline mix across all bookings
                </p>
                <OwnerStatusDonut data={statusBreakdown} />
              </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-5">
              <div className="ws-card min-w-0 p-5 lg:col-span-3">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                  Bookings created
                </h2>
                <p className="mb-1 text-xs text-[hsl(var(--ws-ink-muted))]">
                  New bookings per day · last 14 days
                </p>
                <OwnerBookingsBarChart data={bookingsSeries} />
              </div>

              <div className="ws-card overflow-hidden lg:col-span-2">
                <div className="flex items-center justify-between border-b border-[hsl(var(--ws-surface-muted)/0.9)] px-5 py-4">
                  <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                    Pending requests
                  </h2>
                  <Link
                    to="/bookings"
                    className="text-xs font-semibold text-[hsl(var(--ws-primary))] hover:underline"
                  >
                    View all
                  </Link>
                </div>
                <ul className="divide-y divide-[hsl(var(--ws-surface-muted)/0.9)]">
                  {data.pendingRequests.length === 0 ? (
                    <li className="px-5 py-10 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
                      No pending approvals
                    </li>
                  ) : (
                    data.pendingRequests.slice(0, 5).map((b) => (
                      <li key={b.id}>
                        <Link
                          to="/bookings"
                          className="flex items-start justify-between gap-2 px-5 py-3.5 transition hover:bg-[hsl(var(--ws-canvas))]"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[hsl(var(--ws-ink))]">
                              {b.customer
                                ? `${b.customer.firstName} ${b.customer.lastName}`
                                : b.bookingNumber}
                            </p>
                            <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                              {b.business?.businessName} ·{' '}
                              {new Date(b.eventDate).toLocaleDateString('en-IN')}
                            </p>
                          </div>
                          <StatusBadge status={b.status} />
                        </Link>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
              <div className="ws-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-[hsl(var(--ws-surface-muted)/0.9)] px-5 py-4">
                  <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                    Recent bookings
                  </h2>
                  <Link
                    to="/bookings"
                    className="text-xs font-semibold text-[hsl(var(--ws-primary))] hover:underline"
                  >
                    View all
                  </Link>
                </div>
                <div className="divide-y divide-[hsl(var(--ws-surface-muted)/0.9)]">
                  {data.recentBookings.length === 0 ? (
                    <p className="px-5 py-10 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
                      No bookings yet
                    </p>
                  ) : (
                    data.recentBookings.slice(0, 3).map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between gap-3 px-5 py-3.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[hsl(var(--ws-ink))]">
                            {b.bookingNumber}
                          </p>
                          <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                            {b.business?.businessName} · {formatMoney(b.totalAmount)}
                          </p>
                        </div>
                        <StatusBadge status={b.status} />
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="ws-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-[hsl(var(--ws-surface-muted)/0.9)] px-5 py-4">
                  <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                    My businesses
                  </h2>
                  <Link
                    to="/businesses"
                    className="text-xs font-semibold text-[hsl(var(--ws-primary))] hover:underline"
                  >
                    Manage
                  </Link>
                </div>
                <div className="divide-y divide-[hsl(var(--ws-surface-muted)/0.9)]">
                  {data.businesses.length === 0 ? (
                    <p className="px-5 py-10 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
                      No businesses linked yet. Approved sales onboarding will appear here.
                    </p>
                  ) : (
                    data.businesses.slice(0, 3).map((b) => (
                      <Link
                        key={b.id}
                        to={`/businesses/${b.id}`}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-[hsl(var(--ws-canvas))]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[hsl(var(--ws-ink))]">
                            {b.businessName}
                          </p>
                          <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                            {b.city} · {formatMoney(b.basePrice)}
                          </p>
                        </div>
                        <StatusBadge status={b.status} />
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
