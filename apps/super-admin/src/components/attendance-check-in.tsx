import { useAttendanceClock } from '@/hooks/use-attendance-clock';
import { Loader2 } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth';

/** Compact clock-in / clock-out control for the workspace header — no live timing. */
export function AttendanceCheckInControl() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { loading, checkedIn, acting, toggle, error } = useAttendanceClock();

  const attendanceHref =
    String(user?.role) === 'LEAD_EXECUTIVE' ? '/lead-portal/attendance' : '/sales/attendance';
  const onAttendancePage =
    pathname === '/sales/attendance' || pathname === '/lead-portal/attendance';

  if (loading) {
    return (
      <div className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-500">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Attendance
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {error ? (
        <span className="hidden max-w-[120px] truncate text-[11px] text-rose-600 sm:inline" title={error}>
          {error}
        </span>
      ) : null}
      {!onAttendancePage ? (
        <Link
          to={attendanceHref}
          className="hidden text-[11px] font-semibold text-slate-500 hover:text-slate-800 sm:inline"
        >
          Attendance
        </Link>
      ) : null}
      <button
        type="button"
        onClick={() => void toggle().catch(() => undefined)}
        disabled={acting}
        className={`inline-flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-semibold shadow-sm transition disabled:opacity-60 ${
          checkedIn
            ? 'bg-[#f4a261] text-[#3d2a12] hover:bg-[#e8954f]'
            : 'bg-[hsl(var(--ws-primary))] text-white hover:bg-[hsl(var(--ws-primary-hover))]'
        }`}
      >
        {acting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        <span className="relative flex h-2 w-2">
          <span
            className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
              checkedIn ? 'animate-ping bg-white' : 'bg-white/70'
            }`}
          />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
        </span>
        {checkedIn ? 'Clock-out' : 'Clock-in'}
      </button>
    </div>
  );
}
