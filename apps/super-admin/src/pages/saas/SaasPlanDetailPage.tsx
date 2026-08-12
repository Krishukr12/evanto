import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { StatusBadge } from '@venue-manager/ui';
import { SaasPageChrome } from '@/components/saas-page-chrome';
import {
  activateSaasPlanVersion,
  createSaasPlanVersion,
  fetchSaasFeatures,
  fetchSaasPlan,
  fetchSaasPlanVersion,
  formatInr,
  retireSaasPlanVersion,
  setSaasPlanVersionFeatures,
  updateSaasPlan,
} from '@/lib/saas';

type EntitlementDraft = {
  featureId: string;
  featureKey: string;
  featureName: string;
  type: string;
  enabled: boolean;
  limitValue: string;
};

export function SaasPlanDetailPage() {
  const { id = '' } = useParams();
  const [plan, setPlan] = useState<Record<string, unknown> | null>(null);
  const [features, setFeatures] = useState<Array<Record<string, unknown>>>([]);
  const [selectedVersionId, setSelectedVersionId] = useState<string>('');
  const [drafts, setDrafts] = useState<EntitlementDraft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const versions = useMemo(
    () => ((plan?.versions as Array<Record<string, unknown>>) || []),
    [plan],
  );

  const selectedVersion = versions.find((v) => String(v.id) === selectedVersionId);

  const load = async () => {
    setError(null);
    try {
      const [planData, featureData] = await Promise.all([
        fetchSaasPlan(id),
        fetchSaasFeatures(),
      ]);
      setPlan(planData);
      setFeatures(featureData);
      const vs = (planData.versions as Array<Record<string, unknown>>) || [];
      const preferred =
        vs.find((v) => v.status === 'DRAFT') ||
        vs.find((v) => v.status === 'ACTIVE') ||
        vs[0];
      if (preferred) setSelectedVersionId(String(preferred.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load plan');
    }
  };

  useEffect(() => {
    if (id) void load();
  }, [id]);

  useEffect(() => {
    const hydrate = async () => {
      if (!selectedVersionId) return;
      try {
        const version = await fetchSaasPlanVersion(selectedVersionId);
        const existing = (version.features as Array<Record<string, unknown>>) || [];
        const byFeatureId = new Map(
          existing.map((row) => {
            const feature = row.feature as Record<string, unknown>;
            return [String(row.featureId), row];
          }),
        );
        setDrafts(
          features.map((f) => {
            const row = byFeatureId.get(String(f.id));
            return {
              featureId: String(f.id),
              featureKey: String(f.key),
              featureName: String(f.name),
              type: String(f.type),
              enabled: row ? Boolean(row.enabled) : false,
              limitValue:
                row?.limitValue == null || row?.limitValue === undefined
                  ? ''
                  : String(row.limitValue),
            };
          }),
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load version');
      }
    };
    void hydrate();
  }, [selectedVersionId, features]);

  const saveEntitlements = async () => {
    if (!selectedVersionId) return;
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await setSaasPlanVersionFeatures(
        selectedVersionId,
        drafts.map((d) => ({
          featureId: d.featureId,
          enabled: d.enabled,
          limitValue:
            d.type === 'BOOLEAN' || d.limitValue.trim() === ''
              ? null
              : Number(d.limitValue),
        })),
      );
      setMessage('Entitlements saved on draft version.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const createVersion = async () => {
    setBusy(true);
    setError(null);
    try {
      const created = (await createSaasPlanVersion(id, {
        copyFromVersionId: selectedVersionId || undefined,
      })) as Record<string, unknown>;
      await load();
      if (created?.id) setSelectedVersionId(String(created.id));
      setMessage('New DRAFT version created (copied entitlements when possible).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Version create failed');
    } finally {
      setBusy(false);
    }
  };

  const activate = async () => {
    if (!selectedVersionId) return;
    setBusy(true);
    try {
      await activateSaasPlanVersion(selectedVersionId);
      setMessage('Version activated. Previous ACTIVE version retired.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Activate failed');
    } finally {
      setBusy(false);
    }
  };

  const retire = async () => {
    if (!selectedVersionId) return;
    setBusy(true);
    try {
      await retireSaasPlanVersion(selectedVersionId);
      setMessage('Version retired.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Retire failed');
    } finally {
      setBusy(false);
    }
  };

  const togglePublic = async () => {
    if (!plan) return;
    try {
      await updateSaasPlan(id, { isPublic: !Boolean(plan.isPublic) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    }
  };

  if (!plan && !error) {
    return (
      <SaasPageChrome title="Plan builder" subtitle="Loading…" activePath="/saas/plans">
        <p className="text-sm text-slate-500">Loading plan…</p>
      </SaasPageChrome>
    );
  }

  return (
    <SaasPageChrome
      title={String(plan?.name || 'Plan builder')}
      subtitle={`Configure versions and entitlements for ${String(plan?.code || '')}. ACTIVE versions are immutable — create a new draft to change limits.`}
      onRefresh={() => void load()}
      activePath="/saas/plans"
      actions={
        <Link
          to="/saas/plans"
          className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700"
        >
          All plans
        </Link>
      }
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      ) : null}

      <section className="sa-card flex flex-wrap items-center gap-3 p-5">
        <StatusBadge status={plan?.isActive ? 'ACTIVE' : 'INACTIVE'} />
        {plan?.isLegacy ? <StatusBadge status="LEGACY" /> : null}
        <button type="button" onClick={() => void togglePublic()} className="text-sm text-emerald-700">
          {plan?.isPublic ? 'Make private' : 'Make public'}
        </button>
        <div className="ml-auto flex flex-wrap gap-2">
          <select
            className="h-10 rounded-lg border border-slate-200 px-3 text-sm"
            value={selectedVersionId}
            onChange={(e) => setSelectedVersionId(e.target.value)}
          >
            {versions.map((v) => (
              <option key={String(v.id)} value={String(v.id)}>
                v{String(v.version)} · {String(v.status)} · {formatInr(v.priceMonthly as number)}/mo
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy}
            onClick={() => void createVersion()}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium"
          >
            New version
          </button>
          <button
            type="button"
            disabled={busy || selectedVersion?.status === 'ACTIVE'}
            onClick={() => void activate()}
            className="h-10 rounded-lg bg-emerald-700 px-3 text-sm font-medium text-white disabled:opacity-50"
          >
            Activate
          </button>
          <button
            type="button"
            disabled={busy || selectedVersion?.status === 'RETIRED'}
            onClick={() => void retire()}
            className="h-10 rounded-lg border border-rose-200 px-3 text-sm font-medium text-rose-700 disabled:opacity-50"
          >
            Retire
          </button>
        </div>
      </section>

      <section className="sa-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Entitlements{' '}
            {selectedVersion?.status === 'DRAFT' ? (
              <span className="text-emerald-700">(editable draft)</span>
            ) : (
              <span className="text-amber-700">(read-only — create a draft to edit)</span>
            )}
          </h2>
          <button
            type="button"
            disabled={busy || selectedVersion?.status !== 'DRAFT'}
            onClick={() => void saveEntitlements()}
            className="h-9 rounded-lg bg-slate-900 px-3 text-sm font-medium text-white disabled:opacity-50"
          >
            Save entitlements
          </button>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Feature</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Enabled</th>
              <th className="px-4 py-3">Limit (empty = unlimited)</th>
            </tr>
          </thead>
          <tbody>
            {drafts.map((d, idx) => (
              <tr key={d.featureId} className="border-t border-slate-100">
                <td className="px-4 py-2">
                  <div className="font-medium text-slate-900">{d.featureName}</div>
                  <div className="font-mono text-xs text-slate-500">{d.featureKey}</div>
                </td>
                <td className="px-4 py-2">{d.type}</td>
                <td className="px-4 py-2">
                  <input
                    type="checkbox"
                    checked={d.enabled}
                    disabled={selectedVersion?.status !== 'DRAFT'}
                    onChange={(e) => {
                      const next = [...drafts];
                      next[idx] = { ...d, enabled: e.target.checked };
                      setDrafts(next);
                    }}
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    className="h-9 w-40 rounded-lg border border-slate-200 px-2 text-sm disabled:bg-slate-50"
                    disabled={selectedVersion?.status !== 'DRAFT' || d.type === 'BOOLEAN'}
                    value={d.limitValue}
                    placeholder="unlimited"
                    onChange={(e) => {
                      const next = [...drafts];
                      next[idx] = { ...d, limitValue: e.target.value };
                      setDrafts(next);
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </SaasPageChrome>
  );
}
