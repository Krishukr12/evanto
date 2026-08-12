import {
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
import type { AttendanceDayStatus } from '@/lib/employees';

const PRIMARY = '#055B65';
const ACCENT = '#1BD488';
const AMBER = '#E8A838';
const DANGER = '#E11D48';
const MUTED = '#5A7A7E';
const GRID = '#E2EEF0';

const STATUS_COLORS: Record<string, string> = {
  PRESENT: ACCENT,
  PARTIAL: AMBER,
  ABSENT: DANGER,
};

export type DailyHoursPoint = {
  label: string;
  shortLabel: string;
  hours: number;
  status: AttendanceDayStatus | null;
  isToday: boolean;
};

export function AttendanceHoursBarChart({ data }: { data: DailyHoursPoint[] }) {
  if (data.length === 0) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-[hsl(var(--ws-ink-muted))]">
        No hours logged yet. Clock in to start.
      </p>
    );
  }

  return (
    <div className="h-64 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID} />
          <XAxis
            dataKey="shortLabel"
            tick={{ fontSize: 11, fill: MUTED }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            allowDecimals
            tick={{ fontSize: 11, fill: MUTED }}
            axisLine={false}
            tickLine={false}
            unit="h"
          />
          <Tooltip
            formatter={(value: number) => [`${Number(value).toFixed(1)} hrs`, 'Hours']}
            labelFormatter={(_, payload) => {
              const row = payload?.[0]?.payload as DailyHoursPoint | undefined;
              return row?.label || '';
            }}
            contentStyle={{
              borderRadius: 12,
              border: `1px solid ${GRID}`,
              fontSize: 12,
            }}
          />
          <Bar dataKey="hours" name="Hours" radius={[6, 6, 0, 0]} barSize={18}>
            {data.map((row) => (
              <Cell
                key={row.label}
                fill={
                  row.isToday
                    ? PRIMARY
                    : row.status === 'PRESENT'
                      ? ACCENT
                      : row.status === 'PARTIAL'
                        ? AMBER
                        : PRIMARY
                }
                fillOpacity={row.isToday ? 1 : 0.85}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AttendanceStatusDonut({
  present,
  partial,
  absent,
}: {
  present: number;
  partial: number;
  absent: number;
}) {
  const rows = [
    { key: 'PRESENT', label: 'Present', count: present },
    { key: 'PARTIAL', label: 'Partial', count: partial },
    { key: 'ABSENT', label: 'Absent', count: absent },
  ].filter((r) => r.count > 0);

  if (rows.length === 0) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-[hsl(var(--ws-ink-muted))]">
        No day marks yet.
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
          <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-8">
        <div className="text-center">
          <p className="text-2xl font-semibold tabular-nums text-[hsl(var(--ws-ink))]">{total}</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[hsl(var(--ws-ink-muted))]">
            Days
          </p>
        </div>
      </div>
    </div>
  );
}
