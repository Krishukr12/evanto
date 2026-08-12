import { cn } from '../lib/utils';

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: 'left' | 'center';
  className?: string;
  action?: React.ReactNode;
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  align = 'left',
  className,
  action,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        'mb-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between',
        align === 'center' && 'text-center sm:flex-col sm:items-center',
        className,
      )}
    >
      <div className={cn('space-y-3', align === 'center' && 'mx-auto')}>
        {eyebrow && <span className="section-eyebrow">{eyebrow}</span>}
        <h2 className="font-display text-3xl font-normal tracking-tight text-foreground md:text-4xl lg:text-[2.75rem] lg:leading-tight">
          {title}
        </h2>
        {description && (
          <p className="max-w-2xl text-base text-muted-foreground md:text-lg">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
