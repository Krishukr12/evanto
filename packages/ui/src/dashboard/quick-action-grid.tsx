import { cn } from '../lib/utils';
import { LucideIcon } from 'lucide-react';

export interface QuickAction {
  label: string;
  description?: string;
  href?: string;
  onClick?: () => void;
  icon: LucideIcon;
}

interface QuickActionGridProps {
  actions: QuickAction[];
  className?: string;
}

export function QuickActionGrid({ actions, className }: QuickActionGridProps) {
  return (
    <div className={cn('grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4', className)}>
      {actions.map((action) => {
        const Icon = action.icon;
        const inner = (
          <>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[hsl(var(--brand-accent)/0.1)] text-[hsl(var(--brand-accent))] transition-transform group-hover:scale-105">
              <Icon className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-medium">{action.label}</p>
              {action.description && <p className="text-xs text-muted-foreground">{action.description}</p>}
            </div>
          </>
        );
        const cls =
          'group flex items-start gap-3 rounded-2xl border border-border/40 bg-card p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[hsl(var(--brand-accent)/0.3)] hover:shadow-md';

        if (action.href) {
          return (
            <a key={action.label} href={action.href} className={cls}>
              {inner}
            </a>
          );
        }
        return (
          <button key={action.label} type="button" onClick={action.onClick} className={cls}>
            {inner}
          </button>
        );
      })}
    </div>
  );
}
