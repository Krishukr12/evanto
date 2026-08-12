import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Headset,
  Loader2,
  Plus,
  Search,
  UserX,
} from 'lucide-react';
import { StatusBadge, TableFrame, TablePagination } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { StaffSummaryCards } from '@/components/staff-summary-cards';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  CONCIERGE_EVENT_TYPES,
  CONCIERGE_SOURCES,
  CONCIERGE_STATUSES,
  createConciergeLead,
  fetchConciergeLeads,
  fetchConciergeOverview,
  formatConciergeLabel,
  type ConciergeAdminOverview,
  type ConciergeLead,
  type ConciergeLeadSource,
} from '@/lib/concierge-leads';

const inputClass =
  'mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100';
const labelClass = 'text-xs font-semibold uppercase tracking-[0.12em] text-slate-500';

const emptyForm = {
  customerName: '',
  phone: '',
  email: '',
  preferredCity: 'Bangalore',
  preferredLocality: '',
  preferredDate: '',
  dateFlexible: false,
  guestCount: '',
  budgetMin: '',
  budgetMax: '',
  source: 'REQUEST_CALLBACK' as ConciergeLeadSource,
  eventType: '',
  specialRequirements: '',
};

export function ConciergeLeadsPage() {
  const { user, logout } = useAuth();
  const [items, setItems] = useState<ConciergeLead[]>([]);
  const [overview, setOverview] = useState<ConciergeAdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 25;
  const [filters, setFilters] = useState({
    q: '',
    status: '',
    unassigned: false,
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, overviewData] = await Promise.all([
        fetchConciergeLeads({
          q: filters.q || undefined,
          status: filters.status || undefined,
          unassigned: filters.unassigned ? 'true' : undefined,
          page,
          pageSize,
        }),
        fetchConciergeOverview(),
      ]);
      setItems(list.items);
      setTotal(list.pagination.total);
      setOverview(overviewData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load concierge leads');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filters.status, filters.unassigned]);

  const summaryCards = useMemo(
    () => [
      {
        label: 'Total leads',
        value: overview?.total ?? 0,
        icon: Headset,
        hint: 'All concierge enquiries',
      },
      {
        label: 'In pool',
        value: overview?.unassigned ?? 0,
        icon: UserX,
        hint: 'Awaiting executive claim',
      },
      {
        label: 'Owner absent',
        value: overview?.ownerAbsentOpenCount ?? 0,
        icon: AlertTriangle,
        hint: 'Open leads · exec not checked in',
      },
      {
        label: 'Confirmed',
        value: overview?.confirmed ?? 0,
        icon: CheckCircle2,
        hint: `${overview?.assigned ?? 0} claimed · ${overview?.lost ?? 0} lost`,
      },
    ],
    [overview],
  );

  const ownerAbsentOpen = overview?.ownerAbsentOpen ?? [];

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    void load();
  };

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await createConciergeLead({
        customerName: form.customerName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || undefined,
        preferredCity: form.preferredCity.trim() || undefined,
        preferredLocality: form.preferredLocality.trim() || undefined,
        preferredDate: form.preferredDate || undefined,
        dateFlexible: form.dateFlexible,
        guestCount: form.guestCount ? Number(form.guestCount) : undefined,
        budgetMin: form.budgetMin ? Number(form.budgetMin) : undefined,
        budgetMax: form.budgetMax ? Number(form.budgetMax) : undefined,
        source: form.source,
        eventType: form.eventType || undefined,
        specialRequirements: form.specialRequirements.trim() || undefined,
      });
      setForm(emptyForm);
      setShowForm(false);
      setPage(1);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create lead');
    } finally {
      setSaving(false);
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
              Concierge leads
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Create enquiries — executives claim from the shared pool, then only that owner can
              work the lead. Super Admin can reassign if needed.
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
            <Plus className="h-4 w-4" />
            {showForm ? 'Close form' : 'New lead'}
          </button>
        </div>

        <StaffSummaryCards cards={summaryCards} loading={loading && !overview} />

        {ownerAbsentOpen.length > 0 ? (
          <section className="overflow-hidden rounded-2xl border border-amber-200 bg-amber-50/60 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-amber-200/80 px-5 py-3.5">
              <div>
                <p className="flex items-center gap-2 text-sm font-semibold text-amber-950">
                  <AlertTriangle className="h-4 w-4 text-amber-700" />
                  Needs attention — owner absent
                </p>
                <p className="mt-0.5 text-xs text-amber-900/70">
                  Open leads (or pending follow-ups) where the assigned executive is not checked in
                  or inactive. Reassign from the lead page so work doesn’t stall.
                </p>
              </div>
              <span className="rounded-md bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">
                {ownerAbsentOpen.length} lead{ownerAbsentOpen.length === 1 ? '' : 's'}
              </span>
            </div>
            <ul className="divide-y divide-amber-100/80 bg-white/70">
              {ownerAbsentOpen.slice(0, 12).map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/concierge-leads/${row.id}`}
                      className="text-sm font-semibold text-slate-900 hover:text-blue-700 hover:underline"
                    >
                      {row.leadNumber} · {row.customerName}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Owner{' '}
                      <span className="font-medium text-slate-700">
                        {row.assignee.firstName} {row.assignee.lastName}
                      </span>
                      {row.assignee.employeeCode ? ` · ${row.assignee.employeeCode}` : ''}
                      {' · '}
                      {formatConciergeLabel(row.status)}
                      {row.overdueFollowUp
                        ? ' · Overdue follow-up'
                        : row.nextFollowUpDueAt
                          ? ` · Next FU ${new Date(row.nextFollowUpDueAt).toLocaleString('en-IN')}`
                          : ''}
                    </p>
                    <p className="mt-1 flex flex-wrap gap-1.5">
                      {row.reasons.map((reason) => (
                        <span
                          key={reason}
                          className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-900"
                        >
                          {reason}
                        </span>
                      ))}
                    </p>
                  </div>
                  <Link
                    to={`/concierge-leads/${row.id}`}
                    className="inline-flex h-9 shrink-0 items-center rounded-lg border border-amber-200 bg-white px-3 text-xs font-semibold text-amber-950 hover:bg-amber-50"
                  >
                    Review / reassign
                  </Link>
                </li>
              ))}
            </ul>
            {ownerAbsentOpen.length > 12 ? (
              <p className="border-t border-amber-100 px-5 py-2 text-xs text-amber-900/70">
                +{ownerAbsentOpen.length - 12} more — open a lead to reassign
              </p>
            ) : null}
          </section>
        ) : null}

        {showForm ? (
          <form onSubmit={(e) => void onCreate(e)} className="sa-card space-y-4 p-5">
            <h2 className="text-sm font-semibold text-slate-900">Create concierge lead</h2>
            <p className="text-xs text-slate-500">
              On create, every active Lead Executive gets a notification to claim this lead.
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className={labelClass}>Customer name</label>
                <input
                  required
                  className={inputClass}
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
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
                <label className={labelClass}>Email</label>
                <input
                  type="email"
                  className={inputClass}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Source</label>
                <select
                  className={inputClass}
                  value={form.source}
                  onChange={(e) =>
                    setForm({ ...form, source: e.target.value as ConciergeLeadSource })
                  }
                >
                  {CONCIERGE_SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {formatConciergeLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Preferred city</label>
                <input
                  className={inputClass}
                  value={form.preferredCity}
                  onChange={(e) => setForm({ ...form, preferredCity: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Locality</label>
                <input
                  className={inputClass}
                  value={form.preferredLocality}
                  onChange={(e) => setForm({ ...form, preferredLocality: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Event type</label>
                <select
                  className={inputClass}
                  value={form.eventType}
                  onChange={(e) => setForm({ ...form, eventType: e.target.value })}
                >
                  <option value="">Select…</option>
                  {CONCIERGE_EVENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {formatConciergeLabel(t)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Preferred date</label>
                <input
                  type="date"
                  className={inputClass}
                  value={form.preferredDate}
                  onChange={(e) => setForm({ ...form, preferredDate: e.target.value })}
                />
              </div>
              <label className="mt-7 flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300"
                  checked={form.dateFlexible}
                  onChange={(e) => setForm({ ...form, dateFlexible: e.target.checked })}
                />
                Date flexible
              </label>
              <div>
                <label className={labelClass}>Guest count</label>
                <input
                  type="number"
                  min={1}
                  className={inputClass}
                  value={form.guestCount}
                  onChange={(e) => setForm({ ...form, guestCount: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Budget min (₹)</label>
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  value={form.budgetMin}
                  onChange={(e) => setForm({ ...form, budgetMin: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Budget max (₹)</label>
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  value={form.budgetMax}
                  onChange={(e) => setForm({ ...form, budgetMax: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={labelClass}>Special requirements</label>
                <textarea
                  className="mt-1.5 min-h-[72px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                  value={form.specialRequirements}
                  onChange={(e) =>
                    setForm({ ...form, specialRequirements: e.target.value })
                  }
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
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Create & notify executives
              </button>
            </div>
          </form>
        ) : null}

        <form onSubmit={onSearch} className="sa-card flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-[180px] flex-1">
            <label className={labelClass}>Search</label>
            <div className="relative mt-1.5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className={`${inputClass} mt-0 pl-9`}
                placeholder="Name, phone, lead ID, city"
                value={filters.q}
                onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              />
            </div>
          </div>
          <div className="w-44">
            <label className={labelClass}>Status</label>
            <select
              className={inputClass}
              value={filters.status}
              onChange={(e) => {
                setPage(1);
                setFilters({ ...filters, status: e.target.value });
              }}
            >
              <option value="">All</option>
              {CONCIERGE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {formatConciergeLabel(s)}
                </option>
              ))}
            </select>
          </div>
          <label className="mb-2 flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={filters.unassigned}
              onChange={(e) => {
                setPage(1);
                setFilters({ ...filters, unassigned: e.target.checked });
              }}
            />
            Pool only
          </label>
          <button
            type="submit"
            className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Search
          </button>
        </form>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <section className="sa-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading leads…</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">
              No concierge leads yet. Create the first enquiry above.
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
              <table className="w-full min-w-[880px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Lead</th>
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">City / Event</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Claimed by</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-4">
                        <Link
                          to={`/concierge-leads/${row.id}`}
                          className="font-medium text-slate-900 hover:text-blue-700 hover:underline"
                        >
                          {row.leadNumber}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {formatConciergeLabel(row.source)} ·{' '}
                          {new Date(row.createdAt).toLocaleDateString('en-IN')}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        <p className="font-medium text-slate-800">{row.customerName}</p>
                        <p className="text-xs">{row.phone}</p>
                        <p
                          className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            row.phoneVerified
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-amber-50 text-amber-900'
                          }`}
                        >
                          {row.phoneVerified ? 'Verified' : 'Not verified'}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        <p>{row.preferredCity || '—'}</p>
                        <p className="text-xs text-slate-500">
                          {row.guestCount ? `${row.guestCount} guests` : '—'}
                          {row.budget != null
                            ? ` · ₹${Number(row.budget).toLocaleString('en-IN')}`
                            : ''}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {row.currentAssignee
                          ? `${row.currentAssignee.firstName} ${row.currentAssignee.lastName}`
                          : 'Available in pool'}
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
