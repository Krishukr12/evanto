import { useEffect, useState } from 'react';
import { TableFrame, TablePagination, useClientPagination } from '@venue-manager/ui';
import { CrmPageFrame } from '@/components/crm-page-frame';
import { formatSaasApiError } from '@/lib/saas-errors';
import { useVenue } from '@/lib/venue-context';
import { fetchOwnerCustomers, formatMoney } from '@/lib/owner';

export function CustomersPage() {
  const { businessIdParam } = useVenue();
  const [items, setItems] = useState<
    Array<{
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      phone: string | null;
      bookingCount: number;
      totalSpent: number;
      lastEventDate: string | null;
    }>
  >([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { page, pageSize, total, pageItems, setPage } = useClientPagination(items, 10);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchOwnerCustomers(q.trim() || undefined, businessIdParam));
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to load customers'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessIdParam]);

  return (
    <CrmPageFrame
      eyebrow="CRM"
      title="Customers"
      featureKey="module.crm"
      subtitle="Customers who booked your businesses."
      onRefresh={() => void load()}
      actions={
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void load();
          }}
          className="flex gap-2"
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email, phone"
            className="h-10 w-56 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
          />
          <button type="submit" className="ws-btn-primary">
            Search
          </button>
        </form>
      }
    >
      <section className="ws-card overflow-hidden">
        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">Loading customers…</p>
        ) : error ? (
          <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
        ) : items.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">No customers yet.</p>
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
                    <th className="px-5 py-3 font-semibold">Customer</th>
                    <th className="px-5 py-3 font-semibold">Contact</th>
                    <th className="px-5 py-3 font-semibold">Bookings</th>
                    <th className="px-5 py-3 font-semibold">Spent</th>
                    <th className="px-5 py-3 font-semibold">Last event</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageItems.map((c) => (
                    <tr key={c.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {c.firstName} {c.lastName}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {c.email}
                        {c.phone ? <span className="block text-xs">{c.phone}</span> : null}
                      </td>
                      <td className="px-5 py-3.5 tabular-nums">{c.bookingCount}</td>
                      <td className="px-5 py-3.5 tabular-nums font-medium text-slate-900">
                        {formatMoney(c.totalSpent)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {c.lastEventDate
                          ? new Date(c.lastEventDate).toLocaleDateString('en-IN')
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
          </TableFrame>
        )}
      </section>
    </CrmPageFrame>
  );
}
