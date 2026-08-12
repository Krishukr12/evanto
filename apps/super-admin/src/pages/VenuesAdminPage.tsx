import { useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { StatusBadge, TableFrame, TablePagination } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { fetchAdminVenues } from '@/lib/admin';

const PAGE_SIZE = 10;

export function VenuesAdminPage() {
  const { user, logout } = useAuth();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (p = page, search = query) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminVenues({
        q: search || undefined,
        page: p,
        limit: PAGE_SIZE,
      });
      setItems(res.data);
      setTotal(res.meta?.total || 0);
      setPage(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load venues');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(1, query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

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
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">
              Operations
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Venues</h1>
            <p className="mt-1 text-sm text-slate-500">Browse published and onboarded venues.</p>
          </div>
          <button
            type="button"
            onClick={() => void load(page)}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>

        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(q.trim());
          }}
        >
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search venue name or slug…"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-blue-300"
            />
          </div>
          <button
            type="submit"
            className="h-10 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Search
          </button>
        </form>

        <section className="sa-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading venues…</p>
          ) : error ? (
            <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">No venues found.</p>
          ) : (
            <TableFrame
              footer={
                <TablePagination
                  page={page}
                  pageSize={PAGE_SIZE}
                  total={total}
                  onPageChange={(p) => void load(p)}
                />
              }
            >
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Venue</th>
                    <th className="px-5 py-3 font-semibold">City</th>
                    <th className="px-5 py-3 font-semibold">Owner</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((v) => {
                    const city = v.city as Record<string, unknown> | undefined;
                    const owner = v.owner as Record<string, unknown> | undefined;
                    return (
                      <tr key={String(v.id)} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">{String(v.name ?? '—')}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{String(v.slug ?? '')}</p>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {city
                            ? `${String(city.name ?? '')}${city.state ? `, ${String(city.state)}` : ''}`
                            : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {owner
                            ? `${String(owner.firstName ?? '')} ${String(owner.lastName ?? '')}`.trim()
                            : '—'}
                          {owner?.email ? (
                            <p className="mt-0.5 text-xs text-slate-500">{String(owner.email)}</p>
                          ) : null}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={String(v.status ?? 'UNKNOWN')} />
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {v.createdAt
                            ? new Date(String(v.createdAt)).toLocaleDateString('en-IN')
                            : '—'}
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
