import { cn } from '../lib/utils';

export interface DashboardLayoutProps {
  children: React.ReactNode;
  className?: string;
}

/** Standard dashboard page regions — use in order for visual hierarchy */
export function DashboardLayout({ children, className }: DashboardLayoutProps) {
  return (
    <div className={cn('flex flex-col gap-6 sm:gap-8', className)}>
      {children}
    </div>
  );
}

export function LayoutHeader({ children, className }: { children: React.ReactNode; className?: string }) {
  return <header className={cn('space-y-1', className)}>{children}</header>;
}

export function LayoutQuickActions({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section aria-label="Quick actions" className={cn('', className)}>{children}</section>;
}

export function LayoutKpis({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section aria-label="Key metrics" className={cn('grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4', className)}>
      {children}
    </section>
  );
}

export function LayoutCharts({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section aria-label="Charts" className={cn('grid grid-cols-1 gap-4 min-w-0 lg:grid-cols-2', className)}>
      {children}
    </section>
  );
}

export function LayoutWidgets({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section aria-label="Operational widgets" className={cn('grid gap-4 lg:grid-cols-2 xl:grid-cols-3', className)}>
      {children}
    </section>
  );
}

export function LayoutActivity({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section aria-label="Recent activity" className={cn('', className)}>{children}</section>;
}

export function LayoutTables({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section aria-label="Data tables" className={cn('space-y-4', className)}>{children}</section>;
}
