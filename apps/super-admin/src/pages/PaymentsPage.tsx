import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { StatusBadge, TableFrame, TablePagination } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  createAdminRefund,
  fetchAdminPayments,
  formatMoney,
} from '@/lib/admin';

const FILTERS = [
  { label: 'All', value: 'ALL' },
  { label: 'Completed', value: 'COMPLETED' },
  { label: 'Pending', value: 'PENDING' },
] as const;

function refundedSum(payment: Record<string, unknown>) {
  const refunds = payment.refunds;
  if (!Array.isArray(refunds)) return 0;
  return refunds.reduce((sum, r) => {
    const row = r as Record<string, unknown>;
    return sum + Number(row?.amount ?? 0);
  }, 0);
}

function bookingLabel(payment: Record<string, unknown>) {
  const booking = payment.booking as Record<string, unknown> | undefined;
  if (!booking) return '—';
  const business = booking.business as Record<string, unknown> | undefined;
  const venue = booking.venue as Record<string, unknown> | undefined;
  const number = String(booking.bookingNumber ?? '—');
  const place = String(business?.businessName ?? venue?.name ?? '');
  return place ? `${number} · ${place}` : number;
}

const PAGE_SIZE = 10;

export function PaymentsPage() {
  const { user, logout } = useAuth();
  const [status, setStatus] = useState<(typeof FILTERS)[number]['value']>('ALL');
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refundAmounts, setRefundAmounts] = useState<Record<string, string>>({});
  const [refundReasons, setRefundReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = async (p = page) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminPayments({
        status: status === 'ALL' ? undefined : status,
        page: p,
        limit: PAGE_SIZE,
      });
      setItems(res.data);
      setTotal(res.meta?.total || 0);
      setPage(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load payments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const submitRefund = async (payment: Record<string, unknown>) => {
    const id = String(payment.id ?? '');
    if (!id) return;
    const amount = Number(refundAmounts[id] || 0);
    const reason = refundReasons[id]?.trim();
    setBusyId(id);
    setActionError(null);
    try {
      await createAdminRefund(id, amount, reason || undefined);
      setRefundAmounts((prev) => ({ ...prev, [id]: '' }));
      setRefundReasons((prev) => ({ ...prev, [id]: '' }));
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Refund failed');
    } finally {
      setBusyId(null);
    }
  };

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
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Payments</h1>
            <p className="mt-1 text-sm text-slate-500">
              Platform payments, commissions, and refunds.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatus(f.value)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                status === f.value
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {actionError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {actionError}
          </div>
        ) : null}

        <section className="sa-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading payments…</p>
          ) : error ? (
            <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">No payments found.</p>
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
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Payment</th>
                    <th className="px-5 py-3 font-semibold">Booking</th>
                    <th className="px-5 py-3 font-semibold">Amount</th>
                    <th className="px-5 py-3 font-semibold">Commission</th>
                    <th className="px-5 py-3 font-semibold">Refunded</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Refund</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((p) => {
                    const id = String(p.id ?? '');
                    const amount = Number(p.amount ?? 0);
                    const refunded = refundedSum(p);
                    const remaining = Math.max(0, amount - refunded);
                    const canRefund =
                      String(p.status) === 'COMPLETED' && remaining > 0;

                    return (
                      <tr key={id} className="align-top hover:bg-slate-50/80">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">
                            {String(p.paymentNumber ?? id)}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {p.createdAt
                              ? new Date(String(p.createdAt)).toLocaleString('en-IN')
                              : '—'}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{bookingLabel(p)}</td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {formatMoney(amount)}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {formatMoney(p.commissionAmount as string | number | null)}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{formatMoney(refunded)}</td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={String(p.status ?? 'UNKNOWN')} />
                        </td>
                        <td className="px-5 py-3.5">
                          {canRefund ? (
                            <div className="flex min-w-[220px] flex-col gap-2">
                              <input
                                type="number"
                                min={1}
                                max={remaining}
                                step="1"
                                placeholder={`Max ${remaining}`}
                                value={refundAmounts[id] ?? ''}
                                onChange={(e) =>
                                  setRefundAmounts((prev) => ({
                                    ...prev,
                                    [id]: e.target.value,
                                  }))
                                }
                                className="h-9 rounded-lg border border-slate-200 px-2 text-xs"
                              />
                              <input
                                type="text"
                                placeholder="Reason"
                                value={refundReasons[id] ?? ''}
                                onChange={(e) =>
                                  setRefundReasons((prev) => ({
                                    ...prev,
                                    [id]: e.target.value,
                                  }))
                                }
                                className="h-9 rounded-lg border border-slate-200 px-2 text-xs"
                              />
                              <button
                                type="button"
                                disabled={busyId === id || !Number(refundAmounts[id])}
                                onClick={() => void submitRefund(p)}
                                className="h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                              >
                                {busyId === id ? 'Refunding…' : 'Refund'}
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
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
