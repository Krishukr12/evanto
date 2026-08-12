import { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  Download,
  MapPin,
  RefreshCw,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import {
  AnalyticsExecRevenueChart,
  AnalyticsFollowUpBars,
  AnalyticsFunnelChart,
  AnalyticsLabeledBarChart,
  AnalyticsLeadFlowChart,
  AnalyticsOutcomeDonut,
  AnalyticsSiteVisitsDonut,
} from '@/components/concierge-analytics-charts';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  downloadAdminConciergeActivityCsv,
  downloadAdminConciergeLeadsCsv,
  downloadLeadPortalActivityCsv,
  downloadLeadPortalLeadsCsv,
  fetchAdminConciergeAnalytics,
  fetchLeadPortalAnalytics,
  formatConciergeInr,
  type ConciergeAnalytics,
} from '@/lib/concierge-analytics';

const RANGE_PRESETS = [
  { label: '30d', days: 30 },
  { label: '90d', days: 90 },
  { label: '180d', days: 180 },
] as const;

type Props = {
  mode: 'admin' | 'portal';
};

function fillSeries(
  series: ConciergeAnalytics['series'],
  sinceIso: string,
  days: number,
) {
  const byDate = new Map(series.map((row) => [row.date.slice(0, 10), row]));
  const start = new Date(sinceIso);
  start.setHours(0, 0, 0, 0);
  const rows: Array<{
    date: string;
    label: string;
    created: number;
    confirmed: number;
    lost: number;
  }> = [];
  for (let i = 0; i < days; i++) {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    const key = day.toISOString().slice(0, 10);
    const hit = byDate.get(key);
    rows.push({
      date: key,
      label: day.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
      created: hit?.created ?? 0,
      confirmed: hit?.confirmed ?? 0,
      lost: hit?.lost ?? 0,
    });
  }
  return rows;
}

export function ConciergeAnalyticsView({ mode }: Props) {
  const { user, logout } = useAuth();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<ConciergeAnalytics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        mode === 'admin'
          ? await fetchAdminConciergeAnalytics(days)
          : await fetchLeadPortalAnalytics(days),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, mode]);

  const series = useMemo(() => {
    if (!data) return [];
    return fillSeries(data.series || [], data.period.since, data.period.days);
  }, [data]);

  const onExportLeads = () => {
    setExporting(true);
    const run =
      mode === 'admin'
        ? downloadAdminConciergeLeadsCsv(days)
        : downloadLeadPortalLeadsCsv(days);
    void run
      .catch((err) => setError(err instanceof Error ? err.message : 'Export failed'))
      .finally(() => setExporting(false));
  };

  const onExportActivity = () => {
    setExporting(true);
    const run =
      mode === 'admin'
        ? downloadAdminConciergeActivityCsv(days)
        : downloadLeadPortalActivityCsv(days);
    void run
      .catch((err) => setError(err instanceof Error ? err.message : 'Export failed'))
      .finally(() => setExporting(false));
  };

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));
  const s = data?.summary;

  const kpiCards = [
    {
      label: 'Leads created',
      value: s?.totalCreated ?? 0,
      hint: `${s?.open ?? 0} currently open`,
      icon: TrendingUp,
    },
    {
      label: 'Conversion',
      value: `${s?.conversionRate ?? 0}%`,
      hint: `${s?.won ?? 0} won · ${s?.lost ?? 0} lost`,
      icon: TrendingUp,
    },
    {
      label: 'Revenue',
      value: formatConciergeInr(s?.revenueConfirmed),
      hint: 'Confirmed bookings',
      icon: Wallet,
    },
    {
      label: 'Follow-up health',
      value: `${s?.followUpCompliance ?? 0}%`,
      hint: `${s?.overduePendingFollowUps ?? 0} overdue`,
      icon: CalendarClock,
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
      onLogout={logout}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="ws-eyebrow">Booking Concierge</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[hsl(var(--ws-ink))]">
              {mode === 'admin' ? 'Concierge analytics' : 'My performance'}
            </h1>
            <p className="mt-1 text-sm text-[hsl(var(--ws-ink-muted))]">
              Funnel, conversion, site visits, negotiation, and follow-up health.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white p-0.5">
              {RANGE_PRESETS.map((p) => (
                <button
                  key={p.days}
                  type="button"
                  onClick={() => setDays(p.days)}
                  className={
                    days === p.days
                      ? 'rounded-lg bg-[hsl(var(--ws-primary))] px-3 py-1.5 text-xs font-semibold text-white'
                      : 'rounded-lg px-3 py-1.5 text-xs font-medium text-[hsl(var(--ws-ink-muted))] hover:bg-[hsl(var(--ws-canvas))]'
                  }
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 text-xs font-semibold text-[hsl(var(--ws-ink))] hover:bg-[hsl(var(--ws-canvas))]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={onExportLeads}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 text-xs font-semibold text-[hsl(var(--ws-ink))] hover:bg-[hsl(var(--ws-canvas))] disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              Export leads
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={onExportActivity}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 text-xs font-semibold text-[hsl(var(--ws-ink))] hover:bg-[hsl(var(--ws-canvas))] disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              Export activity
            </button>
          </div>
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        {loading && !data ? (
          <div className="sa-card px-6 py-12 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
            Loading analytics…
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {kpiCards.map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.label} className="sa-card p-5">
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
                  </div>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sa-card p-5">
                <div className="flex items-center gap-2 text-[hsl(var(--ws-ink-muted))]">
                  <MapPin className="h-4 w-4" />
                  <p className="text-xs font-semibold uppercase tracking-[0.14em]">Site visits</p>
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                  {s?.siteVisitsCompleted ?? 0}
                  <span className="text-base font-medium text-[hsl(var(--ws-ink-muted))]">
                    {' '}
                    / {s?.siteVisitsScheduled ?? 0}
                  </span>
                </p>
                <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Completed / scheduled
                </p>
              </div>
              <div className="sa-card p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-ink-muted))]">
                  Negotiation
                </p>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                  {s?.negotiationLogs ?? 0}
                </p>
                <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">
                  {s?.leadsInNegotiation ?? 0} leads in negotiation
                </p>
              </div>
              <div className="sa-card p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-ink-muted))]">
                  Follow-ups
                </p>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                  {s?.pendingFollowUps ?? 0}
                </p>
                <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Pending · {s?.completedFollowUps ?? 0} completed · {s?.missedFollowUps ?? 0}{' '}
                  missed
                </p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <section className="sa-card min-w-0 p-5 lg:col-span-3">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Lead flow</h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Created / confirmed / lost over the selected range
                </p>
                <div className="mt-3">
                  <AnalyticsLeadFlowChart data={series} />
                </div>
              </section>
              <section className="sa-card min-w-0 p-5 lg:col-span-2">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Outcomes</h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Open vs won vs lost
                </p>
                <div className="mt-1">
                  <AnalyticsOutcomeDonut
                    open={s?.open ?? 0}
                    won={s?.won ?? 0}
                    lost={s?.lost ?? 0}
                  />
                </div>
              </section>
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <section className="sa-card min-w-0 p-5 lg:col-span-3">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                  Pipeline funnel
                </h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Current status distribution
                </p>
                <div className="mt-3">
                  <AnalyticsFunnelChart data={data?.funnel || []} />
                </div>
              </section>
              <section className="sa-card min-w-0 p-5 lg:col-span-2">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                  Follow-up status
                </h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Pending, completed, missed, overdue
                </p>
                <div className="mt-3">
                  <AnalyticsFollowUpBars
                    pending={s?.pendingFollowUps ?? 0}
                    completed={s?.completedFollowUps ?? 0}
                    missed={s?.missedFollowUps ?? 0}
                    overdue={s?.overduePendingFollowUps ?? 0}
                  />
                </div>
              </section>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <section className="sa-card min-w-0 p-5">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Site visits</h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Status mix in period
                </p>
                <div className="mt-1">
                  <AnalyticsSiteVisitsDonut
                    scheduled={data?.siteVisits?.scheduled ?? 0}
                    completed={data?.siteVisits?.completed ?? 0}
                    cancelled={data?.siteVisits?.cancelled ?? 0}
                    noShow={data?.siteVisits?.noShow ?? 0}
                  />
                </div>
              </section>
              <section className="sa-card min-w-0 p-5">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Negotiation</h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  {data?.negotiations?.totalLogs ?? 0} logs by entry type
                </p>
                <div className="mt-3">
                  <AnalyticsLabeledBarChart
                    data={(data?.negotiations?.byEntryType || []).map((row) => ({
                      key: row.entryType,
                      count: row.count,
                    }))}
                    emptyMessage="No negotiation activity yet."
                  />
                </div>
              </section>
              <section className="sa-card min-w-0 p-5">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                  Follow-up reasons
                </h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Why follow-ups were scheduled
                </p>
                <div className="mt-3">
                  <AnalyticsLabeledBarChart
                    data={(data?.followUpReasons || []).map((row) => ({
                      key: row.reason,
                      count: row.count,
                    }))}
                    emptyMessage="No reasoned follow-ups in this period."
                  />
                </div>
              </section>
            </div>

            {(data?.lostReasons?.length ?? 0) > 0 ? (
              <section className="sa-card min-w-0 p-5">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                  Top lost reasons
                </h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Why leads closed without a booking
                </p>
                <div className="mt-3">
                  <AnalyticsLabeledBarChart
                    data={(data?.lostReasons || []).map((row) => ({
                      key: row.reason,
                      count: row.count,
                    }))}
                    emptyMessage="No lost reasons logged."
                    formatLabel={(v) => v}
                  />
                </div>
              </section>
            ) : null}

            {mode === 'admin' ? (
              <div className="grid gap-6 lg:grid-cols-5">
                <section className="sa-card min-w-0 p-5 lg:col-span-2">
                  <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                    Executive wins
                  </h2>
                  <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                    Revenue and bookings by executive
                  </p>
                  <div className="mt-3">
                    <AnalyticsExecRevenueChart data={data?.executives || []} />
                  </div>
                </section>
                <section className="sa-card overflow-hidden lg:col-span-3">
                  <div className="border-b border-[hsl(var(--ws-surface-muted)/0.9)] px-5 py-4">
                    <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                      Executive leaderboard
                    </h2>
                    <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                      Won bookings and revenue in the selected period
                    </p>
                  </div>
                  {(data?.executives.length ?? 0) === 0 ? (
                    <p className="px-5 py-10 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
                      No lead executives yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[640px] text-left text-sm">
                        <thead className="border-b border-[hsl(var(--ws-surface-muted)/0.9)] bg-[hsl(var(--ws-canvas))] text-xs uppercase tracking-[0.12em] text-[hsl(var(--ws-ink-muted))]">
                          <tr>
                            <th className="px-5 py-3 font-medium">Executive</th>
                            <th className="px-5 py-3 font-medium">Open</th>
                            <th className="px-5 py-3 font-medium">Won</th>
                            <th className="px-5 py-3 font-medium">Lost</th>
                            <th className="px-5 py-3 font-medium">Conv.</th>
                            <th className="px-5 py-3 font-medium">Revenue</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[hsl(var(--ws-surface-muted)/0.9)]">
                          {data!.executives.map((row) => (
                            <tr
                              key={row.id}
                              className="hover:bg-[hsl(var(--ws-canvas)/0.6)]"
                            >
                              <td className="px-5 py-3">
                                <p className="font-medium text-[hsl(var(--ws-ink))]">
                                  {row.name}
                                </p>
                                <p className="text-xs text-[hsl(var(--ws-ink-muted))]">
                                  {row.employeeId || row.email}
                                  {row.city ? ` · ${row.city}` : ''}
                                </p>
                              </td>
                              <td className="px-5 py-3 tabular-nums">{row.assignedOpen}</td>
                              <td className="px-5 py-3 tabular-nums">{row.won}</td>
                              <td className="px-5 py-3 tabular-nums">{row.lost}</td>
                              <td className="px-5 py-3 tabular-nums">{row.conversionRate}%</td>
                              <td className="px-5 py-3 tabular-nums">
                                {formatConciergeInr(row.revenue)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            ) : null}
          </>
        )}
      </div>
    </AppWorkspaceShell>
  );
}
