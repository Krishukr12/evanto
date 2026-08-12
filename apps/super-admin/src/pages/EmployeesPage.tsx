import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  Loader2,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { StatusBadge, TableFrame, TablePagination, useClientPagination } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { StaffSummaryCards } from '@/components/staff-summary-cards';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  createUnifiedEmployee,
  exportEmployeesCsv,
  fetchEmployees,
  setEmployeeStatus,
  type EmployeeRow,
} from '@/lib/employees';

const inputClass =
  'mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100';
const labelClass = 'text-xs font-semibold uppercase tracking-[0.12em] text-slate-500';

export function EmployeesPage() {
  const { user, logout } = useAuth();
  const [items, setItems] = useState<EmployeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [filters, setFilters] = useState({
    q: '',
    role: 'ALL',
    status: 'ALL',
    attendance: 'ALL',
    joiningFrom: '',
    joiningTo: '',
  });
  const [form, setForm] = useState({
    role: 'SALES_EXECUTIVE' as 'SALES_EXECUTIVE' | 'LEAD_EXECUTIVE',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    assignedCity: 'Bangalore',
    assignedArea: '',
    department: 'Booking Concierge',
    city: 'Bangalore',
    state: 'Karnataka',
    joiningDate: '',
    languagesKnown: 'English, Hindi',
    shiftTiming: '10:00–19:00 IST',
  });
  const { page, pageSize, total, pageItems, setPage } = useClientPagination(items);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchEmployees(filters));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.q, filters.role, filters.status, filters.attendance, filters.joiningFrom, filters.joiningTo]);

  const summaryCards = useMemo(() => {
    const active = items.filter((r) => r.status === 'ACTIVE').length;
    const suspended = items.filter((r) => r.status === 'SUSPENDED').length;
    const checkedIn = items.filter((r) => r.isCheckedIn).length;
    return [
      { label: 'Total staff', value: items.length, icon: Users, hint: 'Sales + Lead' },
      { label: 'Active', value: active, icon: CheckCircle2, hint: 'Can access portals' },
      { label: 'Suspended', value: suspended, icon: UserX, hint: 'Access blocked' },
      { label: 'Checked in', value: checkedIn, icon: CheckCircle2, hint: 'Open sessions now' },
    ];
  }, [items]);

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (form.role === 'SALES_EXECUTIVE') {
        await createUnifiedEmployee({
          role: 'SALES_EXECUTIVE',
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
          assignedCity: form.assignedCity.trim() || undefined,
          assignedArea: form.assignedArea.trim() || undefined,
        });
      } else {
        await createUnifiedEmployee({
          role: 'LEAD_EXECUTIVE',
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
          department: form.department.trim() || undefined,
          city: form.city.trim() || undefined,
          state: form.state.trim() || undefined,
          joiningDate: form.joiningDate || undefined,
          languagesKnown: form.languagesKnown
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          shiftTiming: form.shiftTiming.trim() || undefined,
        });
      }
      setShowForm(false);
      setForm({
        ...form,
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        assignedArea: '',
      });
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create employee');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (row: EmployeeRow) => {
    const next = row.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setActingId(row.id);
    try {
      await setEmployeeStatus(row.id, next);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setActingId(null);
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
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Employees</h1>
            <p className="mt-1 text-sm text-slate-500">
              Shared staff directory with auto EMP IDs for Sales and Lead executives.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/employees/attendance"
              className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Attendance
            </Link>
            <button
              type="button"
              onClick={() => void exportEmployeesCsv(filters).catch((err) => setError(String(err.message || err)))}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <UserPlus className="h-4 w-4" />
              {showForm ? 'Close' : 'Add employee'}
            </button>
          </div>
        </div>

        <StaffSummaryCards cards={summaryCards} loading={loading} />

        <section className="sa-card grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6">
          <input
            className={inputClass}
            placeholder="Search EMP / name / email / phone"
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          />
          <select
            className={inputClass}
            value={filters.role}
            onChange={(e) => setFilters({ ...filters, role: e.target.value })}
          >
            <option value="ALL">All roles</option>
            <option value="SALES_EXECUTIVE">Sales</option>
            <option value="LEAD_EXECUTIVE">Lead</option>
          </select>
          <select
            className={inputClass}
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="INACTIVE">Inactive</option>
          </select>
          <select
            className={inputClass}
            value={filters.attendance}
            onChange={(e) => setFilters({ ...filters, attendance: e.target.value })}
          >
            <option value="ALL">Any attendance</option>
            <option value="CHECKED_IN">Checked in</option>
            <option value="CHECKED_OUT">Checked out</option>
          </select>
          <input
            type="date"
            className={inputClass}
            value={filters.joiningFrom}
            onChange={(e) => setFilters({ ...filters, joiningFrom: e.target.value })}
          />
          <input
            type="date"
            className={inputClass}
            value={filters.joiningTo}
            onChange={(e) => setFilters({ ...filters, joiningTo: e.target.value })}
          />
        </section>

        {showForm ? (
          <form onSubmit={(e) => void onCreate(e)} className="sa-card space-y-4 p-5">
            <h2 className="text-sm font-semibold text-slate-900">New employee</h2>
            <p className="text-xs text-slate-500">
              Employee ID is auto-generated (EMP-xxxxxx). Temporary password is emailed on create.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Role</label>
                <select
                  className={inputClass}
                  value={form.role}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      role: e.target.value as 'SALES_EXECUTIVE' | 'LEAD_EXECUTIVE',
                    })
                  }
                >
                  <option value="SALES_EXECUTIVE">Sales Executive</option>
                  <option value="LEAD_EXECUTIVE">Lead Executive</option>
                </select>
              </div>
              <div />
              <div>
                <label className={labelClass}>First name</label>
                <input
                  required
                  className={inputClass}
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Last name</label>
                <input
                  required
                  className={inputClass}
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Email</label>
                <input
                  required
                  type="email"
                  className={inputClass}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Phone</label>
                <input
                  required
                  className={inputClass}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              {form.role === 'SALES_EXECUTIVE' ? (
                <>
                  <div>
                    <label className={labelClass}>Assigned city</label>
                    <input
                      className={inputClass}
                      value={form.assignedCity}
                      onChange={(e) => setForm({ ...form, assignedCity: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Assigned area</label>
                    <input
                      className={inputClass}
                      value={form.assignedArea}
                      onChange={(e) => setForm({ ...form, assignedArea: e.target.value })}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className={labelClass}>Department</label>
                    <input
                      className={inputClass}
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Joining date</label>
                    <input
                      type="date"
                      className={inputClass}
                      value={form.joiningDate}
                      onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>City</label>
                    <input
                      className={inputClass}
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>State</label>
                    <input
                      className={inputClass}
                      value={form.state}
                      onChange={(e) => setForm({ ...form, state: e.target.value })}
                    />
                  </div>
                </>
              )}
            </div>
            {formError ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {formError}
              </p>
            ) : null}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                Create & send access
              </button>
            </div>
          </form>
        ) : null}

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <section className="sa-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading employees…</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">No employees match filters.</p>
          ) : (
            <TableFrame
              footer={
                <TablePagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
              }
            >
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">EMP ID</th>
                    <th className="px-5 py-3 font-medium">Name</th>
                    <th className="px-5 py-3 font-medium">Role</th>
                    <th className="px-5 py-3 font-medium">Attendance</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageItems.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4 font-mono text-xs font-semibold text-slate-800">
                        {row.employeeCode}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-900">
                          {row.user.firstName} {row.user.lastName}
                        </p>
                        <p className="text-xs text-slate-500">{row.user.email}</p>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {row.role === 'SALES_EXECUTIVE' ? 'Sales' : 'Lead'}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                            row.isCheckedIn
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {row.isCheckedIn ? 'Checked in' : 'Out'}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex gap-2">
                          <Link
                            to={`/employees/${row.id}`}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            View
                          </Link>
                          <button
                            type="button"
                            disabled={actingId === row.id}
                            onClick={() => void toggleStatus(row)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                          >
                            {row.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableFrame>
          )}
        </section>
      </div>
    </AppWorkspaceShell>
  );
}
