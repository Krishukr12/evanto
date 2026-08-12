'use client';

import * as React from 'react';
import { cn } from '../lib/utils';

interface SimpleTooltipProps {
  label: React.ReactNode;
  side?: 'top' | 'right' | 'bottom' | 'left';
  children: React.ReactNode;
  className?: string;
}

export function SimpleTooltip({ label, side = 'right', children, className }: SimpleTooltipProps) {
  const sideClass = {
    right: 'left-full top-1/2 ml-2 -translate-y-1/2',
    left: 'right-full top-1/2 mr-2 -translate-y-1/2',
    top: 'bottom-full left-1/2 mb-2 -translate-x-1/2',
    bottom: 'top-full left-1/2 mt-2 -translate-x-1/2',
  }[side];

  return (
    <div className={cn('group/vm-tooltip relative flex', className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute z-50 max-w-[220px] rounded-lg border border-border/60 bg-popover px-3 py-1.5 text-xs font-medium text-popover-foreground shadow-md',
          'whitespace-nowrap opacity-0 transition-opacity duration-150',
          'group-hover/vm-tooltip:opacity-100 group-focus-within/vm-tooltip:opacity-100',
          sideClass,
        )}
      >
        {label}
      </span>
    </div>
  );
}

/** @deprecated Use SimpleTooltip — kept for backward compatibility */
function TooltipProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

function Tooltip({ children }: { children: React.ReactNode; delayDuration?: number }) {
  return <>{children}</>;
}

const TooltipTrigger = React.forwardRef<
  HTMLDivElement,
  { children: React.ReactNode; asChild?: boolean }
>(({ children, asChild }, ref) => {
  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children as React.ReactElement<{ ref?: React.Ref<unknown> }>, { ref });
  }
  return <div ref={ref}>{children}</div>;
});
TooltipTrigger.displayName = 'TooltipTrigger';

function TooltipContent() {
  return null;
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
