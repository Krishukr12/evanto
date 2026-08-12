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
import { formatMoney } from '@/lib/owner';

const PRIMARY = '#055B65';
const ACCENT = '#1BD488';
const MIST = '#B2C9C5';
const AMBER = '#E8A838';
const DANGER = '#E11D48';
const MUTED = '#5A7A7E';
const GRID = '#E2EEF0';

const STATUS_COLORS: Record<string, string> = {
  pending: AMBER,
  confirmed: ACCENT,
  completed: PRIMARY,
  cancelled: DANGER,
};

function shortLabel(date: string) {
  return new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function OwnerRevenueAreaChart({
  data,
}: {
  data: Array<{ date: string; value: number }>;
}) {
  const series = data.map((d) => ({ ...d, label: shortLabel(d.date) }));
  if (!series.some((d) => d.value > 0)) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-[hsl(var(--ws-ink-muted))]">
        No collected revenue in this period yet.
      </p>
    );
  }
  return (
    <div className="h-64 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={series} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="ownerRevenueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.3} />
              <stop offset="100%" stopColor={PRIMARY} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fontSize: 11, fill: MUTED }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
          />
          <Tooltip
            formatter={(v: number) => [formatMoney(v), 'Revenue']}
            contentStyle={{ borderRadius: 12, border: `1px solid ${GRID}`, fontSize: 12 }}
          />
          <Area
            type="monotone"
            dataKey="value"
            name="Revenue"
            stroke={PRIMARY}
            strokeWidth={2}
            fill="url(#ownerRevenueFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function OwnerBookingsBarChart({
  data,
}: {
  data: Array<{ date: string; value: number }>;
}) {
  const series = data.map((d) => ({ ...d, label: shortLabel(d.date) }));
  if (!series.some((d) => d.value > 0)) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-[hsl(var(--ws-ink-muted))]">
        No bookings created in this period yet.
      </p>
    );
  }
  return (
    <div className="h-64 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: MUTED }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ borderRadius: 12, border: `1px solid ${GRID}`, fontSize: 12 }} />
          <Bar dataKey="value" name="Bookings" fill={ACCENT} radius={[6, 6, 0, 0]} barSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function OwnerStatusDonut({
  data,
}: {
  data: Array<{ key: string; label: string; count: number }>;
}) {
  const rows = data.filter((d) => d.count > 0);
  if (rows.length === 0) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-[hsl(var(--ws-ink-muted))]">
        No bookings to chart yet.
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
              <Cell key={row.key} fill={STATUS_COLORS[row.key] || MIST} />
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
            Bookings
          </p>
        </div>
      </div>
    </div>
  );
}
