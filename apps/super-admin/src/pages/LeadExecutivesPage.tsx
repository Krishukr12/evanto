import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Copy,
  Headset,
  KeyRound,
  Loader2,
  Pencil,
  Radio,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { StatusBadge, TableFrame, TablePagination, useClientPagination } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { StaffSummaryCards } from '@/components/staff-summary-cards';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  createLeadExecutive,
  deleteLeadExecutive,
  fetchLeadExecutives,
  resetLeadExecutivePassword,
  setLeadExecutiveStatus,
  updateLeadExecutive,
  type LeadExecutive,
  type LeadExecutiveAccess,
} from '@/lib/lead-staff';

const CITIES = [
  'Bangalore',
  'Hyderabad',
  'Mumbai',
  'Delhi',
  'Chennai',
  'Pune',
  'Kolkata',
  'Ahmedabad',
  'Jaipur',
  'Lucknow',
];

const STATES = [
  'Karnataka',
  'Telangana',
  'Maharashtra',
  'Delhi',
  'Tamil Nadu',
  'West Bengal',
  'Gujarat',
  'Rajasthan',
  'Uttar Pradesh',
];

const emptyForm = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  department: 'Booking Concierge',
  joiningDate: '',
  city: 'Bangalore',
  state: 'Karnataka',
  languagesKnown: 'English, Hindi',
  shiftTiming: '10:00–19:00 IST',
  notes: '',
};

const inputClass =
  'mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100';
const labelClass = 'text-xs font-semibold uppercase tracking-[0.12em] text-slate-500';

function parseLanguages(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function LeadExecutivesPage() {
  const { user, logout } = useAuth();
  const [items, setItems] = useState<LeadExecutive[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [accessInfo, setAccessInfo] = useState<LeadExecutiveAccess | null>(null);
  const { page, pageSize, total, pageItems, setPage } = useClientPagination(items);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchLeadExecutives());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load lead executives');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const summaryCards = useMemo(() => {
    const active = items.filter((row) => row.status === 'ACTIVE').length;
    const suspended = items.filter((row) => row.status === 'SUSPENDED').length;
    const online = items.filter((row) => row.leadExecutiveProfile?.isOnline).length;
    const assignedLeads = items.reduce(
      (sum, row) => sum + (row._count?.conciergeLeadsAssigned ?? 0),
      0,
    );
    return [
      { label: 'Total staff', value: items.length, icon: Users, hint: 'Lead executives' },
      { label: 'Active', value: active, icon: CheckCircle2, hint: 'Can access Lead Portal' },
      {
        label: 'Checked in now',
        value: online,
        icon: Radio,
        hint: 'Web clocked-in',
      },
      {
        label: 'Assigned leads',
        value: assignedLeads,
        icon: Headset,
        hint: suspended ? `${suspended} suspended` : 'Across all concierge staff',
      },
    ];
  }, [items]);

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));

  const copyText = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      window.setTimeout(() => setCopiedField(null), 1500);
    } catch {
      setFormError('Could not copy to clipboard');
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
    setFormError(null);
  };

  const openEdit = (row: LeadExecutive) => {
    const profile = row.leadExecutiveProfile;
    const langs = Array.isArray(profile?.languagesKnown)
      ? profile.languagesKnown.join(', ')
      : '';
    setEditingId(row.id);
    setForm({
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      phone: row.phone || '',
      department: profile?.department || 'Booking Concierge',
      joiningDate: profile?.joiningDate
        ? new Date(profile.joiningDate).toISOString().slice(0, 10)
        : '',
      city: profile?.city || 'Bangalore',
      state: profile?.state || 'Karnataka',
      languagesKnown: langs || 'English, Hindi',
      shiftTiming: profile?.shiftTiming || '',
      notes: profile?.notes || '',
    });
    setShowForm(true);
    setFormError(null);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setAccessInfo(null);
    try {
      const languages = parseLanguages(form.languagesKnown);
      if (editingId) {
        await updateLeadExecutive(editingId, {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          phone: form.phone.trim(),
          department: form.department.trim() || null,
          joiningDate: form.joiningDate || null,
          city: form.city.trim() || null,
          state: form.state.trim() || null,
          languagesKnown: languages,
          shiftTiming: form.shiftTiming.trim() || null,
          notes: form.notes.trim() || null,
        });
      } else {
        const created = await createLeadExecutive({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
          department: form.department.trim() || undefined,
          joiningDate: form.joiningDate || undefined,
          city: form.city.trim() || undefined,
          state: form.state.trim() || undefined,
          languagesKnown: languages.length ? languages : undefined,
          shiftTiming: form.shiftTiming.trim() || undefined,
          notes: form.notes.trim() || undefined,
        });
        if (created.access) setAccessInfo(created.access);
      }
      setForm(emptyForm);
      setEditingId(null);
      setShowForm(false);
      await load();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : editingId
            ? 'Failed to update lead executive'
            : 'Failed to create lead executive',
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (row: LeadExecutive) => {
    const next = row.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setActingId(row.id);
    setError(null);
    try {
      await setLeadExecutiveStatus(row.id, next);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setActingId(null);
    }
  };

  const onResetPassword = async (row: LeadExecutive) => {
    if (!window.confirm(`Reset password for ${row.email}? They will be signed out.`)) return;
    setActingId(row.id);
    setError(null);
    try {
      const result = await resetLeadExecutivePassword(row.id);
      setAccessInfo(result.access);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password');
    } finally {
      setActingId(null);
    }
  };

  const onDelete = async (row: LeadExecutive) => {
    if (
      !window.confirm(
        `Soft-delete ${row.firstName} ${row.lastName}? They will lose access immediately.`,
      )
    ) {
      return;
    }
    setActingId(row.id);
    setError(null);
    try {
      await deleteLeadExecutive(row.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete lead executive');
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
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Lead executives
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage Booking Concierge staff who own high-value enquiries through to booking.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (showForm) {
                setShowForm(false);
                setEditingId(null);
                setFormError(null);
              } else {
                openCreate();
              }
            }}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <UserPlus className="h-4 w-4" />
            {showForm ? 'Close form' : 'Add lead executive'}
          </button>
        </div>

        <StaffSummaryCards cards={summaryCards} loading={loading} />

        {accessInfo ? (
          <section className="sa-card space-y-4 border border-emerald-200 bg-emerald-50/60 p-5">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-700" />
              <div>
                <h2 className="text-sm font-semibold text-emerald-900">Access email sent</h2>
                <p className="mt-1 text-sm text-emerald-800/80">
                  Temporary password is emailed only — never shown here. They must change it on
                  first login.
                </p>
              </div>
            </div>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald-700">
                  Login URL
                </dt>
                <dd className="mt-1 flex flex-wrap items-center gap-2">
                  <a
                    href={accessInfo.loginUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-emerald-900 underline underline-offset-2"
                  >
                    {accessInfo.loginUrl}
                  </a>
                  <button
                    type="button"
                    onClick={() => void copyText('url', accessInfo.loginUrl)}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2 text-xs text-emerald-800"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedField === 'url' ? 'Copied' : 'Copy'}
                  </button>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald-700">
                  Email
                </dt>
                <dd className="mt-1 flex items-center gap-2 font-medium text-slate-900">
                  {accessInfo.email}
                  <button
                    type="button"
                    onClick={() => void copyText('email', accessInfo.email)}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2 text-xs text-emerald-800"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedField === 'email' ? 'Copied' : 'Copy'}
                  </button>
                </dd>
              </div>
            </dl>
            <p className="text-xs text-emerald-800/80">
              {accessInfo.emailSent
                ? 'Credentials email was sent.'
                : accessInfo.emailStubbed
                  ? 'Email is in stub mode (SMTP not configured).'
                  : 'Welcome email could not be confirmed.'}
            </p>
          </section>
        ) : null}

        {showForm ? (
          <form onSubmit={(e) => void onSubmit(e)} className="sa-card space-y-4 p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              {editingId ? 'Edit lead executive' : 'New lead executive'}
            </h2>
            {!editingId ? (
            <p className="text-xs text-slate-500">
              A temporary password is generated automatically and emailed to them.
              Employee ID (EMP-xxxxxx) is assigned automatically.
            </p>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                  disabled={Boolean(editingId)}
                  className={`${inputClass} disabled:bg-slate-50`}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Phone</label>
                <input
                  required
                  className={inputClass}
                  placeholder="9876543210"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-3 py-2 sm:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                  Employee ID
                </p>
                <p className="mt-1 font-mono text-sm font-semibold text-slate-800">
                  {editingId
                    ? items.find((r) => r.id === editingId)?.employee?.employeeCode ||
                      'Assigned on create'
                    : 'Auto EMP-###### (generated on create)'}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Manual entry disabled. IDs are sequential and never reused after soft delete.
                </p>
              </div>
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
                <select
                  className={inputClass}
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                >
                  {CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>State</label>
                <select
                  className={inputClass}
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                >
                  {STATES.map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Languages known</label>
                <input
                  className={inputClass}
                  placeholder="English, Hindi"
                  value={form.languagesKnown}
                  onChange={(e) => setForm({ ...form, languagesKnown: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Shift timing</label>
                <input
                  className={inputClass}
                  value={form.shiftTiming}
                  onChange={(e) => setForm({ ...form, shiftTiming: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={labelClass}>Notes</label>
                <textarea
                  className="mt-1.5 min-h-[80px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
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
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : editingId ? (
                  <Pencil className="h-4 w-4" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                {editingId ? 'Save changes' : 'Create & send access'}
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
            <p className="px-6 py-12 text-center text-sm text-slate-500">
              Loading lead executives…
            </p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">
              No lead executives yet. Add your first Booking Concierge.
            </p>
          ) : (
            <TableFrame
              footer={
                <TablePagination
                  page={page}
                  pageSize={pageSize}
                  total={total}
                  onPageChange={setPage}
                />
              }
            >
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Name</th>
                    <th className="px-5 py-3 font-medium">Contact</th>
                    <th className="px-5 py-3 font-medium">Location</th>
                    <th className="px-5 py-3 font-medium">Presence</th>
                    <th className="px-5 py-3 font-medium">Performance</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageItems.map((row) => {
                    const profile = row.leadExecutiveProfile;
                    const busy = actingId === row.id;
                    const langs = Array.isArray(profile?.languagesKnown)
                      ? profile.languagesKnown.join(', ')
                      : '—';
                    return (
                      <tr key={row.id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-900">
                            {row.firstName} {row.lastName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {row.employee?.employeeCode || 'EMP pending'} ·{' '}
                            {profile?.department || 'Booking Concierge'}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          <p>{row.email}</p>
                          <p className="text-xs">{row.phone || '—'}</p>
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {profile?.city || '—'}
                          {profile?.state ? (
                            <span className="block text-xs text-slate-500">{profile.state}</span>
                          ) : null}
                          <span className="mt-1 block text-xs text-slate-400">{langs}</span>
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          <p className="flex items-center gap-1.5 text-xs font-medium">
                            <span
                              className={`inline-block h-1.5 w-1.5 rounded-full ${
                                profile?.isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                              }`}
                            />
                            {profile?.isOnline ? 'Online' : 'Offline'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {profile?.isOnline ? 'Checked in' : 'Not checked in'}
                            {' · Last login '}
                            {row.lastLoginAt
                              ? new Date(row.lastLoginAt).toLocaleString('en-IN')
                              : '—'}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          <p className="tabular-nums">
                            {row._count?.conciergeLeadsAssigned ?? 0} leads ·{' '}
                            {row.performance?.open ?? 0} open
                          </p>
                          <p className="text-xs text-slate-500">
                            {row.performance?.won ?? 0} won · {row.performance?.conversionRate ?? 0}
                            % · ₹
                            {Number(row.performance?.revenue ?? 0).toLocaleString('en-IN')}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={row.status} />
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => openEdit(row)}
                              className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void onResetPassword(row)}
                              className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Reset
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void toggleStatus(row)}
                              className={
                                row.status === 'ACTIVE'
                                  ? 'inline-flex h-9 items-center rounded-lg border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60'
                                  : 'inline-flex h-9 items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60'
                              }
                            >
                              {busy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : row.status === 'ACTIVE' ? (
                                'Suspend'
                              ) : (
                                'Activate'
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void onDelete(row)}
                              className="inline-flex h-9 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-60"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TableFrame>
          )}
        </section>
      </div>
    </AppWorkspaceShell>
  );
}
