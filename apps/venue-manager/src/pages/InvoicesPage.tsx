import { useEffect, useState } from 'react';
import { StatusBadge, TableFrame, TablePagination, useClientPagination } from '@venue-manager/ui';
import { CrmPageFrame } from '@/components/crm-page-frame';
import { formatSaasApiError } from '@/lib/saas-errors';
import { useVenue } from '@/lib/venue-context';
import { fetchOwnerInvoices, formatMoney } from '@/lib/owner';

export function InvoicesPage() {
  const { businessIdParam } = useVenue();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { page, pageSize, total, pageItems, setPage } = useClientPagination(items, 10);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchOwnerInvoices(status || undefined, businessIdParam));
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to load invoices'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, businessIdParam]);

  return (
    <CrmPageFrame
      eyebrow="Finance"
      title="Invoices"
      featureKey="module.invoices"
      subtitle="Invoices generated when you approve bookings."
      onRefresh={() => void load()}
      actions={
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
        >
          <option value="">All statuses</option>
          {['DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      }
    >
      <section className="ws-card overflow-hidden">
        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">Loading invoices…</p>
        ) : error ? (
          <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
        ) : items.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">No invoices yet.</p>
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
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Invoice</th>
                    <th className="px-5 py-3 font-semibold">Venue</th>
                    <th className="px-5 py-3 font-semibold">Booking</th>
                    <th className="px-5 py-3 font-semibold">Customer</th>
                    <th className="px-5 py-3 font-semibold">Total</th>
                    <th className="px-5 py-3 font-semibold">Due</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageItems.map((inv) => {
                    const booking = inv.booking as {
                      bookingNumber?: string;
                      customer?: { firstName?: string; lastName?: string };
                      business?: { businessName?: string };
                    };
                    return (
                      <tr key={String(inv.id)} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-5 py-3.5 font-semibold">{String(inv.invoiceNumber)}</td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {booking?.business?.businessName || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {booking?.bookingNumber || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {booking?.customer
                            ? `${booking.customer.firstName} ${booking.customer.lastName}`
                            : '—'}
                        </td>
                        <td className="px-5 py-3.5 tabular-nums">
                          {formatMoney(inv.totalAmount as string | number)}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {inv.dueDate
                            ? new Date(String(inv.dueDate)).toLocaleDateString('en-IN')
                            : '—'}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={String(inv.status)} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
          </TableFrame>
        )}
      </section>
    </CrmPageFrame>
  );
}
