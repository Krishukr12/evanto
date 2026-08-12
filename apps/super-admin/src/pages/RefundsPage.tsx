import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { StatusBadge, TableFrame, TablePagination } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import { fetchAdminRefunds, formatMoney } from '@/lib/admin';

const PAGE_SIZE = 10;

export function RefundsPage() {
  const { user, logout } = useAuth();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (p = page) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminRefunds({ page: p, limit: PAGE_SIZE });
      setItems(res.data);
      setTotal(res.meta?.total || 0);
      setPage(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load refunds');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
              Finance
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Refunds</h1>
            <p className="mt-1 text-sm text-slate-500">Processed refunds across the platform.</p>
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

        <section className="sa-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading refunds…</p>
          ) : error ? (
            <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">No refunds yet.</p>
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
                    <th className="px-5 py-3 font-semibold">Refund</th>
                    <th className="px-5 py-3 font-semibold">Payment</th>
                    <th className="px-5 py-3 font-semibold">Booking</th>
                    <th className="px-5 py-3 font-semibold">Amount</th>
                    <th className="px-5 py-3 font-semibold">Reason</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((r) => {
                    const payment = r.payment as Record<string, unknown> | undefined;
                    const booking = r.booking as Record<string, unknown> | undefined;
                    const customer = booking?.customer as Record<string, unknown> | undefined;
                    const business = booking?.business as Record<string, unknown> | undefined;
                    return (
                      <tr key={String(r.id)} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">
                            {String(r.refundNumber ?? r.id)}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {r.processedAt
                              ? new Date(String(r.processedAt)).toLocaleString('en-IN')
                              : r.createdAt
                                ? new Date(String(r.createdAt)).toLocaleString('en-IN')
                                : '—'}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {String(payment?.paymentNumber ?? '—')}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          <p>{String(booking?.bookingNumber ?? '—')}</p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {customer
                              ? `${String(customer.firstName ?? '')} ${String(customer.lastName ?? '')}`.trim()
                              : '—'}
                            {business?.businessName
                              ? ` · ${String(business.businessName)}`
                              : ''}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 font-semibold tabular-nums text-slate-900">
                          {formatMoney(r.amount as string | number | null)}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {String(r.reason ?? '—')}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={String(r.status ?? 'UNKNOWN')} />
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
