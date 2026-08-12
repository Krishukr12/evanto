import { useEffect, useState } from 'react';
import { CrmPageFrame } from '@/components/crm-page-frame';
import { useVenue } from '@/lib/venue-context';
import { fetchOwnerSettingsBusinesses, updateOwnerBusiness } from '@/lib/owner';

export function SettingsPage() {
  const { businessIdParam, setSelectedId: setVenueScope } = useVenue();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    primaryContactName: '',
    primaryContactPhone: '',
    gstNumber: '',
    panNumber: '',
    bankAccountName: '',
    bankAccountNumber: '',
    bankIfsc: '',
    cancellationPolicy: '',
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchOwnerSettingsBusinesses();
      setItems(list);
      const preferred =
        (businessIdParam && list.find((i) => String(i.id) === businessIdParam)) || list[0];
      if (preferred) {
        setSelectedId(String(preferred.id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (businessIdParam && items.some((i) => String(i.id) === businessIdParam)) {
      setSelectedId(businessIdParam);
    }
  }, [businessIdParam, items]);

  useEffect(() => {
    const row = items.find((i) => String(i.id) === selectedId);
    if (!row) return;
    setForm({
      primaryContactName: String(row.primaryContactName || ''),
      primaryContactPhone: String(row.primaryContactPhone || ''),
      gstNumber: String(row.gstNumber || ''),
      panNumber: String(row.panNumber || ''),
      bankAccountName: String(row.bankAccountName || ''),
      bankAccountNumber: String(row.bankAccountNumber || ''),
      bankIfsc: String(row.bankIfsc || ''),
      cancellationPolicy: String(row.cancellationPolicy || ''),
    });
  }, [selectedId, items]);

  const onSave = async () => {
    if (!selectedId) return;
    setSaving(true);
    setError(null);
    try {
      await updateOwnerBusiness(selectedId, form);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <CrmPageFrame
      eyebrow="Settings"
      title="Business settings"
      subtitle="Contacts, tax IDs, bank details, and cancellation policy."
      onRefresh={() => void load()}
    >
      {loading ? (
        <p className="ws-card px-6 py-12 text-center text-sm text-slate-500">Loading…</p>
      ) : items.length === 0 ? (
        <p className="ws-card px-6 py-12 text-center text-sm text-slate-500">No businesses yet.</p>
      ) : (
        <div className="space-y-4">
          <select
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setVenueScope(e.target.value);
            }}
            className="h-10 rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
          >
            {items.map((b) => (
              <option key={String(b.id)} value={String(b.id)}>
                {String(b.businessName)} ({String(b.status)})
              </option>
            ))}
          </select>

          {error ? <p className="text-sm text-red-600">{error}</p> : null}

          <div className="ws-card grid gap-3 p-5 sm:grid-cols-2">
            {(
              [
                ['primaryContactName', 'Primary contact name'],
                ['primaryContactPhone', 'Primary contact phone'],
                ['gstNumber', 'GST number'],
                ['panNumber', 'PAN number'],
                ['bankAccountName', 'Bank account name'],
                ['bankAccountNumber', 'Bank account number'],
                ['bankIfsc', 'IFSC'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="block text-sm">
                <span className="mb-1.5 block font-medium text-slate-700">{label}</span>
                <input
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className="h-10 w-full rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 text-sm"
                />
              </label>
            ))}
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1.5 block font-medium text-slate-700">Cancellation policy</span>
              <textarea
                value={form.cancellationPolicy}
                onChange={(e) => setForm({ ...form, cancellationPolicy: e.target.value })}
                rows={4}
                className="w-full rounded-xl border border-[hsl(var(--ws-surface-muted))] px-3 py-2 text-sm"
              />
            </label>
            <button
              type="button"
              disabled={saving}
              onClick={() => void onSave()}
              className="ws-btn-primary sm:col-span-2 disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save settings'}
            </button>
          </div>
        </div>
      )}
    </CrmPageFrame>
  );
}
