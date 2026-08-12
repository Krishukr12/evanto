import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import { StatusBadge } from '@venue-manager/ui';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';
import {
  fetchVerificationQueue,
  formatBusinessType,
  type BusinessListItem,
} from '@/lib/business';

const FILTERS = [
  { label: 'Queue', value: '' },
  { label: 'Pending', value: 'PENDING_VERIFICATION' },
  { label: 'Changes requested', value: 'CHANGES_REQUESTED' },
] as const;

export function VenueApprovalPage() {
  const { user, logout } = useAuth();
  const [status, setStatus] = useState('');
  const [items, setItems] = useState<BusinessListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchVerificationQueue(status || undefined));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load verification queue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [status]);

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
              Platform operations
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              Venue approval
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Review sales submissions. Approve creates the venue owner account.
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
              key={f.label}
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

        <section className="sa-card overflow-hidden">
          {loading ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">Loading queue…</p>
          ) : error ? (
            <p className="px-6 py-12 text-center text-sm text-red-600">{error}</p>
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">
              Queue is empty. Sales submissions appear here when pending verification.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Business</th>
                    <th className="px-5 py-3 font-semibold">Type</th>
                    <th className="px-5 py-3 font-semibold">City</th>
                    <th className="px-5 py-3 font-semibold">Sales rep</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/80">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{b.businessName}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {new Date(b.createdAt).toLocaleString('en-IN')}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{formatBusinessType(String(b.type))}</td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {b.city}, {b.state}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {b.onboardedBy
                          ? `${b.onboardedBy.firstName} ${b.onboardedBy.lastName}`
                          : '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={String(b.status)} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          to={`/venue-approval/${b.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                        >
                          Review
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppWorkspaceShell>
  );
}
