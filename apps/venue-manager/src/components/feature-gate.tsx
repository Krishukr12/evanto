import type { ReactNode } from 'react';
import { LockedModule } from '@/components/locked-module';
import { useEntitlements } from '@/lib/entitlement-context';

const MODULE_TITLES: Record<string, string> = {
  'module.crm': 'CRM',
  'module.calendar': 'Calendar',
  'module.invoices': 'Invoices',
  'module.reports': 'Reports',
  'module.staff': 'Staff',
  'module.inventory': 'Inventory',
};

export function FeatureGate({
  featureKey,
  children,
}: {
  featureKey: string;
  children: ReactNode;
}) {
  const { loading, hasFeature, isUsableSubscription, planName, status } = useEntitlements();

  if (loading) {
    return (
      <p className="ws-card px-6 py-12 text-center text-sm text-slate-500">
        Checking plan access…
      </p>
    );
  }

  if (!isUsableSubscription) {
    return (
      <LockedModule
        title={MODULE_TITLES[featureKey] || 'Module'}
        reason={
          status
            ? `Your subscription is ${status.replace(/_/g, ' ').toLowerCase()}. Renew to use this module.`
            : 'No active Evanto subscription is available for this account.'
        }
        planName={planName}
        featureKey={featureKey}
      />
    );
  }

  if (!hasFeature(featureKey)) {
    return (
      <LockedModule
        title={MODULE_TITLES[featureKey] || 'Module'}
        reason="This module is not included in your current plan. Upgrade to unlock it."
        planName={planName}
        featureKey={featureKey}
      />
    );
  }

  return <>{children}</>;
}

/** Soft status strip for trial / grace / past due (modules still accessible when entitled). */
export function SubscriptionStatusBanner() {
  const { statusBanner } = useEntitlements();
  if (!statusBanner) return null;

  const toneClass =
    statusBanner.tone === 'danger'
      ? 'border-rose-200 bg-rose-50 text-rose-800'
      : statusBanner.tone === 'warn'
        ? 'border-amber-200 bg-amber-50 text-amber-900'
        : 'border-sky-200 bg-sky-50 text-sky-900';

  return (
    <div className={`rounded-xl border px-4 py-3 text-sm ${toneClass}`}>
      <p className="font-semibold">{statusBanner.title}</p>
      <p className="mt-0.5 opacity-90">{statusBanner.body}</p>
    </div>
  );
}
