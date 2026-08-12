import { cn } from '../lib/utils';

const STATUS_STYLES: Record<string, string> = {
  DRAFT: 'bg-muted text-muted-foreground border-border',
  APPROVED: 'bg-success/10 text-success border-success/20',
  PENDING_VERIFICATION: 'bg-warning/10 text-warning border-warning/20',
  CHANGES_REQUESTED: 'bg-warning/10 text-warning border-warning/20',
  REJECTED: 'bg-destructive/10 text-destructive border-destructive/20',
  SUSPENDED: 'bg-muted text-muted-foreground border-border',
  INQUIRY: 'bg-muted text-muted-foreground border-border',
  PENDING_OWNER_APPROVAL: 'bg-warning/10 text-warning border-warning/20',
  CONFIRMED: 'bg-success/10 text-success border-success/20',
  PARTIALLY_PAID: 'bg-warning/10 text-warning border-warning/20',
  FULLY_PAID: 'bg-success/10 text-success border-success/20',
  IN_PROGRESS: 'bg-primary/10 text-primary border-primary/20',
  COMPLETED: 'bg-success/10 text-success border-success/20',
  CANCELLED: 'bg-destructive/10 text-destructive border-destructive/20',
  REFUNDED: 'bg-muted text-muted-foreground border-border',
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const label = status.replace(/_/g, ' ');
  const style = STATUS_STYLES[status] || 'bg-muted text-muted-foreground border-border';

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
        style,
        className,
      )}
    >
      {label}
    </span>
  );
}
