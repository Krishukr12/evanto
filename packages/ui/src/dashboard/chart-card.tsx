'use client';

import * as React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { cn } from '../lib/utils';
import { EmptyState } from './empty-state';
import { useMediaQuery } from '../hooks/use-media-query';

interface ChartPoint {
  date: string;
  value: number;
}

interface ChartCardProps {
  title: string;
  description?: string;
  data: ChartPoint[];
  valueFormatter?: (v: number) => string;
  color?: string;
  className?: string;
  height?: number;
}

export const ChartCard = React.memo(function ChartCard({
  title,
  description,
  data,
  valueFormatter = (v) => String(v),
  color = 'hsl(var(--brand-accent))',
  className,
  height = 220,
}: ChartCardProps) {
  const isMobile = useMediaQuery('(max-width: 639px)');
  const chartHeight = isMobile ? Math.min(height, 180) : height;
  const chartData = data.map((d) => ({
    ...d,
    label: new Date(d.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
  }));

  return (
    <div
      className={cn(
        'min-w-0 rounded-xl border border-border/50 bg-card p-4 shadow-sm transition-shadow duration-200 hover:shadow-md sm:p-5',
        className,
      )}
    >
      <div className="mb-4">
        <h3 className="text-h4">{title}</h3>
        {description && <p className="text-caption text-muted-foreground">{description}</p>}
      </div>
      {data.length === 0 ? (
        <EmptyState
          title="No data yet"
          description="Chart will populate as activity grows."
          className="border-0 bg-transparent py-8"
        />
      ) : (
        <div className="min-w-0" style={{ height: chartHeight }}>
          <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id={`grad-${title}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.25} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{
                borderRadius: 12,
                border: '1px solid hsl(var(--border))',
                background: 'hsl(var(--card))',
                fontSize: 12,
              }}
              formatter={(v: number) => [valueFormatter(v), title]}
            />
            <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2} fill={`url(#grad-${title})`} />
          </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
});
