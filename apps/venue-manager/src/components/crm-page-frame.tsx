import { Building2, RefreshCw } from 'lucide-react';
import { FeatureGate, SubscriptionStatusBanner } from '@/components/feature-gate';
import { AppWorkspaceShell } from '@/components/workspace-shell';
import { venueManagerNavGroups } from '@/lib/nav';
import { useAuth } from '@/lib/auth';

export function CrmPageFrame({
  eyebrow,
  title,
  subtitle,
  onRefresh,
  children,
  actions,
  featureKey,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  onRefresh?: () => void;
  children: React.ReactNode;
  actions?: React.ReactNode;
  /** When set, hard-lock page content if the plan does not include this module. */
  featureKey?: string;
}) {
  const { user, logout } = useAuth();
  if (!user) return null;

  const body = (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="ws-eyebrow">{eyebrow}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[hsl(var(--ws-ink))]">
            {title}
          </h1>
          <p className="mt-1 text-sm text-[hsl(var(--ws-ink-muted))]">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {onRefresh ? (
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[hsl(var(--ws-surface-muted))] bg-white px-3 text-sm font-medium text-[hsl(var(--ws-ink))] hover:bg-[hsl(var(--ws-canvas))]"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
          ) : null}
        </div>
      </div>
      <SubscriptionStatusBanner />
      {featureKey ? <FeatureGate featureKey={featureKey}>{children}</FeatureGate> : children}
    </div>
  );

  return (
    <AppWorkspaceShell
      title="Evanto"
      tagline="Venue CRM workspace"
      brandIcon={<Building2 className="h-5 w-5 text-white" />}
      navGroups={venueManagerNavGroups}
      userName={`${user.firstName} ${user.lastName}`}
      userEmail={user.email}
      userInitials={`${user.firstName[0]}${user.lastName[0]}`}
      onLogout={logout}
    >
      {body}
    </AppWorkspaceShell>
  );
}
