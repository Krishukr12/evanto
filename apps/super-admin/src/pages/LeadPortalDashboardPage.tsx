import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Hand,
  PhoneMissed,
  RefreshCw,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import {
  LeadLeadsTrendChart,
  LeadSourceBarChart,
  LeadStatusDonut,
} from '@/components/lead-portal-dashboard-charts';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  claimConciergeLead,
  fetchLeadPortalDashboard,
  formatConciergeLabel,
  type ConciergeExecutiveDashboard,
} from '@/lib/concierge-leads';

function formatInr(value?: number | null) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`;
}

export function LeadPortalDashboardPage() {
  const { user, logout } = useAuth();
  const [data, setData] = useState<ConciergeExecutiveDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fetchLeadPortalDashboard());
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
  const kpis = data?.kpis;
  const charts = data?.charts;
  const firstName = user.firstName || 'there';

  const kpiCards = [
    {
      label: 'Available in pool',
      value: kpis?.availablePool ?? 0,
      hint: 'Ready to claim',
      icon: Hand,
      href: '/lead-portal/leads',
    },
    {
      label: 'My open leads',
      value: kpis?.openLeads ?? 0,
      hint: `${kpis?.newLeads ?? 0} new / assigned`,
      icon: ClipboardList,
      href: '/lead-portal/leads',
    },
    {
      label: 'Follow-ups due',
      value: kpis?.pendingFollowUps ?? 0,
      hint: `${kpis?.missedFollowUps ?? 0} missed`,
      icon: CalendarClock,
      href: '/lead-portal/leads',
    },
    {
      label: 'Conversion',
      value: `${kpis?.conversionRate ?? 0}%`,
      hint: `${kpis?.confirmedBookings ?? 0} confirmed · ${kpis?.lostLeads ?? 0} lost`,
      icon: TrendingUp,
      href: '/lead-portal/analytics',
    },
  ];

  const onClaim = async (id: string) => {
    setClaimingId(id);
    setError(null);
    try {
      await claimConciergeLead(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to claim lead');
    } finally {
      setClaimingId(null);
    }
  };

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
            <p className="ws-eyebrow">Booking Concierge</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[hsl(var(--ws-ink))]">
              Welcome back, {firstName}
            </h1>
            <p className="mt-1 text-sm text-[hsl(var(--ws-ink-muted))]">
              Claim pool leads, clear follow-ups, and track conversion.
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
            <Link
              to="/lead-portal/leads"
              className="ws-btn-primary inline-flex h-10 items-center gap-2 px-4 text-sm"
            >
              View leads
            </Link>
          </div>
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        {loading && !data ? (
          <div className="sa-card px-6 py-12 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
            Loading dashboard…
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {kpiCards.map((card) => {
                const Icon = card.icon;
                return (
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
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums text-[hsl(var(--ws-ink))]">
                      {card.value}
                    </p>
                    <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">{card.hint}</p>
                  </Link>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sa-card p-5">
                <div className="flex items-center gap-2 text-[hsl(var(--ws-ink-muted))]">
                  <Wallet className="h-4 w-4" />
                  <p className="text-xs font-semibold uppercase tracking-[0.14em]">Revenue</p>
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                  {formatInr(kpis?.revenueGenerated)}
                </p>
                <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">From confirmed bookings</p>
              </div>
              <div className="sa-card p-5">
                <div className="flex items-center gap-2 text-[hsl(var(--ws-ink-muted))]">
                  <CheckCircle2 className="h-4 w-4" />
                  <p className="text-xs font-semibold uppercase tracking-[0.14em]">Today</p>
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                  {kpis?.todaysLeads ?? 0}
                </p>
                <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">
                  {kpis?.siteVisitsUpcoming ?? 0} site visits · {kpis?.tasksDueToday ?? 0} tasks due
                </p>
              </div>
              <div className="sa-card p-5">
                <div className="flex items-center gap-2 text-[hsl(var(--ws-ink-muted))]">
                  <PhoneMissed className="h-4 w-4" />
                  <p className="text-xs font-semibold uppercase tracking-[0.14em]">Attention</p>
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                  {kpis?.missedFollowUps ?? 0}
                </p>
                <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Missed follow-ups · {kpis?.negotiationLogsToday ?? 0} negotiations today
                </p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <section className="sa-card min-w-0 p-5 lg:col-span-3">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Lead activity</h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Last 14 days — created, confirmed, lost
                </p>
                <div className="mt-3">
                  <LeadLeadsTrendChart data={charts?.leadsTrend || []} />
                </div>
              </section>
              <section className="sa-card min-w-0 p-5 lg:col-span-2">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Pipeline mix</h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Your leads by outcome stage
                </p>
                <div className="mt-1">
                  <LeadStatusDonut data={charts?.statusBreakdown || []} />
                </div>
              </section>
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <section className="sa-card min-w-0 p-5 lg:col-span-3">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Lead sources</h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Where your assigned leads came from
                </p>
                <div className="mt-3">
                  <LeadSourceBarChart data={charts?.sourceBreakdown || []} />
                </div>
              </section>

              <section className="sa-card overflow-hidden lg:col-span-2">
                <div className="flex items-center justify-between border-b border-[hsl(var(--ws-surface-muted)/0.9)] px-5 py-4">
                  <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                    Available to claim
                  </h2>
                  <Link
                    to="/lead-portal/leads"
                    className="text-xs font-semibold text-[hsl(var(--ws-primary))] hover:underline"
                  >
                    View pool
                  </Link>
                </div>
                {(data?.availableLeads.length ?? 0) === 0 ? (
                  <p className="px-5 py-10 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
                    No unclaimed leads in the pool.
                  </p>
                ) : (
                  <div className="divide-y divide-[hsl(var(--ws-surface-muted)/0.9)]">
                    {data!.availableLeads.slice(0, 3).map((lead) => (
                      <div
                        key={lead.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                      >
                        <div className="min-w-0">
                          <Link
                            to={`/lead-portal/leads/${lead.id}`}
                            className="truncate font-medium text-[hsl(var(--ws-ink))] hover:text-[hsl(var(--ws-primary))] hover:underline"
                          >
                            {lead.customerName}{' '}
                            <span className="text-xs font-normal text-[hsl(var(--ws-ink-muted))]">
                              {lead.leadNumber}
                            </span>
                          </Link>
                          <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                            {lead.preferredCity || '—'} · {formatConciergeLabel(lead.source)}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={claimingId === lead.id}
                          onClick={() => void onClaim(lead.id)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[hsl(var(--ws-primary)/0.25)] bg-[rgb(232_243_244)] px-3 text-xs font-semibold text-[hsl(var(--ws-primary))] hover:brightness-95 disabled:opacity-60"
                        >
                          <Hand className="h-3.5 w-3.5" />
                          Claim
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <section className="sa-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-[hsl(var(--ws-surface-muted)/0.9)] px-5 py-4">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">My open leads</h2>
                <Link
                  to="/lead-portal/leads"
                  className="text-xs font-semibold text-[hsl(var(--ws-primary))] hover:underline"
                >
                  View all
                </Link>
              </div>
              {(data?.recentLeads.length ?? 0) === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
                  Claim a lead from the pool to start working.
                </p>
              ) : (
                <div className="divide-y divide-[hsl(var(--ws-surface-muted)/0.9)]">
                  {data!.recentLeads.slice(0, 3).map((lead) => (
                    <div
                      key={lead.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="min-w-0">
                        <Link
                          to={`/lead-portal/leads/${lead.id}`}
                          className="truncate font-medium text-[hsl(var(--ws-ink))] hover:text-[hsl(var(--ws-primary))] hover:underline"
                        >
                          {lead.customerName}{' '}
                          <span className="text-xs font-normal text-[hsl(var(--ws-ink-muted))]">
                            {lead.leadNumber}
                          </span>
                        </Link>
                        <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                          {lead.preferredCity || '—'} · {lead.phone}
                        </p>
                      </div>
                      <StatusBadge status={lead.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppWorkspaceShell>
  );
}
