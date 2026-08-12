import { useEffect, useState, type FormEvent } from 'react';
import { StatusBadge } from '@venue-manager/ui';
import { SaasPageChrome } from '@/components/saas-page-chrome';
import { createSaasFeature, fetchSaasFeatures, updateSaasFeature } from '@/lib/saas';

export function SaasFeaturesPage() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState<'BOOLEAN' | 'LIMIT' | 'QUOTA'>('BOOLEAN');
  const [resetPeriod, setResetPeriod] = useState<'NEVER' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY'>(
    'NEVER',
  );
  const [category, setCategory] = useState('modules');

  const load = async () => {
    setError(null);
    try {
      setItems(await fetchSaasFeatures());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load features');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const onCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await createSaasFeature({
        key: key.trim(),
        name: name.trim(),
        type,
        resetPeriod,
        category,
        isActive: true,
      });
      setKey('');
      setName('');
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (feature: Record<string, unknown>) => {
    try {
      await updateSaasFeature(String(feature.id), { isActive: !Boolean(feature.isActive) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    }
  };

  return (
    <SaasPageChrome
      title="Features"
      subtitle="Global entitlement catalog. Plans reference these keys — no hardcoding in app code."
      onRefresh={() => void load()}
      activePath="/saas/features"
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <form onSubmit={(e) => void onCreate(e)} className="sa-card grid gap-3 p-5 md:grid-cols-3">
        <input
          className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
          placeholder="key (e.g. module.xyz)"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          required
        />
        <input
          className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
          placeholder="Display name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <select
          className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
          value={type}
          onChange={(e) => setType(e.target.value as typeof type)}
        >
          <option value="BOOLEAN">BOOLEAN</option>
          <option value="LIMIT">LIMIT</option>
          <option value="QUOTA">QUOTA</option>
        </select>
        <select
          className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
          value={resetPeriod}
          onChange={(e) => setResetPeriod(e.target.value as typeof resetPeriod)}
        >
          <option value="NEVER">NEVER</option>
          <option value="MONTHLY">MONTHLY</option>
          <option value="QUARTERLY">QUARTERLY</option>
          <option value="YEARLY">YEARLY</option>
        </select>
        <input
          className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
          placeholder="category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        />
        <button
          type="submit"
          disabled={saving}
          className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Add feature'}
        </button>
        {formError ? <p className="md:col-span-3 text-sm text-rose-600">{formError}</p> : null}
      </form>

      <div className="sa-card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Key</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Reset</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {items.map((f) => (
              <tr key={String(f.id)} className="border-t border-slate-100">
                <td className="px-4 py-3 font-mono text-xs text-slate-800">{String(f.key)}</td>
                <td className="px-4 py-3">{String(f.name)}</td>
                <td className="px-4 py-3">{String(f.type)}</td>
                <td className="px-4 py-3">{String(f.resetPeriod)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={f.isActive ? 'ACTIVE' : 'INACTIVE'} />
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => void toggle(f)}
                    className="text-xs font-medium text-emerald-700"
                  >
                    {f.isActive ? 'Disable' : 'Enable'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SaasPageChrome>
  );
}
