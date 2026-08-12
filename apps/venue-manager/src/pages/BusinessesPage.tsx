import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Building2, Plus, RefreshCw } from 'lucide-react';
import { StatusBadge, TableFrame, TablePagination, useClientPagination } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { venueManagerNavGroups } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { useVenue } from '@/lib/venue-context';
import { useEntitlements } from '@/lib/entitlement-context';
import {
  fetchOwnerBusinesses,
  formatMoney,
  type OwnerBusinessListItem,
} from '@/lib/owner';

export function BusinessesPage() {
  const { user, logout } = useAuth();
  const { selectedId, setSelectedId, refreshVenues } = useVenue();
  const { getUsage, canConsume, isUsableSubscription, planName, loading: entitlementsLoading } =
    useEntitlements();
  const [items, setItems] = useState<OwnerBusinessListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { page, pageSize, total, pageItems, setPage } = useClientPagination(items, 10);

  const venueUsage = getUsage('venues.max');
  const canAdd =
    !entitlementsLoading && isUsableSubscription && canConsume('venues.max');
  const quotaLabel = (() => {
    if (!venueUsage) return null;
    if (venueUsage.unlimited) return 'Unlimited venues on your plan';
    if (venueUsage.limit == null) return null;
    return `${venueUsage.used ?? 0} of ${venueUsage.limit} venues used${
      planName ? ` · ${planName}` : ''
    }`;
  })();

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchOwnerBusinesses();
      setItems(list);
      await refreshVenues();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load businesses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!user) return null;

  return (
    <AppWorkspaceShell
      title="Evanto"
      tagline="Venue CRM workspace"
      brandIcon={<Building2 className="h-5 w-5 text-white" />}
      navGroups={venueManagerNavGroups}
      userName={`${user.firstName} ${user.lastName}`}
      userEmail={user.email}
      userInitials={`${user.firstName[0]}${user.lastName[0]}`}
      onLogout={logout}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="ws-eyebrow">Businesses</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[hsl(var(--ws-ink))]">
              My venues
            </h1>
            <p className="mt-1 text-sm text-[hsl(var(--ws-ink-muted))]">
              Add new properties from CRM — Super Admin must approve before they go live.
            </p>
            {quotaLabel ? (
              <p className="mt-2 text-xs font-medium text-slate-600">{quotaLabel}</p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 text-sm font-medium text-[hsl(var(--ws-ink))] hover:bg-[hsl(var(--ws-canvas))]"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
            {canAdd ? (
              <Link
                to="/businesses/new"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[hsl(var(--ws-primary))] px-4 text-sm font-semibold text-white hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                Add venue
              </Link>
            ) : (
              <Link
                to="/subscription/plans"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 text-sm font-semibold text-amber-900 hover:bg-amber-100"
              >
                Upgrade to add venue
              </Link>
            )}
          </div>
        </div>

        {!entitlementsLoading && !canAdd ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {!isUsableSubscription ? (
              <>
                Choose a plan to unlock venue slots.{' '}
                <Link to="/subscription/plans" className="font-semibold underline">
                  View plans
                </Link>
              </>
            ) : (
              <>
                You’ve used all venue slots on your current plan.{' '}
                <Link to="/subscription/plans" className="font-semibold underline">
                  Upgrade
                </Link>{' '}
                to submit another venue for approval.
              </>
            )}
          </div>
        ) : null}

        <section className="ws-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading businesses…</p>
          ) : error ? (
            <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
          ) : items.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-slate-500">
                No venues yet. Submit one from CRM — it will appear here as pending until Super
                Admin approves.
              </p>
              {canAdd ? (
                <Link
                  to="/businesses/new"
                  className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[hsl(var(--ws-primary))] px-4 text-sm font-semibold text-white"
                >
                  <Plus className="h-4 w-4" />
                  Add your first venue
                </Link>
              ) : null}
            </div>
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
                    <th className="px-5 py-3 font-semibold">Venue</th>
                    <th className="px-5 py-3 font-semibold">City</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Base price</th>
                    <th className="px-5 py-3 font-semibold" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageItems.map((b) => {
                    const active = selectedId === b.id;
                    const pending = ['PENDING_VERIFICATION', 'CHANGES_REQUESTED'].includes(
                      String(b.status),
                    );
                    return (
                      <tr
                        key={b.id}
                        className={
                          active ? 'bg-[hsl(var(--ws-mist)/0.25)]' : 'hover:bg-slate-50/60'
                        }
                      >
                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-900">
                            {b.businessName}
                            {active ? (
                              <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-[hsl(var(--ws-secondary))]">
                                Working in
                              </span>
                            ) : null}
                          </p>
                          <p className="text-xs text-slate-500">{b.type}</p>
                          {pending ? (
                            <p className="mt-1 text-[11px] font-medium text-amber-700">
                              Awaiting platform review
                            </p>
                          ) : null}
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {b.city}, {b.state}
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={b.status} />
                        </td>
                        <td className="px-5 py-4 text-slate-700">{formatMoney(b.basePrice)}</td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex justify-end gap-2">
                            {!active && b.status === 'APPROVED' ? (
                              <button
                                type="button"
                                onClick={() => setSelectedId(b.id)}
                                className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-white"
                              >
                                Work in this venue
                              </button>
                            ) : null}
                            <Link
                              to={`/businesses/${b.id}`}
                              className="inline-flex h-9 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800"
                            >
                              {pending ? 'View' : 'Manage'}
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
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
