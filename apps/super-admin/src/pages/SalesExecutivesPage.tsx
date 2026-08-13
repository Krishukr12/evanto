import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Building2,
  CheckCircle2,
  Copy,
  Loader2,
  Radio,
  UserPlus,
  Users,
} from 'lucide-react';
import { StatusBadge, TableFrame, TablePagination, useClientPagination } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { StaffSummaryCards } from '@/components/staff-summary-cards';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { fetchAdminCities } from '@/lib/admin';
import {
  createSalesExecutive,
  fetchSalesExecutives,
  setSalesExecutiveStatus,
  type SalesExecutive,
  type SalesExecutiveAccess,
} from '@/lib/sales-staff';

const FALLBACK_CITIES = [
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

const inputClass =
  'mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100';
const labelClass = 'text-xs font-semibold uppercase tracking-[0.12em] text-slate-500';

export function SalesExecutivesPage() {
  const { user, logout } = useAuth();
  const [items, setItems] = useState<SalesExecutive[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [accessInfo, setAccessInfo] = useState<SalesExecutiveAccess | null>(null);
  const { page, pageSize, total, pageItems, setPage } = useClientPagination(items);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [cityOptions, setCityOptions] = useState<string[]>(FALLBACK_CITIES);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    assignedCity: FALLBACK_CITIES[0] ?? '',
    assignedArea: '',
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [staff, cities] = await Promise.all([
        fetchSalesExecutives(),
        fetchAdminCities().catch(() => [] as Array<Record<string, unknown>>),
      ]);
      setItems(staff);
      const names = cities
        .map((row) => String(row.name ?? '').trim())
        .filter(Boolean);
      if (names.length) {
        setCityOptions(names);
        setForm((prev) =>
          names.includes(prev.assignedCity)
            ? prev
            : { ...prev, assignedCity: names[0] ?? '' },
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sales staff');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const summaryCards = useMemo(() => {
    const active = items.filter((row) => row.status === 'ACTIVE').length;
    const online = items.filter((row) => row.isOnline || row.isCheckedIn).length;
    const venuesOnboarded = items.reduce(
      (sum, row) => sum + (row._count?.onboardedBusinesses ?? 0),
      0,
    );
    const cities = new Set(
      items
        .map((row) => row.salesExecutiveProfile?.assignedCity?.trim())
        .filter((city): city is string => Boolean(city)),
    );
    return [
      { label: 'Total staff', value: items.length, icon: Users, hint: 'Sales executives' },
      { label: 'Active', value: active, icon: CheckCircle2, hint: 'Can access Sales Portal' },
      {
        label: 'Checked in now',
        value: online,
        icon: Radio,
        hint: 'Web clocked-in',
      },
      {
        label: 'Venues onboarded',
        value: venuesOnboarded,
        icon: Building2,
        hint: cities.size ? `${cities.size} cities covered` : 'Across all territories',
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

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setAccessInfo(null);
    try {
      const created = await createSalesExecutive({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        assignedCity: form.assignedCity.trim() || undefined,
        assignedArea: form.assignedArea.trim() || undefined,
      });
      if (created.access) setAccessInfo(created.access);
      setForm({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        assignedCity: cityOptions[0] ?? '',
        assignedArea: '',
      });
      setShowForm(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create sales executive');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (row: SalesExecutive) => {
    const next = row.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setActingId(row.id);
    setError(null);
    try {
      await setSalesExecutiveStatus(row.id, next);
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
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Sales executives
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Add on-ground staff who can log into the Sales Portal and onboard venues.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowForm((v) => !v);
              setFormError(null);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <UserPlus className="h-4 w-4" />
            {showForm ? 'Close form' : 'Add sales staff'}
          </button>
        </div>

        <StaffSummaryCards cards={summaryCards} loading={loading} />

        {accessInfo ? (
          <section className="sa-card space-y-4 border border-emerald-200 bg-emerald-50/60 p-5">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-700" />
              <div>
                <h2 className="text-sm font-semibold text-emerald-900">Sales account created</h2>
                <p className="mt-1 text-sm text-emerald-800/80">
                  Temporary password is emailed only — never shown here. They must change it on first login.
                </p>
              </div>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2 text-sm">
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
                ? 'Welcome email with a temporary password was sent. The password is never shown here — they must change it on first login.'
                : accessInfo.emailStubbed
                  ? 'Email is in stub mode (SMTP not configured). Temporary password is not shown in admin.'
                  : 'Welcome email could not be confirmed. Temporary password is never shown in admin.'}
            </p>
          </section>
        ) : null}

        {showForm ? (
          <form onSubmit={(e) => void onCreate(e)} className="sa-card space-y-4 p-5">
            <h2 className="text-sm font-semibold text-slate-900">New sales executive</h2>
            <p className="text-xs text-slate-500">
              A temporary password is generated automatically and emailed to them.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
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
                  placeholder="9876543210"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Assigned city</label>
                <select
                  className={inputClass}
                  value={form.assignedCity}
                  onChange={(e) => setForm({ ...form, assignedCity: e.target.value })}
                >
                  {cityOptions.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Assigned area (optional)</label>
                <input
                  className={inputClass}
                  placeholder="Koramangala"
                  value={form.assignedArea}
                  onChange={(e) => setForm({ ...form, assignedArea: e.target.value })}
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
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading sales staff…</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">
              No sales executives yet. Add your first on-ground team member.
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
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Name</th>
                    <th className="px-5 py-3 font-medium">Contact</th>
                    <th className="px-5 py-3 font-medium">Territory</th>
                    <th className="px-5 py-3 font-medium">Presence</th>
                    <th className="px-5 py-3 font-medium">Onboarded</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageItems.map((row) => {
                    const profile = row.salesExecutiveProfile;
                    const busy = actingId === row.id;
                    const online = Boolean(row.isOnline || row.isCheckedIn);
                    return (
                      <tr key={row.id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-900">
                            {row.firstName} {row.lastName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {row.employee?.employeeCode || 'EMP pending'} · Joined{' '}
                            {new Date(profile?.joiningDate || row.createdAt).toLocaleDateString(
                              'en-IN',
                            )}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          <p>{row.email}</p>
                          <p className="text-xs">{row.phone || '—'}</p>
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {profile?.assignedCity || '—'}
                          {profile?.assignedArea ? (
                            <span className="block text-xs text-slate-500">
                              {profile.assignedArea}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          <p className="flex items-center gap-1.5 text-xs font-medium">
                            <span
                              className={`inline-block h-1.5 w-1.5 rounded-full ${
                                online ? 'bg-emerald-500' : 'bg-slate-300'
                              }`}
                            />
                            {online ? 'Online' : 'Offline'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {online ? 'Checked in' : 'Not checked in'}
                            {' · Last login '}
                            {row.lastLoginAt
                              ? new Date(row.lastLoginAt).toLocaleString('en-IN')
                              : '—'}
                          </p>
                        </td>
                        <td className="px-5 py-4 tabular-nums text-slate-700">
                          {row._count?.onboardedBusinesses ?? 0}
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={row.status} />
                        </td>
                        <td className="px-5 py-4 text-right">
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
                              'Reactivate'
                            )}
                          </button>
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
