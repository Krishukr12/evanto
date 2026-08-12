import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Hand, Loader2, Search } from 'lucide-react';
import { StatusBadge, TableFrame, TablePagination } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  CONCIERGE_STATUSES,
  claimConciergeLead,
  fetchMyConciergeLeads,
  formatConciergeLabel,
  updateMyConciergeLeadStatus,
  type ConciergeLead,
  type ConciergeLeadStatus,
} from '@/lib/concierge-leads';

const inputClass =
  'mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100';
const labelClass = 'text-xs font-semibold uppercase tracking-[0.12em] text-slate-500';

export function LeadPortalLeadsPage() {
  const { user, logout } = useAuth();
  const [items, setItems] = useState<ConciergeLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 25;
  const [filters, setFilters] = useState({ q: '', status: '' });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyConciergeLeads({
        q: filters.q || undefined,
        status: filters.status || undefined,
        page,
        pageSize,
      });
      setItems(data.items);
      setTotal(data.pagination.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load leads');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filters.status]);

  if (!user) return null;
  const chrome = workspaceTitleForRole(String(user.role));

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    void load();
  };

  const onClaim = async (id: string) => {
    setActingId(id);
    setError(null);
    try {
      await claimConciergeLead(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to claim lead');
    } finally {
      setActingId(null);
    }
  };

  const onStatus = async (id: string, status: ConciergeLeadStatus) => {
    setActingId(id);
    setError(null);
    try {
      await updateMyConciergeLeadStatus(id, { status });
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
            <Link
              to="/lead-portal"
              className="text-xs font-semibold uppercase tracking-[0.12em] text-blue-600 hover:underline"
            >
              ← Dashboard
            </Link>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              My leads
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Claim available leads from the pool, then update status as you progress the booking.
            </p>
          </div>
        </div>

        <form onSubmit={onSearch} className="sa-card flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-[200px] flex-1">
            <label className={labelClass}>Search</label>
            <div className="relative mt-1.5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className={`${inputClass} mt-0 pl-9`}
                placeholder="Customer, phone, lead ID"
                value={filters.q}
                onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              />
            </div>
          </div>
          <div className="w-48">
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
              No leads in your queue or the shared pool right now.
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
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Lead</th>
                    <th className="px-5 py-3 font-medium">Customer</th>
                    <th className="px-5 py-3 font-medium">Requirement</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((row) => {
                    const busy = actingId === row.id;
                    const isMine = row.currentAssigneeId === user.id;
                    const inPool = !row.currentAssigneeId;
                    return (
                      <tr key={row.id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-4">
                          <Link
                            to={`/lead-portal/leads/${row.id}`}
                            className="font-medium text-slate-900 hover:text-blue-700 hover:underline"
                          >
                            {row.leadNumber}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {formatConciergeLabel(row.source)}
                            {inPool ? ' · Available' : isMine ? ' · Yours' : ''}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-slate-600">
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
                        <td className="px-5 py-4 text-slate-600">
                          <p>{row.preferredCity || '—'}</p>
                          <p className="text-xs text-slate-500">
                            {row.preferredDate
                              ? new Date(row.preferredDate).toLocaleDateString('en-IN')
                              : 'Date TBD'}
                            {row.guestCount ? ` · ${row.guestCount} guests` : ''}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={row.status} />
                        </td>
                        <td className="px-5 py-4">
                          {inPool ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void onClaim(row.id)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60"
                            >
                              {busy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Hand className="h-3.5 w-3.5" />
                              )}
                              Claim
                            </button>
                          ) : isMine ? (
                            <div className="flex items-center gap-2">
                              <select
                                className="h-9 max-w-[180px] rounded-lg border border-slate-200 bg-white px-2 text-xs"
                                value={row.status}
                                disabled={busy}
                                onChange={(e) =>
                                  void onStatus(row.id, e.target.value as ConciergeLeadStatus)
                                }
                              >
                                {CONCIERGE_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {formatConciergeLabel(s)}
                                  </option>
                                ))}
                              </select>
                              {busy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Claimed by another</span>
                          )}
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
