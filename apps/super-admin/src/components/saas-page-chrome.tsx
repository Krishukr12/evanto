import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { navForRole, workspaceTitleForRole } from '@/lib/nav';
import { useAuth } from '@/lib/auth';

const saasTabs = [
  { href: '/saas', label: 'Overview' },
  { href: '/saas/revenue', label: 'Revenue' },
  { href: '/saas/analytics', label: 'Analytics' },
  { href: '/saas/plans', label: 'Plans' },
  { href: '/saas/features', label: 'Features' },
  { href: '/saas/subscriptions', label: 'Subscriptions' },
  { href: '/saas/organizations', label: 'Customers' },
  { href: '/saas/billing', label: 'Billing' },
  { href: '/saas/allocation', label: 'Allocation' },
  { href: '/saas/audit', label: 'Audit' },
];

export function SaasPageChrome({
  title,
  subtitle,
  children,
  onRefresh,
  actions,
  activePath,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  onRefresh?: () => void;
  actions?: ReactNode;
  activePath?: string;
}) {
  const { user, logout, isSuperAdmin } = useAuth();
  if (!user) return null;
  if (!isSuperAdmin) return null;

  const chrome = workspaceTitleForRole(String(user.role));
  const path = activePath || window.location.pathname;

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
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">
              SaaS
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
            <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            {onRefresh ? (
              <button
                type="button"
                onClick={onRefresh}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </button>
            ) : null}
          </div>
        </div>

        <nav className="flex flex-wrap gap-1 border-b border-slate-200 pb-px">
          {saasTabs.map((tab) => {
            const active =
              tab.href === '/saas'
                ? path === '/saas'
                : path === tab.href || path.startsWith(`${tab.href}/`);
            return (
              <Link
                key={tab.href}
                to={tab.href}
                className={
                  active
                    ? 'rounded-t-lg border border-b-white border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900'
                    : 'rounded-t-lg px-3 py-2 text-sm font-medium text-slate-500 hover:text-slate-800'
                }
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        {children}
      </div>
    </AppWorkspaceShell>
  );
}
