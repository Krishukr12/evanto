import { useMemo } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Loader2,
  RefreshCw,
  Timer,
} from 'lucide-react';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import {
  AttendanceHoursBarChart,
  AttendanceStatusDonut,
  type DailyHoursPoint,
} from '@/components/attendance-dashboard-charts';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  classifyDayFromHours,
  formatDuration,
  formatDurationShort,
  formatTimeShort,
  useAttendanceClock,
} from '@/hooks/use-attendance-clock';

export function MyAttendancePage() {
  const { user, logout } = useAuth();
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
      <MyAttendanceContent />
    </AppWorkspaceShell>
  );
}

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function MyAttendanceContent() {
  const clock = useAttendanceClock();
  const todayLabel = clock.now.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const dayMarkLabel =
    clock.dayStatus === 'PRESENT'
      ? 'Present'
      : clock.dayStatus === 'PARTIAL'
        ? 'Partial'
        : clock.dayStatus === 'ABSENT'
          ? 'Absent'
          : 'Not marked';

  const progressPct = Math.min(100, Math.round((clock.todayMs / (8 * 3_600_000)) * 100));

  const { dailyChrono, dailyRecent, weekMs, statusCounts, attendancePercent } = useMemo(() => {
    const byDay = new Map<
      string,
      { sortKey: number; date: Date; ms: number; hasSessions: boolean }
    >();
    const todayKey = dayKey(clock.now);

    for (const s of clock.sessions) {
      const d = new Date(s.checkInAt);
      const key = dayKey(d);
      const ms =
        s.isOpen || !s.checkOutAt
          ? Math.max(0, clock.now.getTime() - d.getTime())
          : s.durationMs;
      const existing = byDay.get(key);
      if (existing) {
        existing.ms += ms;
        existing.hasSessions = true;
      } else {
        byDay.set(key, {
          sortKey: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
          date: new Date(d.getFullYear(), d.getMonth(), d.getDate()),
          ms,
          hasSessions: true,
        });
      }
    }

    // Fill last 14 calendar days so the bar chart has continuous axis
    const chrono: DailyHoursPoint[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(clock.now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = dayKey(d);
      const row = byDay.get(key);
      const hours = row ? row.ms / 3_600_000 : 0;
      const status = row
        ? classifyDayFromHours(hours, row.hasSessions)
        : null;
      chrono.push({
        label: d.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }),
        shortLabel: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        hours: Math.round(hours * 10) / 10,
        status,
        isToday: key === todayKey,
      });
    }

    const recent = [...byDay.values()]
      .sort((a, b) => b.sortKey - a.sortKey)
      .slice(0, 7)
      .map((row) => {
        const hours = row.ms / 3_600_000;
        return {
          sortKey: row.sortKey,
          label: row.date.toLocaleDateString('en-IN', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
          }),
          hours,
          status: classifyDayFromHours(hours, row.hasSessions),
          isToday: dayKey(row.date) === todayKey,
        };
      });

    const weekStart = new Date(clock.now);
    weekStart.setHours(0, 0, 0, 0);
    const dow = (weekStart.getDay() + 6) % 7; // Mon=0
    weekStart.setDate(weekStart.getDate() - dow);
    let week = 0;
    for (const row of byDay.values()) {
      if (row.sortKey >= weekStart.getTime()) week += row.ms;
    }

    let present = 0;
    let partial = 0;
    let absent = 0;
    for (const row of byDay.values()) {
      const st = classifyDayFromHours(row.ms / 3_600_000, row.hasSessions);
      if (st === 'PRESENT') present += 1;
      else if (st === 'PARTIAL') partial += 1;
      else if (st === 'ABSENT') absent += 1;
    }
    const marked = present + partial + absent;
    const pct =
      marked > 0
        ? Math.round(((present + partial * 0.5) / marked) * 1000) / 10
        : 0;

    return {
      dailyChrono: chrono,
      dailyRecent: recent,
      weekMs: week,
      statusCounts: { present, partial, absent },
      attendancePercent: pct,
    };
  }, [clock.now, clock.sessions]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="ws-eyebrow">My attendance</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[hsl(var(--ws-ink))]">
            Attendance overview
          </h1>
          <p className="mt-1 text-sm text-[hsl(var(--ws-ink-muted))]">
            {clock.employeeCode ? (
              <span className="font-mono font-semibold text-[hsl(var(--ws-primary))]">
                {clock.employeeCode}
              </span>
            ) : null}
            {clock.employeeCode ? ' · ' : null}
            {todayLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void clock.refresh()}
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 text-xs font-semibold text-[hsl(var(--ws-ink-muted))] transition hover:border-[hsl(var(--ws-mist))] hover:text-[hsl(var(--ws-ink))]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${clock.loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </header>

      {clock.error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {clock.error}
        </div>
      ) : null}

      <section className="sa-card overflow-hidden">
        <div className="grid gap-0 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-5 border-b border-[hsl(var(--ws-surface-muted)/0.9)] p-5 sm:p-6 lg:border-b-0 lg:border-r">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] ${
                  clock.dayStatus === 'PRESENT'
                    ? 'bg-[rgb(232_243_244)] text-[hsl(var(--ws-primary))]'
                    : clock.dayStatus === 'PARTIAL'
                      ? 'bg-amber-50 text-amber-800'
                      : clock.dayStatus === 'ABSENT'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-[hsl(var(--ws-canvas))] text-[hsl(var(--ws-ink-muted))]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    clock.checkedIn
                      ? 'animate-pulse bg-[hsl(var(--ws-accent))]'
                      : 'bg-[hsl(var(--ws-ink-muted)/0.5)]'
                  }`}
                />
                {dayMarkLabel}
                <span className="font-normal opacity-70">
                  · {clock.checkedIn ? 'Working' : clock.todaySessions.length ? 'Clocked out' : 'Awaiting clock-in'}
                </span>
              </span>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-ink-muted))]">
                Completed today
              </p>
              <p className="mt-1 font-mono text-4xl font-semibold tabular-nums tracking-tight text-[hsl(var(--ws-primary))] sm:text-5xl">
                {formatDurationShort(clock.todayMs)}
              </p>
              {clock.checkedIn ? (
                <p className="mt-2 text-sm text-[hsl(var(--ws-ink-muted))]">
                  This session · {formatDuration(clock.elapsedMs)}
                  {clock.openSession
                    ? ` · since ${formatTimeShort(clock.openSession.checkInAt)}`
                    : ''}
                </p>
              ) : (
                <p className="mt-2 text-sm text-[hsl(var(--ws-ink-muted))]">
                  {clock.firstIn
                    ? `First in ${formatTimeShort(clock.firstIn)}${
                        clock.lastOut ? ` · Last out ${formatTimeShort(clock.lastOut)}` : ''
                      }`
                    : 'Clock in to start tracking hours'}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-[11px] text-[hsl(var(--ws-ink-muted))]">
                <span>Progress to 8h full day</span>
                <span className="tabular-nums font-semibold text-[hsl(var(--ws-ink))]">
                  {progressPct}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[hsl(var(--ws-surface-muted))]">
                <div
                  className="h-full rounded-full bg-[hsl(var(--ws-primary))] transition-[width] duration-700 ease-out"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-[hsl(var(--ws-ink-muted))]">
                ≥8h present · ≥5h partial · &lt;5h absent
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-3 bg-[hsl(var(--ws-canvas))] p-5 sm:p-6">
            <button
              type="button"
              disabled={clock.loading || clock.acting}
              onClick={() => void clock.toggle().catch(() => undefined)}
              className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold shadow-sm transition active:scale-[0.99] disabled:opacity-60 ${
                clock.checkedIn
                  ? 'bg-[#f4a261] text-[#3d2a12] hover:bg-[#e8954f]'
                  : 'ws-btn-primary'
              }`}
            >
              {clock.acting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {clock.checkedIn ? 'Clock-out' : 'Clock-in'}
            </button>
            <p className="text-center text-xs text-[hsl(var(--ws-ink-muted))]">
              {clock.checkedIn && clock.openSession
                ? `Session started at ${formatTimeShort(clock.openSession.checkInAt)}`
                : clock.todaySessions.length > 0
                  ? 'You can clock in again anytime today'
                  : 'One tap to start today’s session'}
            </p>
          </div>
        </div>
      </section>

      {clock.loading ? (
        <div className="sa-card flex items-center justify-center gap-2 px-6 py-12 text-sm text-[hsl(var(--ws-ink-muted))]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading attendance…
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: 'Today',
                value: formatDurationShort(clock.todayMs),
                hint: dayMarkLabel,
                icon: Timer,
              },
              {
                label: 'This week',
                value: formatDurationShort(weekMs),
                hint: 'Mon–today total',
                icon: Clock3,
              },
              {
                label: 'Present days',
                value: String(statusCounts.present),
                hint: `${statusCounts.partial} partial · ${statusCounts.absent} under 5h`,
                icon: CheckCircle2,
              },
              {
                label: 'Attendance',
                value: `${attendancePercent}%`,
                hint: 'Present=1 · Partial=0.5',
                icon: CalendarDays,
              },
            ].map((card) => (
              <div key={card.label} className="sa-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-ink-muted))]">
                    {card.label}
                  </p>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[rgb(232_243_244)] text-[hsl(var(--ws-primary))]">
                    <card.icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-3 text-2xl font-semibold tabular-nums tracking-tight text-[hsl(var(--ws-ink))]">
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-[hsl(var(--ws-ink-muted))]">{card.hint}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <section className="sa-card min-w-0 p-5 lg:col-span-3">
              <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Hours by day</h2>
              <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                Last 14 days — teal = today, lime = full day
              </p>
              <div className="mt-3">
                <AttendanceHoursBarChart data={dailyChrono} />
              </div>
            </section>

            <section className="sa-card min-w-0 p-5 lg:col-span-2">
              <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Day status mix</h2>
              <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                Present / partial / under 5h across logged days
              </p>
              <div className="mt-1">
                <AttendanceStatusDonut
                  present={statusCounts.present}
                  partial={statusCounts.partial}
                  absent={statusCounts.absent}
                />
              </div>
            </section>
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <section className="sa-card overflow-hidden lg:col-span-3">
              <div className="border-b border-[hsl(var(--ws-surface-muted)/0.9)] px-5 py-4">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">Recent days</h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Latest 7 days with punches
                </p>
              </div>
              {dailyRecent.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
                  No hours logged yet.
                </p>
              ) : (
                <ul className="divide-y divide-[hsl(var(--ws-surface-muted)/0.9)]">
                  {dailyRecent.map((row) => (
                    <li
                      key={row.sortKey}
                      className="flex items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div>
                        <p className="text-sm font-medium text-[hsl(var(--ws-ink))]">
                          {row.label}
                          {row.isToday ? (
                            <span className="ml-2 text-[11px] font-semibold uppercase tracking-wide text-[hsl(var(--ws-primary))]">
                              Today
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                          {row.status === 'PRESENT'
                            ? 'Present'
                            : row.status === 'PARTIAL'
                              ? 'Partially present'
                              : row.status === 'ABSENT'
                                ? 'Under 5 hours'
                                : '—'}
                        </p>
                      </div>
                      <p className="font-mono text-base font-semibold tabular-nums text-[hsl(var(--ws-primary))]">
                        {row.hours.toFixed(1)}
                        <span className="ml-1 text-xs font-medium text-[hsl(var(--ws-ink-muted))]">
                          hrs
                        </span>
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="sa-card overflow-hidden lg:col-span-2">
              <div className="border-b border-[hsl(var(--ws-surface-muted)/0.9)] px-5 py-4">
                <h2 className="text-sm font-semibold text-[hsl(var(--ws-ink))]">
                  Today’s sessions
                </h2>
                <p className="mt-0.5 text-xs text-[hsl(var(--ws-ink-muted))]">
                  Punch in / out log for today
                </p>
              </div>
              {clock.todaySessions.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
                  No sessions yet today.
                </p>
              ) : (
                <ul className="divide-y divide-[hsl(var(--ws-surface-muted)/0.9)]">
                  {clock.todaySessions.map((s) => {
                    const ms =
                      s.isOpen || !s.checkOutAt
                        ? Math.max(0, clock.now.getTime() - new Date(s.checkInAt).getTime())
                        : s.durationMs;
                    return (
                      <li key={s.id} className="px-5 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-medium text-[hsl(var(--ws-ink))]">
                            {formatTimeShort(s.checkInAt)}
                            <span className="mx-1.5 text-[hsl(var(--ws-ink-muted))]">→</span>
                            {s.checkOutAt ? formatTimeShort(s.checkOutAt) : 'Now'}
                          </p>
                          {s.isOpen ? (
                            <span className="rounded-md bg-[rgb(232_243_244)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[hsl(var(--ws-primary))]">
                              Open
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 font-mono text-xs tabular-nums text-[hsl(var(--ws-ink-muted))]">
                          {formatDurationShort(ms)}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="border-t border-[hsl(var(--ws-surface-muted)/0.9)] px-5 py-3">
                <p className="text-xs text-[hsl(var(--ws-ink-muted))]">
                  Period total ·{' '}
                  <span className="font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                    {clock.totalHours.toFixed(1)} hrs
                  </span>
                </p>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
