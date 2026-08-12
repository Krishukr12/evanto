import { useEffect, useState, type FormEvent } from 'react';
import { StatusBadge, TableFrame, TablePagination, useClientPagination } from '@venue-manager/ui';
import { CrmPageFrame } from '@/components/crm-page-frame';
import { formatSaasApiError } from '@/lib/saas-errors';
import { useVenue } from '@/lib/venue-context';
import { createOwnerTask, fetchOwnerTasks, updateOwnerTask } from '@/lib/owner';

export function TasksPage() {
  const { venues, businessIdParam, selectedId, isAllVenues } = useVenue();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [taskBusinessId, setTaskBusinessId] = useState('');
  const [saving, setSaving] = useState(false);
  const { page, pageSize, total, pageItems, setPage } = useClientPagination(items, 10);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchOwnerTasks(undefined, businessIdParam));
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to load tasks'));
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
    if (preferred) setTaskBusinessId(preferred);
  }, [selectedId, isAllVenues, venues]);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createOwnerTask({
        title: title.trim(),
        priority,
        ...(taskBusinessId ? { businessId: taskBusinessId } : {}),
      });
      setTitle('');
      await load();
    } catch (err) {
      setError(formatSaasApiError(err, 'Failed to create task'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <CrmPageFrame
      eyebrow="Operations"
      title="Tasks"
      featureKey="module.crm"
      subtitle="Follow-ups and operational to-dos for your team."
      onRefresh={() => void load()}
    >
      <form onSubmit={(e) => void onCreate(e)} className="ws-card grid gap-3 p-5 sm:grid-cols-4">
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Task title"
          className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm sm:col-span-2"
        />
        <select
          value={taskBusinessId}
          onChange={(e) => setTaskBusinessId(e.target.value)}
          className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
          required
        >
          <option value="">Venue</option>
          {venues.map((b) => (
            <option key={b.id} value={b.id}>
              {b.businessName}
            </option>
          ))}
        </select>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
        >
          {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={saving || !taskBusinessId}
          className="ws-btn-primary disabled:opacity-50 sm:col-span-4"
        >
          {saving ? 'Adding…' : 'Add task'}
        </button>
      </form>

      <section className="ws-card overflow-hidden">
        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">Loading tasks…</p>
        ) : error ? (
          <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
        ) : items.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">No tasks yet.</p>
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
            <div className="divide-y divide-slate-100">
              {pageItems.map((t) => (
                <div
                  key={String(t.id)}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{String(t.title)}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {(t.business as { businessName?: string } | undefined)?.businessName
                        ? `${String((t.business as { businessName?: string }).businessName)} · `
                        : ''}
                      Priority {String(t.priority)}
                      {t.dueAt
                        ? ` · Due ${new Date(String(t.dueAt)).toLocaleDateString('en-IN')}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={String(t.status)} />
                    {t.status !== 'COMPLETED' ? (
                      <button
                        type="button"
                        className="text-xs font-semibold text-[hsl(var(--ws-primary))] hover:underline"
                        onClick={() =>
                          void updateOwnerTask(String(t.id), { status: 'COMPLETED' }).then(load)
                        }
                      >
                        Complete
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </TableFrame>
        )}
      </section>
    </CrmPageFrame>
  );
}
