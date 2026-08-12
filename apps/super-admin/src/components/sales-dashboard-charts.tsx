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
import type { SalesDashboardData } from '@/lib/business';
import { formatBusinessType } from '@/lib/business';

const PRIMARY = '#055B65';
const ACCENT = '#1BD488';
const MIST = '#B2C9C5';
const DANGER = '#E11D48';
const MUTED = '#5A7A7E';
const GRID = '#E2EEF0';

const STATUS_COLORS: Record<string, string> = {
  drafts: MIST,
  pending: '#E8A838',
  approved: ACCENT,
  rejected: DANGER,
};

type Charts = SalesDashboardData['charts'];

export function SalesSubmissionsTrendChart({
  data,
}: {
  data: Charts['submissionsTrend'];
}) {
  const hasData = data.some((d) => d.submitted > 0 || d.approved > 0);
  if (!hasData) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-[hsl(var(--ws-ink-muted))]">
        No submissions in the last 6 months yet.
      </p>
    );
  }
  return (
    <div className="h-64 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="salesSubmittedFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.28} />
              <stop offset="100%" stopColor={PRIMARY} stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="salesApprovedFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={ACCENT} stopOpacity={0.35} />
              <stop offset="100%" stopColor={ACCENT} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: MUTED }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: MUTED }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: `1px solid ${GRID}`,
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Area
            type="monotone"
            dataKey="submitted"
            name="Submitted"
            stroke={PRIMARY}
            strokeWidth={2}
            fill="url(#salesSubmittedFill)"
          />
          <Area
            type="monotone"
            dataKey="approved"
            name="Approved"
            stroke={ACCENT}
            strokeWidth={2}
            fill="url(#salesApprovedFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SalesStatusDonutChart({
  data,
}: {
  data: Charts['statusBreakdown'];
}) {
  const rows = data.filter((d) => d.count > 0);
  if (rows.length === 0) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-[hsl(var(--ws-ink-muted))]">
        No businesses to chart yet.
      </p>
    );
  }
  const total = rows.reduce((sum, r) => sum + r.count, 0);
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
            innerRadius={58}
            outerRadius={84}
            paddingAngle={2}
            stroke="none"
          >
            {rows.map((row) => (
              <Cell key={row.key} fill={STATUS_COLORS[row.key] || PRIMARY} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: `1px solid ${GRID}`,
              fontSize: 12,
            }}
          />
          <Legend
            verticalAlign="bottom"
            height={36}
            wrapperStyle={{ fontSize: 11 }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-8">
        <div className="text-center">
          <p className="text-2xl font-semibold tabular-nums text-[hsl(var(--ws-ink))]">{total}</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-ink-muted))]">
            Total
          </p>
        </div>
      </div>
    </div>
  );
}

export function SalesCityBarChart({
  data,
}: {
  data: Array<{ city: string; count: number }>;
}) {
  if (data.length === 0) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-[hsl(var(--ws-ink-muted))]">
        No city data yet.
      </p>
    );
  }
  return (
    <div className="h-64 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 12, left: 4, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={GRID} />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fontSize: 11, fill: MUTED }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="city"
            width={88}
            tick={{ fontSize: 11, fill: MUTED }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: `1px solid ${GRID}`,
              fontSize: 12,
            }}
          />
          <Bar dataKey="count" name="Businesses" fill={PRIMARY} radius={[0, 6, 6, 0]} barSize={14} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SalesTypeBreakdownList({
  data,
}: {
  data: Charts['typeBreakdown'];
}) {
  if (data.length === 0) {
    return (
      <p className="px-5 py-8 text-center text-sm text-[hsl(var(--ws-ink-muted))]">
        No type mix yet.
      </p>
    );
  }
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <ul className="space-y-3 p-5">
      {data.map((row) => (
        <li key={row.type}>
          <div className="mb-1 flex items-center justify-between gap-2 text-sm">
            <span className="truncate text-[hsl(var(--ws-ink))]">
              {formatBusinessType(row.type)}
            </span>
            <span className="font-semibold tabular-nums text-[hsl(var(--ws-ink))]">{row.count}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[hsl(var(--ws-surface-muted))]">
            <div
              className="h-full rounded-full bg-[hsl(var(--ws-primary))]"
              style={{ width: `${Math.round((row.count / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
