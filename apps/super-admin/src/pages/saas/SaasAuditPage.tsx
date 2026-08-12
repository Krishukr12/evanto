import { useEffect, useState } from 'react';
import { SaasPageChrome } from '@/components/saas-page-chrome';
import { fetchSaasAuditLogs } from '@/lib/saas';

export function SaasAuditPage() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');

  const load = async () => {
    setError(null);
    try {
      const res = await fetchSaasAuditLogs({ q: q || undefined });
      setItems(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <SaasPageChrome
      title="SaaS audit log"
      subtitle="Plan, subscription, and billing configuration changes. Platform booking audits remain under Operations → Audit Logs."
      onRefresh={() => void load()}
      activePath="/saas/audit"
    >
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="flex gap-2">
        <input
          className="h-10 flex-1 rounded-lg border border-slate-200 px-3 text-sm"
          placeholder="Filter by action or entity…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void load();
          }}
        />
        <button
          type="button"
          onClick={() => void load()}
          className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white"
        >
          Search
        </button>
      </div>

      <div className="sa-card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Organization</th>
              <th className="px-4 py-3">Actor</th>
            </tr>
          </thead>
          <tbody>
            {items.map((row) => {
              const org = row.organization as Record<string, unknown> | null | undefined;
              const actor = row.actor as Record<string, unknown> | null | undefined;
              return (
                <tr key={String(row.id)} className="border-t border-slate-100">
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {new Date(String(row.createdAt)).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">{String(row.action)}</td>
                  <td className="px-4 py-3">
                    {String(row.entity)}
                    <div className="font-mono text-xs text-slate-500">
                      {String(row.entityId || '')}
                    </div>
                  </td>
                  <td className="px-4 py-3">{String(org?.name || '—')}</td>
                  <td className="px-4 py-3 text-xs">
                    {actor
                      ? `${actor.firstName || ''} ${actor.lastName || ''}`.trim() ||
                        String(actor.email)
                      : '—'}
                  </td>
                </tr>
              );
            })}
            {!items.length ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  No SaaS audit entries yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </SaasPageChrome>
  );
}
