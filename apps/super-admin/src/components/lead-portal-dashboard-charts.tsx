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

const STATUS_COLORS: Record<string, string> = {
  pipeline: AMBER,
  confirmed: ACCENT,
  lost: DANGER,
  other: MIST,
};

export function LeadLeadsTrendChart({
  data,
}: {
  data: Array<{ label: string; created: number; confirmed: number; lost: number }>;
}) {
  if (!data.some((d) => d.created > 0 || d.confirmed > 0 || d.lost > 0)) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-[hsl(var(--ws-ink-muted))]">
        No lead activity in the last 14 days yet.
      </p>
    );
  }
  return (
    <div className="h-64 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="leadCreatedFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.28} />
              <stop offset="100%" stopColor={PRIMARY} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ borderRadius: 12, border: `1px solid ${GRID}`, fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Area
            type="monotone"
            dataKey="created"
            name="Created / assigned"
            stroke={PRIMARY}
            strokeWidth={2}
            fill="url(#leadCreatedFill)"
          />
          <Area
            type="monotone"
            dataKey="confirmed"
            name="Confirmed"
            stroke={ACCENT}
            strokeWidth={2}
            fill="transparent"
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

export function LeadStatusDonut({
  data,
}: {
  data: Array<{ key: string; label: string; count: number }>;
}) {
  const rows = data.filter((d) => d.count > 0);
  if (rows.length === 0) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-[hsl(var(--ws-ink-muted))]">
        No leads to chart yet.
      </p>
    );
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
              <Cell key={row.key} fill={STATUS_COLORS[row.key] || PRIMARY} />
            ))}
          </Pie>
          <Tooltip contentStyle={{ borderRadius: 12, border: `1px solid ${GRID}`, fontSize: 12 }} />
          <Legend verticalAlign="bottom" height={40} wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-10">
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

export function LeadSourceBarChart({
  data,
}: {
  data: Array<{ source: string; count: number }>;
}) {
  const rows = data.map((d) => ({
    label: formatConciergeLabel(d.source),
    count: d.count,
  }));
  if (rows.length === 0) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-[hsl(var(--ws-ink-muted))]">
        No source mix yet.
      </p>
    );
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
            tick={{ fontSize: 11, fill: MUTED }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip contentStyle={{ borderRadius: 12, border: `1px solid ${GRID}`, fontSize: 12 }} />
          <Bar dataKey="count" name="Leads" fill={PRIMARY} radius={[0, 6, 6, 0]} barSize={14} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
