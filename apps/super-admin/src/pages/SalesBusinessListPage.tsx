import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, RefreshCw } from 'lucide-react';
import { StatusBadge, TableFrame, TablePagination, useClientPagination } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  fetchSalesBusinesses,
  formatBusinessType,
  formatMoney,
  type BusinessListItem,
} from '@/lib/business';

type Mode = 'drafts' | 'submitted' | 'all';

const MODE_META: Record<
  Mode,
  { title: string; subtitle: string; empty: string }
> = {
  drafts: {
    title: 'My drafts',
    subtitle: 'Unfinished onboarding and venues with changes requested — tap Continue to resume.',
    empty: 'No drafts yet. Create a business to start onboarding.',
  },
  submitted: {
    title: 'Submitted businesses',
    subtitle: 'Awaiting Super Admin verification.',
    empty: 'No pending submissions. Create a business to start the approval flow.',
  },
  all: {
    title: 'My businesses',
    subtitle: 'All businesses you have onboarded.',
    empty: 'No businesses yet.',
  },
};

function draftHref(b: BusinessListItem) {
  if (b.status === 'DRAFT' || b.status === 'CHANGES_REQUESTED') {
    return `/sales/venues/${b.id}/edit`;
  }
  return `/sales/businesses/${b.id}`;
}

export function SalesBusinessListPage({ mode }: { mode: Mode }) {
  const { user, logout } = useAuth();
  const meta = MODE_META[mode];
  const [items, setItems] = useState<BusinessListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { page, pageSize, total, pageItems, setPage } = useClientPagination(items);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      if (mode === 'drafts') {
        const [drafts, changes] = await Promise.all([
          fetchSalesBusinesses('DRAFT'),
          fetchSalesBusinesses('CHANGES_REQUESTED'),
        ]);
        const merged = [...drafts, ...changes].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
        setItems(merged);
      } else if (mode === 'submitted') {
        setItems(await fetchSalesBusinesses('PENDING_VERIFICATION'));
      } else {
        setItems(await fetchSalesBusinesses());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load businesses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [mode]);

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
            <Link
              to="/sales"
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Sales dashboard
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{meta.title}</h1>
            <p className="mt-1 text-sm text-slate-500">{meta.subtitle}</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
            <Link
              to="/sales/venues/new"
              className="inline-flex h-10 items-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Create Business
            </Link>
          </div>
        </div>

        <section className="sa-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading…</p>
          ) : error ? (
            <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">{meta.empty}</p>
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
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Business</th>
                    <th className="px-5 py-3 font-semibold">Type</th>
                    <th className="px-5 py-3 font-semibold">City</th>
                    <th className="px-5 py-3 font-semibold">Price</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageItems.map((b) => {
                    const href = draftHref(b);
                    const isEditable =
                      b.status === 'DRAFT' || b.status === 'CHANGES_REQUESTED';
                    return (
                      <tr key={b.id} className="hover:bg-slate-50/80">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">{b.businessName}</p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {new Date(b.createdAt).toLocaleDateString('en-IN')}
                          </p>
                          {b.status === 'CHANGES_REQUESTED' && b.changeRequestNotes ? (
                            <p className="mt-1 line-clamp-2 text-xs text-amber-800">
                              {b.changeRequestNotes}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {formatBusinessType(String(b.type))}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {b.city}, {b.state}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{formatMoney(b.basePrice)}</td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={String(b.status)} />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Link
                            to={href}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                          >
                            {isEditable ? 'Continue' : 'View'}
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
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
