import { cn } from '@venue-manager/ui';

interface SectionProps {
  children: React.ReactNode;
  className?: string;
  surface?: boolean;
  id?: string;
}

export function Section({ children, className, surface = false, id }: SectionProps) {
  return (
    <section id={id} className={cn('ds-section', surface && 'bg-surface', className)}>
      {children}
    </section>
  );
}

interface SectionHeaderProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  /** Editorial index e.g. "01" */
  index?: string;
  /** Small caps label above title */
  label?: string;
}

export function SectionHeader({
  title,
  description,
  action,
  className,
  index,
  label,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        'mb-8 flex flex-col gap-4 sm:mb-9 sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div>
        {(label || index) && (
          <p className="ds-eyebrow mb-3">
            {index && <span className="text-gold">{index} / </span>}
            {label}
          </p>
        )}
        <h2 className="ds-heading-lg">{title}</h2>
        {description && <p className="ds-body mt-3 max-w-xl">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
