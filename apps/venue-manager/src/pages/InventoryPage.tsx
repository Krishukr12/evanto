import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Minus, Plus } from 'lucide-react';
import { TableFrame, TablePagination, useClientPagination } from '@venue-manager/ui';
import { CrmPageFrame } from '@/components/crm-page-frame';
import { formatSaasApiError } from '@/lib/saas-errors';
import { useVenue } from '@/lib/venue-context';
import { createOwnerInventory, fetchOwnerInventory, updateOwnerInventory } from '@/lib/owner';

export function InventoryPage() {
  const { venues, businessIdParam, selectedId, isAllVenues } = useVenue();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    businessId: '',
    name: '',
    category: 'Decor',
    quantity: '10',
    unit: 'pcs',
    reorderLevel: '5',
  });
  const { page, pageSize, total, pageItems, setPage } = useClientPagination(items, 10);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchOwnerInventory(businessIdParam));
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to load inventory'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessIdParam]);

  useEffect(() => {
    const preferred =
      (!isAllVenues && venues.find((b) => b.id === selectedId)?.id) || venues[0]?.id || '';
    if (preferred) setForm((f) => ({ ...f, businessId: preferred }));
  }, [selectedId, isAllVenues, venues]);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createOwnerInventory({
        businessId: form.businessId,
        name: form.name.trim(),
        category: form.category,
        quantity: Number(form.quantity) || 0,
        unit: form.unit,
        reorderLevel: Number(form.reorderLevel) || undefined,
      });
      setForm((f) => ({ ...f, name: '' }));
      await load();
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to add item'));
    } finally {
      setSaving(false);
    }
  };

  const adjustQty = async (id: string, next: number) => {
    const quantity = Math.max(0, next);
    setAdjustingId(id);
    setError(null);
    setItems((prev) =>
      prev.map((row) => (String(row.id) === id ? { ...row, quantity } : row)),
    );
    try {
      await updateOwnerInventory(id, { quantity });
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to update quantity'));
      await load();
    } finally {
      setAdjustingId(null);
    }
  };

  return (
    <CrmPageFrame
      eyebrow="Operations"
      title="Inventory"
      featureKey="module.inventory"
      subtitle="Stock items for events and venue operations."
      onRefresh={() => void load()}
    >
      <form onSubmit={(e) => void onCreate(e)} className="ws-card grid gap-3 p-5 sm:grid-cols-6">
        <select
          required
          value={form.businessId}
          onChange={(e) => setForm({ ...form, businessId: e.target.value })}
          className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
        >
          <option value="">Business</option>
          {venues.map((b) => (
            <option key={b.id} value={b.id}>
              {b.businessName}
            </option>
          ))}
        </select>
        <input
          required
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Item name"
          className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm sm:col-span-2"
        />
        <input
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
          placeholder="Category"
          className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
        />
        <input
          type="number"
          value={form.quantity}
          onChange={(e) => setForm({ ...form, quantity: e.target.value })}
          placeholder="Qty"
          className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
        />
        <button
          type="submit"
          disabled={saving || !form.businessId}
          className="ws-btn-primary disabled:opacity-50"
        >
          {saving ? 'Adding…' : 'Add item'}
        </button>
      </form>

      <section className="ws-card overflow-hidden">
        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">Loading inventory…</p>
        ) : error ? (
          <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
        ) : items.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">No inventory items yet.</p>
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
                  <th className="px-5 py-3 font-semibold">Item</th>
                  <th className="px-5 py-3 font-semibold">Venue</th>
                  <th className="px-5 py-3 font-semibold">Category</th>
                  <th className="px-5 py-3 font-semibold">Reorder at</th>
                  <th className="px-5 py-3 font-semibold">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageItems.map((item) => {
                  const id = String(item.id);
                  const qty = Number(item.quantity || 0);
                  const unit = String(item.unit || 'pcs');
                  const reorder = item.reorderLevel != null ? Number(item.reorderLevel) : null;
                  const low = reorder != null && qty <= reorder;
                  const busy = adjustingId === id;
                  const biz = item.business as { businessName?: string } | undefined;

                  return (
                    <tr key={id} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3.5 font-semibold text-[hsl(var(--ws-ink))]">
                        {String(item.name)}
                        {low ? (
                          <span className="ml-2 inline-flex rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                            Low stock
                          </span>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{biz?.businessName || '—'}</td>
                      <td className="px-5 py-3.5 text-slate-600">{String(item.category)}</td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {reorder != null ? `${reorder} ${unit}` : '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="grid h-9 w-[132px] grid-cols-[32px_1fr_32px] items-center overflow-hidden rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white">
                            <button
                              type="button"
                              aria-label={`Decrease ${String(item.name)}`}
                              disabled={busy || qty <= 0}
                              onClick={() => void adjustQty(id, qty - 1)}
                              className="flex h-9 w-8 items-center justify-center border-r border-[hsl(var(--ws-surface-muted))] text-[hsl(var(--ws-secondary))] transition hover:bg-[hsl(var(--ws-canvas))] disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <Minus className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
                            </button>
                            <div className="flex h-9 min-w-0 items-center justify-center px-1">
                              {busy ? (
                                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[hsl(var(--ws-secondary))]" />
                              ) : (
                                <span className="max-w-full truncate text-center text-sm font-semibold tabular-nums text-[hsl(var(--ws-ink))]">
                                  {qty}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              aria-label={`Increase ${String(item.name)}`}
                              disabled={busy}
                              onClick={() => void adjustQty(id, qty + 1)}
                              className="flex h-9 w-8 items-center justify-center border-l border-[hsl(var(--ws-surface-muted))] text-[hsl(var(--ws-primary))] transition hover:bg-[hsl(var(--ws-mist)/0.35)] disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
                            </button>
                          </div>
                          <span className="shrink-0 text-xs text-[hsl(var(--ws-ink-muted))]">
                            {unit}
                          </span>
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
    </CrmPageFrame>
  );
}
