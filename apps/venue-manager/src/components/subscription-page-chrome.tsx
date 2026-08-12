import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CrmPageFrame } from '@/components/crm-page-frame';

const tabs = [
  { href: '/subscription', label: 'Overview' },
  { href: '/subscription/usage', label: 'Usage' },
  { href: '/subscription/plans', label: 'Plans' },
  { href: '/subscription/compare', label: 'Compare' },
  { href: '/subscription/features', label: 'Features' },
  { href: '/subscription/invoices', label: 'Invoices' },
];

export function SubscriptionPageChrome({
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
  const path = activePath || window.location.pathname;

  return (
    <CrmPageFrame
      eyebrow="Account"
      title={title}
      subtitle={subtitle}
      onRefresh={onRefresh}
      actions={actions}
    >
      <nav className="flex flex-wrap gap-1 border-b border-[hsl(var(--ws-surface-muted))] pb-px">
        {tabs.map((tab) => {
          const active =
            tab.href === '/subscription'
              ? path === '/subscription'
              : path === tab.href || path.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              to={tab.href}
              className={
                active
                  ? 'rounded-t-lg border border-b-white border-[hsl(var(--ws-surface-muted))] bg-white px-3 py-2 text-sm font-semibold text-[hsl(var(--ws-ink))]'
                  : 'rounded-t-lg px-3 py-2 text-sm font-medium text-[hsl(var(--ws-ink-muted))] hover:text-[hsl(var(--ws-ink))]'
              }
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
      {children}
    </CrmPageFrame>
  );
}
