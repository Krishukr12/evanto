import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  checkInAttendance,
  checkOutAttendance,
  fetchMyAttendanceHistory,
  fetchMyAttendanceStatus,
  type AttendanceDayStatus,
} from '@/lib/employees';

export type AttendanceSessionRow = {
  id: string;
  checkInAt: string;
  checkOutAt?: string | null;
  durationMs: number;
  isOpen: boolean;
};

const FULL_DAY_HOURS = 8;
const PARTIAL_HOURS = 5;

export function classifyDayFromHours(
  hours: number,
  hasSessions: boolean,
): AttendanceDayStatus | null {
  if (!hasSessions) return null;
  if (hours >= FULL_DAY_HOURS) return 'PRESENT';
  if (hours >= PARTIAL_HOURS) return 'PARTIAL';
  return 'ABSENT';
}

type AttendanceClockValue = {
  loading: boolean;
  acting: boolean;
  error: string | null;
  checkedIn: boolean;
  employeeCode: string | null;
  openSession: { id: string; checkInAt: string } | null;
  sessions: AttendanceSessionRow[];
  totalHours: number;
  now: Date;
  todaySessions: AttendanceSessionRow[];
  firstIn: string | null;
  lastOut: string | null;
  todayMs: number;
  elapsedMs: number;
  dayStatus: AttendanceDayStatus | null;
  refresh: () => Promise<void>;
  toggle: () => Promise<void>;
};

const AttendanceClockContext = createContext<AttendanceClockValue | null>(null);

function toDayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function AttendanceClockProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkedIn, setCheckedIn] = useState(false);
  const [employeeCode, setEmployeeCode] = useState<string | null>(null);
  const [openSession, setOpenSession] = useState<{
    id: string;
    checkInAt: string;
  } | null>(null);
  const [sessions, setSessions] = useState<AttendanceSessionRow[]>([]);
  const [totalHours, setTotalHours] = useState(0);
  const [now, setNow] = useState(() => new Date());

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [status, history] = await Promise.all([
        fetchMyAttendanceStatus(),
        fetchMyAttendanceHistory(),
      ]);
      setCheckedIn(status.isCheckedIn);
      setEmployeeCode(status.employeeCode || history.employeeCode || null);
      setOpenSession(status.openSession ?? null);
      setSessions(history.sessions || []);
      setTotalHours(history.totalHours || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attendance');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const toggle = useCallback(async () => {
    setActing(true);
    setError(null);
    try {
      if (checkedIn) await checkOutAttendance();
      else await checkInAttendance();
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
      throw err;
    } finally {
      setActing(false);
    }
  }, [checkedIn, refresh]);

  const value = useMemo(() => {
    const todayKey = toDayKey(now);
    const todaySessions = sessions.filter(
      (s) => toDayKey(new Date(s.checkInAt)) === todayKey,
    );
    const firstIn = todaySessions.length
      ? todaySessions.reduce(
          (min, s) => (new Date(s.checkInAt) < new Date(min) ? s.checkInAt : min),
          todaySessions[0]!.checkInAt,
        )
      : null;
    const lastOutClosed = todaySessions
      .filter((s) => s.checkOutAt)
      .map((s) => s.checkOutAt!)
      .sort()
      .at(-1);
    const todayMs = todaySessions.reduce((sum, s) => {
      if (s.isOpen || !s.checkOutAt) {
        return sum + Math.max(0, now.getTime() - new Date(s.checkInAt).getTime());
      }
      return sum + s.durationMs;
    }, 0);
    const elapsedMs = openSession
      ? Math.max(0, now.getTime() - new Date(openSession.checkInAt).getTime())
      : 0;
    const dayStatus = classifyDayFromHours(
      todayMs / 3_600_000,
      todaySessions.length > 0,
    );

    return {
      loading,
      acting,
      error,
      checkedIn,
      employeeCode,
      openSession,
      sessions,
      totalHours,
      now,
      todaySessions,
      firstIn,
      lastOut: checkedIn ? null : lastOutClosed || null,
      todayMs,
      elapsedMs,
      dayStatus,
      refresh,
      toggle,
    };
  }, [
    acting,
    checkedIn,
    employeeCode,
    error,
    loading,
    now,
    openSession,
    refresh,
    sessions,
    totalHours,
    toggle,
  ]);

  return (
    <AttendanceClockContext.Provider value={value}>{children}</AttendanceClockContext.Provider>
  );
}

export function useAttendanceClock() {
  const ctx = useContext(AttendanceClockContext);
  if (!ctx) {
    throw new Error('useAttendanceClock must be used within AttendanceClockProvider');
  }
  return ctx;
}

export function formatClock(date: Date) {
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function formatTimeShort(iso: string | Date) {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDuration(ms: number) {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function formatDurationShort(ms: number) {
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h <= 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}
