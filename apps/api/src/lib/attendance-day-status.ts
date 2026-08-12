/** Attendance day classification (IST business day). */

export type AttendanceDayStatus = 'PRESENT' | 'PARTIAL' | 'ABSENT';

export const ATTENDANCE_FULL_DAY_HOURS = 8;
export const ATTENDANCE_PARTIAL_HOURS = 5;

export function classifyAttendanceDay(hours: number): AttendanceDayStatus {
  if (hours >= ATTENDANCE_FULL_DAY_HOURS) return 'PRESENT';
  if (hours >= ATTENDANCE_PARTIAL_HOURS) return 'PARTIAL';
  return 'ABSENT';
}

/** Weight for attendance %: Present=1, Partial=0.5, Absent=0. */
export function attendanceDayWeight(status: AttendanceDayStatus): number {
  if (status === 'PRESENT') return 1;
  if (status === 'PARTIAL') return 0.5;
  return 0;
}

export function istDateKey(d = new Date()): string {
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

/** End of IST calendar day for a YYYY-MM-DD key → Date. */
export function endOfIstDay(dateKey: string): Date {
  return new Date(`${dateKey}T23:59:59.999+05:30`);
}

export function startOfIstDay(dateKey: string): Date {
  return new Date(`${dateKey}T00:00:00.000+05:30`);
}
