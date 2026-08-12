import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatConciergeLabel } from '@/lib/concierge-leads';

const PRIMARY = '#055B65';
const ACCENT = '#1BD488';
const MIST = '#B2C9C5';
const AMBER = '#E8A838';
const DANGER = '#E11D48';
const MUTED = '#5A7A7E';
const GRID = '#E2EEF0';

const FUNNEL_PALETTE = [
  PRIMARY,
  '#0A7A86',
  '#1A9AA8',
  ACCENT,
  AMBER,
  '#C97B3A',
  DANGER,
  MIST,
  '#7A9A9E',
  '#4A6A6E',
  '#2A4A4E',
  '#1A3A3E',
];

const VISIT_COLORS: Record<string, string> = {
  Scheduled: AMBER,
  Completed: ACCENT,
  Cancelled: MIST,
  'No show': DANGER,
};

const tooltipStyle = {
  borderRadius: 12,
  border: `1px solid ${GRID}`,
  fontSize: 12,
};

function EmptyState({ message }: { message: string }) {
  return (
    <p className="flex h-64 items-center justify-center text-sm text-[hsl(var(--ws-ink-muted))]">
      {message}
    </p>
  );
}

export function AnalyticsLeadFlowChart({
  data,
}: {
  data: Array<{ label: string; created: number; confirmed: number; lost: number }>;
}) {
  if (!data.some((d) => d.created > 0 || d.confirmed > 0 || d.lost > 0)) {
    return <EmptyState message="No lead flow in this period." />;
  }
  return (
    <div className="h-72 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="analyticsCreatedFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.28} />
              <stop offset="100%" stopColor={PRIMARY} stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="analyticsConfirmedFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={ACCENT} stopOpacity={0.3} />
              <stop offset="100%" stopColor={ACCENT} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Area
            type="monotone"
            dataKey="created"
            name="Created"
            stroke={PRIMARY}
            strokeWidth={2}
            fill="url(#analyticsCreatedFill)"
          />
          <Area
            type="monotone"
            dataKey="confirmed"
            name="Confirmed"
            stroke={ACCENT}
            strokeWidth={2}
            fill="url(#analyticsConfirmedFill)"
          />
          <Area
            type="monotone"
            dataKey="lost"
            name="Lost"
            stroke={DANGER}
            strokeWidth={2}
            fill="transparent"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AnalyticsFunnelChart({
  data,
}: {
  data: Array<{ status: string; count: number }>;
}) {
  const rows = data
    .filter((d) => d.count > 0)
    .map((d) => ({
      label: formatConciergeLabel(d.status),
      count: d.count,
      status: d.status,
    }));
  if (rows.length === 0) {
    return <EmptyState message="No leads in the funnel yet." />;
  }
  return (
    <div className="h-72 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={GRID} />
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="label"
            width={118}
            tick={{ fontSize: 10, fill: MUTED }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="count" name="Leads" radius={[0, 6, 6, 0]} barSize={12}>
            {rows.map((row, i) => (
              <Cell key={row.status} fill={FUNNEL_PALETTE[i % FUNNEL_PALETTE.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AnalyticsOutcomeDonut({
  won,
  lost,
  open,
}: {
  won: number;
  lost: number;
  open: number;
}) {
  const rows = [
    { key: 'open', label: 'Open', count: open, color: AMBER },
    { key: 'won', label: 'Won', count: won, color: ACCENT },
    { key: 'lost', label: 'Lost', count: lost, color: DANGER },
  ].filter((r) => r.count > 0);
  if (rows.length === 0) {
    return <EmptyState message="No outcomes to chart yet." />;
  }
  const total = rows.reduce((s, r) => s + r.count, 0);
  return (
    <div className="relative h-64 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={rows}
            dataKey="count"
            nameKey="label"
            cx="50%"
            cy="50%"
            innerRadius={56}
            outerRadius={82}
            paddingAngle={2}
            stroke="none"
          >
            {rows.map((row) => (
              <Cell key={row.key} fill={row.color} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
          <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-9">
        <div className="text-center">
          <p className="text-2xl font-semibold tabular-nums text-[hsl(var(--ws-ink))]">{total}</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-ink-muted))]">
            Leads
          </p>
        </div>
      </div>
    </div>
  );
}

export function AnalyticsSiteVisitsDonut({
  scheduled,
  completed,
  cancelled,
  noShow,
}: {
  scheduled: number;
  completed: number;
  cancelled: number;
  noShow: number;
}) {
  const rows = [
    { label: 'Scheduled', count: scheduled },
    { label: 'Completed', count: completed },
    { label: 'Cancelled', count: cancelled },
    { label: 'No show', count: noShow },
  ].filter((r) => r.count > 0);
  if (rows.length === 0) {
    return <EmptyState message="No site visits in this period." />;
  }
  const total = rows.reduce((s, r) => s + r.count, 0);
  return (
    <div className="relative h-64 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={rows}
            dataKey="count"
            nameKey="label"
            cx="50%"
            cy="50%"
            innerRadius={52}
            outerRadius={78}
            paddingAngle={2}
            stroke="none"
          >
            {rows.map((row) => (
              <Cell key={row.label} fill={VISIT_COLORS[row.label] || PRIMARY} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
          <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-9">
        <div className="text-center">
          <p className="text-2xl font-semibold tabular-nums text-[hsl(var(--ws-ink))]">{total}</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-ink-muted))]">
            Visits
          </p>
        </div>
      </div>
    </div>
  );
}

export function AnalyticsFollowUpBars({
  pending,
  completed,
  missed,
  overdue,
}: {
  pending: number;
  completed: number;
  missed: number;
  overdue: number;
}) {
  const rows = [
    { label: 'Pending', count: pending, color: AMBER },
    { label: 'Completed', count: completed, color: ACCENT },
    { label: 'Missed', count: missed, color: DANGER },
    { label: 'Overdue', count: overdue, color: '#C97B3A' },
  ];
  if (!rows.some((r) => r.count > 0)) {
    return <EmptyState message="No follow-up activity yet." />;
  }
  return (
    <div className="h-64 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="count" name="Follow-ups" radius={[6, 6, 0, 0]} barSize={28}>
            {rows.map((row) => (
              <Cell key={row.label} fill={row.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AnalyticsLabeledBarChart({
  data,
  emptyMessage,
  formatLabel = formatConciergeLabel,
}: {
  data: Array<{ key: string; count: number }>;
  emptyMessage: string;
  formatLabel?: (value: string) => string;
}) {
  const rows = data
    .filter((d) => d.count > 0)
    .slice(0, 8)
    .map((d) => ({
      label: formatLabel(d.key),
      count: d.count,
    }));
  if (rows.length === 0) {
    return <EmptyState message={emptyMessage} />;
  }
  return (
    <div className="h-64 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={GRID} />
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="label"
            width={110}
            tick={{ fontSize: 10, fill: MUTED }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="count" name="Count" fill={PRIMARY} radius={[0, 6, 6, 0]} barSize={12} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AnalyticsExecRevenueChart({
  data,
}: {
  data: Array<{ name: string; revenue: number; won: number }>;
}) {
  const rows = data
    .filter((d) => d.revenue > 0 || d.won > 0)
    .slice(0, 8)
    .map((d) => ({
      label: d.name.split(' ')[0] || d.name,
      revenue: Math.round(d.revenue),
      won: d.won,
    }));
  if (rows.length === 0) {
    return <EmptyState message="No executive wins in this period." />;
  }
  return (
    <div className="h-72 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number, name: string) =>
              name === 'revenue'
                ? [`₹${value.toLocaleString('en-IN')}`, 'Revenue']
                : [value, 'Won']
            }
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="revenue" name="Revenue" fill={PRIMARY} radius={[6, 6, 0, 0]} barSize={18} />
          <Bar dataKey="won" name="Won" fill={ACCENT} radius={[6, 6, 0, 0]} barSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
