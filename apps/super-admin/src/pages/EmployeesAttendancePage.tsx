import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Loader2, Upload } from 'lucide-react';
import { TableFrame, TablePagination, useClientPagination } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  downloadMonthlyAttendanceTemplate,
  exportAttendanceCsv,
  exportMonthlyAttendanceCsv,
  fetchAttendanceDashboard,
  fetchMonthlyAttendance,
  importMonthlyAttendance,
  type AttendanceDayStatus,
  type MonthlyAttendanceDay,
  type MonthlyAttendanceRow,
} from '@/lib/employees';

function currentMonth() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
}

function dayMark(day: MonthlyAttendanceDay): AttendanceDayStatus | null {
  if (day.sessions <= 0) return null;
  if (day.status) return day.status;
  if (day.present) return 'PRESENT';
  if (day.partial) return 'PARTIAL';
  return 'ABSENT';
}

function DayCell({ day }: { day: MonthlyAttendanceDay }) {
  const mark = dayMark(day);
  if (!mark) {
    return (
      <span className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded bg-slate-50 text-[10px] text-slate-300">
        ·
      </span>
    );
  }
  if (mark === 'PRESENT') {
    return (
      <span
        className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded bg-emerald-100 text-[10px] font-semibold text-emerald-800"
        title={`Present · ${day.hours}h`}
      >
        P
      </span>
    );
  }
  if (mark === 'PARTIAL') {
    return (
      <span
        className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded bg-amber-100 text-[10px] font-semibold text-amber-800"
        title={`Partial · ${day.hours}h`}
      >
        H
      </span>
    );
  }
  return (
    <span
      className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded bg-rose-100 text-[10px] font-semibold text-rose-700"
      title={`Absent (short) · ${day.hours}h`}
    >
      A
    </span>
  );
}

function dayStatusLabel(day: MonthlyAttendanceDay) {
  const mark = dayMark(day);
  if (!mark) return <span className="text-slate-400">—</span>;
  if (mark === 'PRESENT') return <span className="text-emerald-700">Present</span>;
  if (mark === 'PARTIAL') return <span className="text-amber-700">Partial</span>;
  return <span className="text-rose-700">Absent</span>;
}

type Tab = 'live' | 'monthly';

export function EmployeesAttendancePage() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<Tab>('monthly');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [month, setMonth] = useState(currentMonth);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [selectedEmp, setSelectedEmp] = useState<MonthlyAttendanceRow | null>(null);

  const [liveData, setLiveData] = useState<Awaited<
    ReturnType<typeof fetchAttendanceDashboard>
  > | null>(null);
  const [monthlyData, setMonthlyData] = useState<Awaited<
    ReturnType<typeof fetchMonthlyAttendance>
  > | null>(null);

  const liveRows = liveData?.rows ?? [];
  const monthlyRows = monthlyData?.rows ?? [];
  const livePage = useClientPagination(liveRows);
  const monthlyPage = useClientPagination(monthlyRows);

  const loadLive = async () => {
    setLoading(true);
    setError(null);
    try {
      setLiveData(await fetchAttendanceDashboard({ from: from || undefined, to: to || undefined }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attendance');
    } finally {
      setLoading(false);
    }
  };

  const loadMonthly = async () => {
    setLoading(true);
    setError(null);
    try {
      setMonthlyData(await fetchMonthlyAttendance(month));
      setSelectedEmp(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load monthly attendance');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'live') void loadLive();
    else void loadMonthly();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const onImportFile = async (file: File) => {
    setImporting(true);
    setImportMsg(null);
    setError(null);
    try {
      const csv = await file.text();
      const result = await importMonthlyAttendance(csv, true);
      setImportMsg(
        `Imported ${result.created} session(s) for ${result.employeeCount} employee(s)` +
          (result.deleted ? ` · replaced ${result.deleted} existing` : '') +
          (result.errors.length ? ` · ${result.errors.length} row warning(s)` : ''),
      );
      setShowImport(false);
      await loadMonthly();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const selectedDays = useMemo(() => selectedEmp?.days ?? [], [selectedEmp]);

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
      <div className="mx-auto max-w-[1200px] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link to="/employees" className="text-xs font-semibold text-blue-600 hover:underline">
              ← Employees
            </Link>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              Attendance
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Live presence and month-wise attendance per employee. Import CSV to bulk-load punches.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {tab === 'monthly' ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowImport((v) => !v)}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold"
                >
                  <Upload className="h-4 w-4" />
                  Import month
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void exportMonthlyAttendanceCsv(month).catch((err) =>
                      setError(String(err.message || err)),
                    )
                  }
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold"
                >
                  <Download className="h-4 w-4" />
                  Export month
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() =>
                  void exportAttendanceCsv({ from: from || undefined, to: to || undefined }).catch(
                    (err) => setError(String(err.message || err)),
                  )
                }
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold"
              >
                <Download className="h-4 w-4" />
                Export CSV
              </button>
            )}
          </div>
        </div>

        <div className="flex gap-2">
          {(
            [
              ['monthly', 'Monthly'],
              ['live', 'Live / range'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                tab === key
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {showImport ? (
          <section className="sa-card space-y-3 p-5">
            <h2 className="text-sm font-semibold text-slate-900">Import monthly attendance</h2>
            <p className="text-xs text-slate-500">
              CSV columns: <code className="rounded bg-slate-100 px-1">employeeCode,date,checkIn,checkOut</code>
              . Times are IST (<code className="rounded bg-slate-100 px-1">HH:mm</code>). Existing
              punches on the same date for that employee are replaced.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  void downloadMonthlyAttendanceTemplate(month).catch((err) =>
                    setError(String(err.message || err)),
                  )
                }
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" />
                Download template
              </button>
              <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800">
                {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                Choose CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  disabled={importing}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void onImportFile(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </section>
        ) : null}

        {importMsg ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {importMsg}
          </div>
        ) : null}

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        {tab === 'monthly' ? (
          <>
            <section className="sa-card flex flex-wrap items-end gap-3 p-4">
              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                  Month
                </label>
                <input
                  type="month"
                  className="mt-1.5 h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                />
              </div>
              <button
                type="button"
                onClick={() => void loadMonthly()}
                className="h-10 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white"
              >
                Load month
              </button>
            </section>

            {monthlyData ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sa-card p-4">
                  <p className="text-xs text-slate-500">Employees</p>
                  <p className="mt-1 text-2xl font-semibold">{monthlyData.totals.employees}</p>
                </div>
                <div className="sa-card p-4">
                  <p className="text-xs text-slate-500">Avg attendance %</p>
                  <p className="mt-1 text-2xl font-semibold">
                    {monthlyData.totals.avgAttendancePercent}%
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    vs {monthlyData.workingDays} working days
                  </p>
                </div>
                <div className="sa-card p-4">
                  <p className="text-xs text-slate-500">Total hours</p>
                  <p className="mt-1 text-2xl font-semibold">{monthlyData.totals.totalHours}</p>
                </div>
              </div>
            ) : null}

            <section className="sa-card overflow-hidden">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading month…
                </div>
              ) : (
                <TableFrame
                  footer={
                    <TablePagination
                      page={monthlyPage.page}
                      pageSize={monthlyPage.pageSize}
                      total={monthlyPage.total}
                      onPageChange={monthlyPage.setPage}
                    />
                  }
                >
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1100px] text-left text-sm">
                      <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.08em] text-slate-500">
                        <tr>
                          <th className="sticky left-0 z-10 bg-slate-50 px-3 py-3">EMP</th>
                          <th className="sticky left-[88px] z-10 bg-slate-50 px-3 py-3">Name</th>
                          <th className="px-2 py-3">P</th>
                          <th className="px-2 py-3">H</th>
                          <th className="px-2 py-3">A</th>
                          <th className="px-2 py-3">Hours</th>
                          <th className="px-2 py-3">%</th>
                          {(monthlyData?.dayKeys || []).map((d) => (
                            <th key={d} className="px-1 py-3 text-center font-medium">
                              {d.slice(8)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {monthlyPage.pageItems.map((row) => (
                          <tr
                            key={row.id}
                            className={`cursor-pointer hover:bg-slate-50/80 ${
                              selectedEmp?.id === row.id ? 'bg-teal-50/50' : ''
                            }`}
                            onClick={() => setSelectedEmp(row)}
                          >
                            <td className="sticky left-0 z-10 bg-white px-3 py-2 font-mono text-xs font-semibold">
                              <Link
                                to={`/employees/${row.id}`}
                                className="text-blue-700 hover:underline"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {row.employeeCode}
                              </Link>
                            </td>
                            <td className="sticky left-[88px] z-10 bg-white px-3 py-2">
                              {row.user.firstName} {row.user.lastName}
                            </td>
                            <td className="px-2 py-2">{row.daysPresent}</td>
                            <td className="px-2 py-2">{row.daysPartial ?? 0}</td>
                            <td className="px-2 py-2">{row.daysAbsent}</td>
                            <td className="px-2 py-2">{row.totalHours}</td>
                            <td className="px-2 py-2">{row.attendancePercent}%</td>
                            {row.days.map((day) => (
                              <td key={day.date} className="px-1 py-2 text-center">
                                <DayCell day={day} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {monthlyData?.rules ? (
                    <p className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-500">
                      {monthlyData.rules.note} · P full day · H half/partial · A short/absent
                    </p>
                  ) : null}
                </TableFrame>
              )}
            </section>

            {selectedEmp ? (
              <section className="sa-card overflow-hidden">
                <div className="border-b border-slate-100 px-5 py-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {selectedEmp.employeeCode} · {selectedEmp.user.firstName}{' '}
                    {selectedEmp.user.lastName} · {month}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {selectedEmp.daysPresent} present · {selectedEmp.daysPartial ?? 0} partial ·{' '}
                    {selectedEmp.totalHours}h · {selectedEmp.attendancePercent}%
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Date</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">First in</th>
                        <th className="px-5 py-3">Last out</th>
                        <th className="px-5 py-3">Hours</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedDays.map((d) => (
                        <tr key={d.date}>
                          <td className="px-5 py-2.5">{d.date}</td>
                          <td className="px-5 py-2.5">{dayStatusLabel(d)}</td>
                          <td className="px-5 py-2.5">
                            {d.firstIn
                              ? new Date(d.firstIn).toLocaleTimeString('en-IN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : '—'}
                          </td>
                          <td className="px-5 py-2.5">
                            {d.lastOut
                              ? new Date(d.lastOut).toLocaleTimeString('en-IN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : '—'}
                          </td>
                          <td className="px-5 py-2.5">
                            {d.sessions > 0 ? d.hours : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}
          </>
        ) : (
          <>
            <section className="sa-card flex flex-wrap items-end gap-3 p-4">
              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                  From
                </label>
                <input
                  type="date"
                  className="mt-1.5 h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                  To
                </label>
                <input
                  type="date"
                  className="mt-1.5 h-10 rounded-xl border border-slate-200 px-3 text-sm"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </div>
              <button
                type="button"
                onClick={() => void loadLive()}
                className="h-10 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white"
              >
                Apply
              </button>
            </section>

            {liveData ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                <div className="sa-card p-4">
                  <p className="text-xs text-slate-500">Present today (≥8h)</p>
                  <p className="mt-1 text-2xl font-semibold text-emerald-700">
                    {liveData.today?.present ?? liveData.totals.presentToday ?? 0}
                  </p>
                </div>
                <div className="sa-card p-4">
                  <p className="text-xs text-slate-500">Partial today (≥5h)</p>
                  <p className="mt-1 text-2xl font-semibold text-amber-700">
                    {liveData.today?.partial ?? liveData.totals.partialToday ?? 0}
                  </p>
                </div>
                <div className="sa-card p-4">
                  <p className="text-xs text-slate-500">Absent today</p>
                  <p className="mt-1 text-2xl font-semibold text-rose-700">
                    {liveData.today?.absent ?? liveData.totals.absentToday ?? 0}
                  </p>
                </div>
                <div className="sa-card p-4">
                  <p className="text-xs text-slate-500">Currently working</p>
                  <p className="mt-1 text-2xl font-semibold">
                    {liveData.today?.currentlyWorking ?? liveData.totals.checkedInNow}
                  </p>
                </div>
                <div className="sa-card p-4">
                  <p className="text-xs text-slate-500">Checked out today</p>
                  <p className="mt-1 text-2xl font-semibold">{liveData.today?.checkedOut ?? 0}</p>
                </div>
                <div className="sa-card p-4">
                  <p className="text-xs text-slate-500">Staff total</p>
                  <p className="mt-1 text-2xl font-semibold">{liveData.totals.employees}</p>
                </div>
                <div className="sa-card p-4">
                  <p className="text-xs text-slate-500">Late check-in</p>
                  <p className="mt-1 text-2xl font-semibold text-slate-400">
                    {liveData.today?.lateCheckIn ?? 0}
                  </p>
                </div>
              </div>
            ) : null}

            <section className="sa-card overflow-hidden">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading…
                </div>
              ) : (
                <TableFrame
                  footer={
                    <TablePagination
                      page={livePage.page}
                      pageSize={livePage.pageSize}
                      total={livePage.total}
                      onPageChange={livePage.setPage}
                    />
                  }
                >
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                      <tr>
                        <th className="px-5 py-3">EMP</th>
                        <th className="px-5 py-3">Name</th>
                        <th className="px-5 py-3">Role</th>
                        <th className="px-5 py-3">Now</th>
                        <th className="px-5 py-3">Hours</th>
                        <th className="px-5 py-3">Days</th>
                        <th className="px-5 py-3">Attendance %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {livePage.pageItems.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/60">
                          <td className="px-5 py-3">
                            <Link
                              to={`/employees/${row.id}`}
                              className="font-mono text-xs font-semibold text-blue-700 hover:underline"
                            >
                              {row.employeeCode}
                            </Link>
                          </td>
                          <td className="px-5 py-3">
                            {row.user.firstName} {row.user.lastName}
                          </td>
                          <td className="px-5 py-3">
                            {row.role === 'SALES_EXECUTIVE' ? 'Sales' : 'Lead'}
                          </td>
                          <td className="px-5 py-3">
                            {row.isCheckedIn ? (
                              <span className="text-emerald-700">In</span>
                            ) : (
                              <span className="text-slate-500">Out</span>
                            )}
                          </td>
                          <td className="px-5 py-3">{row.hoursWorked}</td>
                          <td className="px-5 py-3">{row.daysPresent}</td>
                          <td className="px-5 py-3">{row.attendancePercent}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableFrame>
              )}
            </section>
          </>
        )}
      </div>
    </AppWorkspaceShell>
  );
}
