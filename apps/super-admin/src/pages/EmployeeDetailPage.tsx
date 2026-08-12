import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download, KeyRound, Loader2, Trash2 } from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  deleteEmployee,
  exportLoginHistoryCsv,
  fetchEmployee,
  fetchEmployeeActivities,
  fetchEmployeeAttendance,
  fetchEmployeeLoginHistory,
  fetchEmployeePerformance,
  resetEmployeePassword,
  setEmployeeStatus,
  type EmployeeRow,
} from '@/lib/employees';

type Tab = 'overview' | 'attendance' | 'activity' | 'login';

export function EmployeeDetailPage() {
  const { id = '' } = useParams();
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');
  const [employee, setEmployee] = useState<EmployeeRow | null>(null);
  const [performance, setPerformance] = useState<Awaited<
    ReturnType<typeof fetchEmployeePerformance>
  > | null>(null);
  const [attendance, setAttendance] = useState<Awaited<
    ReturnType<typeof fetchEmployeeAttendance>
  > | null>(null);
  const [activities, setActivities] = useState<Awaited<
    ReturnType<typeof fetchEmployeeActivities>
  >>([]);
  const [logins, setLogins] = useState<Awaited<ReturnType<typeof fetchEmployeeLoginHistory>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState(false);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [emp, perf, att, acts, hist] = await Promise.all([
        fetchEmployee(id),
        fetchEmployeePerformance(id),
        fetchEmployeeAttendance(id),
        fetchEmployeeActivities(id),
        fetchEmployeeLoginHistory(id),
      ]);
      setEmployee(emp);
      setPerformance(perf);
      setAttendance(att);
      setActivities(acts);
      setLogins(hist);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load employee');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));

  const onSuspendToggle = async () => {
    if (!employee) return;
    setActing(true);
    try {
      await setEmployeeStatus(
        employee.id,
        employee.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setActing(false);
    }
  };

  const onReset = async () => {
    if (!employee) return;
    if (!window.confirm('Reset password and force change on next login?')) return;
    setActing(true);
    try {
      await resetEmployeePassword(employee.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setActing(false);
    }
  };

  const onDelete = async () => {
    if (!employee) return;
    if (!window.confirm(`Soft-delete ${employee.employeeCode}? EMP ID will never be reused.`)) {
      return;
    }
    setActing(true);
    try {
      await deleteEmployee(employee.id);
      window.location.href = '/employees';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
      setActing(false);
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
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link to="/employees" className="text-xs font-semibold text-blue-600 hover:underline">
              ← Employees
            </Link>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {employee
                ? `${employee.user.firstName} ${employee.user.lastName}`
                : 'Employee'}
            </h1>
            {employee ? (
              <p className="mt-1 font-mono text-sm text-slate-500">{employee.employeeCode}</p>
            ) : null}
          </div>
          {employee ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={acting}
                onClick={() => void onSuspendToggle()}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                {employee.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
              </button>
              <button
                type="button"
                disabled={acting}
                onClick={() => void onReset()}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Reset password
              </button>
              <button
                type="button"
                disabled={acting}
                onClick={() => void onDelete()}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Soft delete
              </button>
            </div>
          ) : null}
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        {loading || !employee ? (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading…
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['overview', 'Overview'],
                  ['attendance', 'Attendance'],
                  ['activity', 'Activity'],
                  ['login', 'Login history'],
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

            {tab === 'overview' ? (
              <div className="grid gap-4 md:grid-cols-2">
                <section className="sa-card space-y-3 p-5">
                  <h2 className="text-sm font-semibold text-slate-900">Profile</h2>
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Employee ID</dt>
                      <dd className="mt-1 font-mono font-semibold">{employee.employeeCode}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Status</dt>
                      <dd className="mt-1">
                        <StatusBadge status={employee.status} />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Role</dt>
                      <dd className="mt-1 font-medium">
                        {employee.role === 'SALES_EXECUTIVE' ? 'Sales Executive' : 'Lead Executive'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Email</dt>
                      <dd className="mt-1">{employee.user.email}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Phone</dt>
                      <dd className="mt-1">{employee.user.phone || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Joined</dt>
                      <dd className="mt-1">
                        {new Date(employee.joiningDate).toLocaleDateString('en-IN')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Attendance</dt>
                      <dd className="mt-1">
                        {employee.isCheckedIn ? 'Checked in' : 'Checked out'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Last login</dt>
                      <dd className="mt-1">
                        {employee.user.lastLoginAt
                          ? new Date(employee.user.lastLoginAt).toLocaleString('en-IN')
                          : '—'}
                      </dd>
                    </div>
                  </dl>
                </section>
                {performance?.report ? (
                  <section className="sa-card space-y-3 p-5">
                    <h2 className="text-sm font-semibold text-slate-900">Attendance report</h2>
                    <dl className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500">Attendance %</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          {performance.report.attendancePercent}%
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Working hours</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          {performance.report.totalWorkingHours}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Days present</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          {performance.report.daysPresent}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Days absent</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          {performance.report.daysAbsent}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Avg login</dt>
                        <dd className="mt-1">{performance.report.averageLoginTime || '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Avg logout</dt>
                        <dd className="mt-1">{performance.report.averageLogoutTime || '—'}</dd>
                      </div>
                    </dl>
                  </section>
                ) : null}
                <section className="sa-card space-y-3 p-5 md:col-span-2">
                  <h2 className="text-sm font-semibold text-slate-900">Role performance</h2>
                  {performance?.sales ? (
                    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
                      <div>
                        <dt className="text-xs text-slate-500">Assigned</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          {performance.sales.venuesAssigned ?? performance.sales.onboarded}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Contacted</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          {performance.sales.venuesContacted ?? '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Onboarded</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          {performance.sales.venuesOnboarded ?? performance.sales.approved}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Pending</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          {performance.sales.pendingOnboarding ?? performance.sales.pending}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Rejected</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          {performance.sales.rejectedVenues ?? performance.sales.rejected}
                        </dd>
                      </div>
                    </dl>
                  ) : performance?.concierge ? (
                    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                      <div>
                        <dt className="text-xs text-slate-500">Assigned</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          {performance.concierge.assignedLeads ?? '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Active</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          {performance.concierge.activeLeads ?? performance.concierge.open}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Confirmed</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          {performance.concierge.bookingsConfirmed ?? performance.concierge.won}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Lost</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          {performance.concierge.lostLeads ?? performance.concierge.lost}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Conversion</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          {performance.concierge.conversionRate}%
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Revenue</dt>
                        <dd className="mt-1 text-lg font-semibold">
                          ₹
                          {(
                            performance.concierge.revenueGenerated ??
                            performance.concierge.revenue
                          ).toLocaleString('en-IN')}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="text-sm text-slate-500">No metrics yet.</p>
                  )}
                </section>
              </div>
            ) : null}

            {tab === 'attendance' ? (
              <section className="sa-card overflow-hidden">
                <div className="border-b border-slate-100 px-5 py-3 text-sm text-slate-600">
                  Total hours: <strong>{attendance?.totalHours ?? 0}</strong>
                </div>
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Check in</th>
                      <th className="px-5 py-3">Check out</th>
                      <th className="px-5 py-3">Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(attendance?.sessions || []).map((s) => (
                      <tr key={s.id}>
                        <td className="px-5 py-3">
                          {new Date(s.checkInAt).toLocaleString('en-IN')}
                        </td>
                        <td className="px-5 py-3">
                          {s.checkOutAt
                            ? new Date(s.checkOutAt).toLocaleString('en-IN')
                            : 'Open'}
                        </td>
                        <td className="px-5 py-3">
                          {(s.durationMs / 3_600_000).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ) : null}

            {tab === 'activity' ? (
              <section className="sa-card divide-y divide-slate-100">
                {activities.length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-slate-500">No activity yet.</p>
                ) : (
                  activities.map((a) => (
                    <div key={a.id} className="px-5 py-3 text-sm">
                      <p className="font-medium text-slate-900">{a.action}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(a.createdAt).toLocaleString('en-IN')}
                        {a.actor
                          ? ` · ${a.actor.firstName} ${a.actor.lastName}`
                          : ''}
                      </p>
                    </div>
                  ))
                )}
              </section>
            ) : null}

            {tab === 'login' ? (
              <section className="sa-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                  <p className="text-sm text-slate-600">Recent logins</p>
                  <button
                    type="button"
                    onClick={() =>
                      void exportLoginHistoryCsv(employee.id).catch((err) =>
                        setError(String(err.message || err)),
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export
                  </button>
                </div>
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Login</th>
                      <th className="px-5 py-3">Logout</th>
                      <th className="px-5 py-3">Result</th>
                      <th className="px-5 py-3">Browser / OS</th>
                      <th className="px-5 py-3">IP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {logins.map((row) => (
                      <tr key={row.id}>
                        <td className="px-5 py-3">
                          {new Date(row.createdAt).toLocaleString('en-IN')}
                        </td>
                        <td className="px-5 py-3">
                          {row.logoutAt
                            ? new Date(row.logoutAt).toLocaleString('en-IN')
                            : '—'}
                        </td>
                        <td className="px-5 py-3">{row.success ? 'OK' : 'Failed'}</td>
                        <td className="px-5 py-3">
                          {[row.browser, row.os, row.device].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs">{row.ipAddress || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ) : null}
          </>
        )}
      </div>
    </AppWorkspaceShell>
  );
}
