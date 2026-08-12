import { Prisma, prisma } from '@venue-manager/database';
import { AppError } from '../lib/errors';
import { parseUserAgent } from '../lib/user-agent';
import {
  attendanceDayWeight,
  classifyAttendanceDay,
  type AttendanceDayStatus,
} from '../lib/attendance-day-status';
import { logEmployeeActivity } from './employee.service';
import { runAttendanceMidnightCheckout } from './attendance-midnight-sweep.service';
import { syncLeadOnlineFromAttendance } from '../lib/user-presence';

export type AttendanceRange = {
  from?: string;
  to?: string;
};

export type CheckInMeta = {
  ip?: string;
  userAgent?: string;
  source?: 'PORTAL' | 'ADMIN';
};

function parseRange(range: AttendanceRange): { from?: Date; to?: Date } {
  const out: { from?: Date; to?: Date } = {};
  if (range.from) {
    const d = new Date(range.from);
    if (Number.isNaN(d.getTime())) throw AppError.badRequest('Invalid from date');
    d.setHours(0, 0, 0, 0);
    out.from = d;
  }
  if (range.to) {
    const d = new Date(range.to);
    if (Number.isNaN(d.getTime())) throw AppError.badRequest('Invalid to date');
    d.setHours(23, 59, 59, 999);
    out.to = d;
  }
  return out;
}

function startOfLocalDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfLocalDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function sessionDurationMs(checkInAt: Date, checkOutAt: Date | null, now = new Date()) {
  const end = checkOutAt ?? now;
  return Math.max(0, end.getTime() - checkInAt.getTime());
}

function averageTimeOfDay(dates: Date[]): string | null {
  if (dates.length === 0) return null;
  const totalMinutes = dates.reduce((sum, d) => sum + d.getHours() * 60 + d.getMinutes(), 0);
  const avg = Math.round(totalMinutes / dates.length);
  const hh = String(Math.floor(avg / 60)).padStart(2, '0');
  const mm = String(avg % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export class AttendanceService {
  async requireEmployeeByUserId(userId: string) {
    const employee = await prisma.employee.findFirst({
      where: { userId, deletedAt: null },
    });
    if (!employee) throw AppError.notFound('Employee profile not found');
    if (employee.status !== 'ACTIVE') {
      throw AppError.forbidden('Employee account is not active');
    }
    return employee;
  }

  async getStatusForUser(userId: string) {
    // Close any overnight open punches before reading status
    await runAttendanceMidnightCheckout().catch(() => undefined);

    const employee = await this.requireEmployeeByUserId(userId);
    const dayStart = startOfLocalDay();
    const dayEnd = endOfLocalDay();

    const [open, todaySessions] = await Promise.all([
      prisma.attendanceSession.findFirst({
        where: { employeeId: employee.id, checkOutAt: null },
        orderBy: { checkInAt: 'desc' },
      }),
      prisma.attendanceSession.findMany({
        where: {
          employeeId: employee.id,
          checkInAt: { gte: dayStart, lte: dayEnd },
        },
        orderBy: { checkInAt: 'asc' },
      }),
    ]);

    const now = new Date();
    const todayMs = todaySessions.reduce(
      (sum, s) => sum + sessionDurationMs(s.checkInAt, s.checkOutAt, now),
      0,
    );
    const todayHours = Math.round((todayMs / 3_600_000) * 100) / 100;
    const dayStatus =
      todaySessions.length > 0 ? classifyAttendanceDay(todayHours) : null;

    return {
      employeeId: employee.id,
      employeeCode: employee.employeeCode,
      isCheckedIn: Boolean(open),
      openSession: open,
      todaySession: todaySessions[todaySessions.length - 1] ?? null,
      todaySessions,
      todayHours,
      dayStatus,
      dayRules: { presentHours: 8, partialHours: 5 },
      punchCountToday: todaySessions.length,
      canCheckIn: !open,
      canCheckOut: Boolean(open),
    };
  }

  async checkIn(userId: string, meta?: CheckInMeta) {
    const employee = await this.requireEmployeeByUserId(userId);
    const open = await prisma.attendanceSession.findFirst({
      where: { employeeId: employee.id, checkOutAt: null },
    });
    if (open) throw AppError.conflict('Already checked in. Clock out before starting a new session.');

    const ua = parseUserAgent(meta?.userAgent);
    const session = await prisma.attendanceSession.create({
      data: {
        employeeId: employee.id,
        checkInAt: new Date(),
        checkInIp: meta?.ip,
        checkInBrowser: ua.browser,
        checkInOs: ua.os,
        checkInUserAgent: meta?.userAgent,
        source: meta?.source ?? 'PORTAL',
      },
    });

    await logEmployeeActivity(
      employee.id,
      'ATTENDANCE_CHECK_IN',
      {
        sessionId: session.id,
        ip: meta?.ip,
        browser: ua.browser,
        os: ua.os,
      },
      userId,
    );
    await syncLeadOnlineFromAttendance(employee.id, true).catch(() => undefined);

    return session;
  }

  async checkOut(userId: string, meta?: { ip?: string }) {
    const employee = await this.requireEmployeeByUserId(userId);
    const open = await prisma.attendanceSession.findFirst({
      where: { employeeId: employee.id, checkOutAt: null },
      orderBy: { checkInAt: 'desc' },
    });
    if (!open) throw AppError.badRequest('Cannot check out without checking in');

    const session = await prisma.attendanceSession.update({
      where: { id: open.id },
      data: {
        checkOutAt: new Date(),
        checkOutIp: meta?.ip,
      },
    });

    const durationMs = sessionDurationMs(session.checkInAt, session.checkOutAt);
    await logEmployeeActivity(
      employee.id,
      'ATTENDANCE_CHECK_OUT',
      {
        sessionId: session.id,
        ip: meta?.ip,
        durationMs,
        workingHours: Math.round((durationMs / 3_600_000) * 100) / 100,
      },
      userId,
    );
    await syncLeadOnlineFromAttendance(employee.id, false).catch(() => undefined);

    return {
      ...session,
      durationMs,
      workingHours: Math.round((durationMs / 3_600_000) * 100) / 100,
    };
  }

  async historyForUser(userId: string, range: AttendanceRange = {}) {
    const employee = await this.requireEmployeeByUserId(userId);
    return this.historyForEmployee(employee.id, range);
  }

  async historyForEmployee(employeeId: string, range: AttendanceRange = {}) {
    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, deletedAt: null },
    });
    if (!employee) throw AppError.notFound('Employee not found');

    const { from, to } = parseRange(range);
    const where: Prisma.AttendanceSessionWhereInput = { employeeId };
    if (from || to) {
      where.checkInAt = {};
      if (from) where.checkInAt.gte = from;
      if (to) where.checkInAt.lte = to;
    }

    const sessions = await prisma.attendanceSession.findMany({
      where,
      orderBy: { checkInAt: 'desc' },
      take: 500,
    });

    const now = new Date();
    const totalMs = sessions.reduce(
      (sum, s) => sum + sessionDurationMs(s.checkInAt, s.checkOutAt, now),
      0,
    );

    const byMonth = new Map<string, { days: Set<string>; ms: number }>();
    for (const s of sessions) {
      const monthKey = `${s.checkInAt.getFullYear()}-${String(s.checkInAt.getMonth() + 1).padStart(2, '0')}`;
      const dayKey = s.checkInAt.toISOString().slice(0, 10);
      if (!byMonth.has(monthKey)) byMonth.set(monthKey, { days: new Set(), ms: 0 });
      const bucket = byMonth.get(monthKey)!;
      bucket.days.add(dayKey);
      bucket.ms += sessionDurationMs(s.checkInAt, s.checkOutAt, now);
    }

    return {
      employeeId,
      employeeCode: employee.employeeCode,
      sessions: sessions.map((s) => ({
        ...s,
        durationMs: sessionDurationMs(s.checkInAt, s.checkOutAt, now),
        isOpen: !s.checkOutAt,
      })),
      totalDurationMs: totalMs,
      totalHours: Math.round((totalMs / 3_600_000) * 100) / 100,
      monthly: Array.from(byMonth.entries()).map(([month, v]) => ({
        month,
        daysPresent: v.days.size,
        totalHours: Math.round((v.ms / 3_600_000) * 100) / 100,
      })),
    };
  }

  /** Super Admin attendance dashboard snapshot. */
  async adminDashboard(range: AttendanceRange = {}) {
    await runAttendanceMidnightCheckout().catch(() => undefined);

    const employees = await prisma.employee.findMany({
      where: {
        deletedAt: null,
        role: { in: ['SALES_EXECUTIVE', 'LEAD_EXECUTIVE'] },
        status: { in: ['ACTIVE', 'SUSPENDED'] },
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            role: true,
            status: true,
            lastLoginAt: true,
          },
        },
        attendanceSessions: {
          where: { checkOutAt: null },
          orderBy: { checkInAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { employeeCode: 'asc' },
    });

    const { from, to } = parseRange(range);
    const periodFrom =
      from ??
      (() => {
        const d = new Date();
        d.setDate(d.getDate() - 7);
        d.setHours(0, 0, 0, 0);
        return d;
      })();
    const periodTo = to ?? new Date();

    const dayStart = startOfLocalDay();
    const dayEnd = endOfLocalDay();

    const [periodSessions, todaySessions] = await Promise.all([
      prisma.attendanceSession.findMany({
        where: {
          employeeId: { in: employees.map((e) => e.id) },
          checkInAt: { gte: periodFrom, lte: periodTo },
        },
      }),
      prisma.attendanceSession.findMany({
        where: {
          employeeId: { in: employees.map((e) => e.id) },
          checkInAt: { gte: dayStart, lte: dayEnd },
        },
      }),
    ]);

    const hoursByEmployee = new Map<string, number>();
    const hoursByEmployeeDay = new Map<string, Map<string, number>>();
    for (const s of periodSessions) {
      const ms = sessionDurationMs(s.checkInAt, s.checkOutAt);
      hoursByEmployee.set(s.employeeId, (hoursByEmployee.get(s.employeeId) || 0) + ms);
      const dayKey = localDateKey(s.checkInAt);
      if (!hoursByEmployeeDay.has(s.employeeId)) {
        hoursByEmployeeDay.set(s.employeeId, new Map());
      }
      const dayMap = hoursByEmployeeDay.get(s.employeeId)!;
      dayMap.set(dayKey, (dayMap.get(dayKey) || 0) + ms / 3_600_000);
    }
    const daysPresent = new Map<string, Set<string>>();
    for (const [empId, dayMap] of hoursByEmployeeDay) {
      const present = new Set<string>();
      for (const [day, hours] of dayMap) {
        if (classifyAttendanceDay(hours) === 'PRESENT') present.add(day);
      }
      daysPresent.set(empId, present);
    }

    const now = new Date();
    const todayHoursByEmployee = new Map<string, number>();
    for (const s of todaySessions) {
      const hrs = sessionDurationMs(s.checkInAt, s.checkOutAt, now) / 3_600_000;
      todayHoursByEmployee.set(
        s.employeeId,
        (todayHoursByEmployee.get(s.employeeId) || 0) + hrs,
      );
    }

    const punchedToday = new Set(todaySessions.map((s) => s.employeeId));
    const periodDays = Math.max(
      1,
      Math.ceil((periodTo.getTime() - periodFrom.getTime()) / 86_400_000),
    );

    const currentlyWorking = employees.filter((e) => e.attendanceSessions.length > 0);
    const presentToday = employees.filter((e) => {
      const h = todayHoursByEmployee.get(e.id) || 0;
      return punchedToday.has(e.id) && classifyAttendanceDay(h) === 'PRESENT';
    });
    const partialToday = employees.filter((e) => {
      const h = todayHoursByEmployee.get(e.id) || 0;
      return punchedToday.has(e.id) && classifyAttendanceDay(h) === 'PARTIAL';
    });
    const shortToday = employees.filter((e) => {
      const h = todayHoursByEmployee.get(e.id) || 0;
      return punchedToday.has(e.id) && classifyAttendanceDay(h) === 'ABSENT';
    });
    const absentToday = employees.filter(
      (e) => e.status === 'ACTIVE' && !punchedToday.has(e.id),
    );
    const checkedOutToday = employees.filter(
      (e) => punchedToday.has(e.id) && e.attendanceSessions.length === 0,
    );

    return {
      periodFrom,
      periodTo,
      periodDays,
      today: {
        present: presentToday.length,
        partial: partialToday.length,
        short: shortToday.length,
        absent: absentToday.length,
        checkedIn: currentlyWorking.length,
        checkedOut: checkedOutToday.length,
        currentlyWorking: currentlyWorking.length,
        lateCheckIn: 0, // future-ready
      },
      rules: {
        presentHours: 8,
        partialHours: 5,
        note: 'PRESENT ≥8h · PARTIAL ≥5h · ABSENT <5h. Open sessions auto clock-out at IST midnight.',
      },
      totals: {
        employees: employees.length,
        checkedInNow: currentlyWorking.length,
        checkedOutNow: employees.length - currentlyWorking.length,
        presentToday: presentToday.length,
        partialToday: partialToday.length,
        absentToday: absentToday.length,
      },
      rows: employees.map((e) => {
        const hoursMs = hoursByEmployee.get(e.id) || 0;
        const presentDays = daysPresent.get(e.id)?.size || 0;
        const todayHours = Math.round((todayHoursByEmployee.get(e.id) || 0) * 100) / 100;
        const todayStatus = punchedToday.has(e.id)
          ? classifyAttendanceDay(todayHours)
          : null;
        return {
          id: e.id,
          employeeCode: e.employeeCode,
          role: e.role,
          status: e.status,
          user: e.user,
          isCheckedIn: e.attendanceSessions.length > 0,
          openSession: e.attendanceSessions[0] ?? null,
          todayHours,
          todayStatus,
          presentToday: todayStatus === 'PRESENT',
          partialToday: todayStatus === 'PARTIAL',
          hoursWorked: Math.round((hoursMs / 3_600_000) * 100) / 100,
          daysPresent: presentDays,
          daysAbsent: Math.max(0, periodDays - presentDays),
          attendancePercent: Math.round((presentDays / periodDays) * 1000) / 10,
          lastLoginAt: e.user.lastLoginAt,
        };
      }),
    };
  }

  async employeeReportMetrics(employeeId: string, range: AttendanceRange = {}) {
    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, deletedAt: null },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            role: true,
            status: true,
            lastLoginAt: true,
          },
        },
      },
    });
    if (!employee) throw AppError.notFound('Employee not found');

    const history = await this.historyForEmployee(employeeId, range);
    const periodDays = Math.max(1, history.monthly.reduce((s, m) => s + 30, 0) || 30);
    const explicitRange = parseRange(range);
    const days =
      explicitRange.from && explicitRange.to
        ? Math.max(
            1,
            Math.ceil(
              (explicitRange.to.getTime() - explicitRange.from.getTime()) / 86_400_000,
            ),
          )
        : 30;

    const presentDays = new Set(
      history.sessions.map((s) => s.checkInAt.toISOString().slice(0, 10)),
    ).size;

    const loginRows = await prisma.loginHistory.findMany({
      where: { userId: employee.userId, success: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    const lastActivity = await prisma.employeeActivity.findFirst({
      where: { employeeId },
      orderBy: { createdAt: 'desc' },
    });

    return {
      employeeId: employee.id,
      employeeCode: employee.employeeCode,
      name: `${employee.user.firstName} ${employee.user.lastName}`,
      role: employee.role,
      status: employee.status,
      joiningDate: employee.joiningDate,
      attendancePercent: Math.round((presentDays / days) * 1000) / 10,
      daysPresent: presentDays,
      daysAbsent: Math.max(0, days - presentDays),
      averageLoginTime: averageTimeOfDay(loginRows.map((r) => r.createdAt)),
      averageLogoutTime: averageTimeOfDay(
        loginRows.filter((r) => r.logoutAt).map((r) => r.logoutAt!),
      ),
      totalWorkingHours: history.totalHours,
      lastLogin: employee.user.lastLoginAt,
      lastActivity: lastActivity?.createdAt ?? null,
      lastActivityAction: lastActivity?.action ?? null,
      periodDays: days || periodDays,
    };
  }

  async exportAttendanceCsv(range: AttendanceRange = {}) {
    const dash = await this.adminDashboard(range);
    const header = [
      'employeeCode',
      'name',
      'email',
      'role',
      'status',
      'presentToday',
      'isCheckedIn',
      'hoursWorked',
      'daysPresent',
      'daysAbsent',
      'attendancePercent',
    ];
    const lines = [header.join(',')];
    for (const row of dash.rows) {
      lines.push(
        [
          csvEscape(row.employeeCode),
          csvEscape(`${row.user.firstName} ${row.user.lastName}`),
          csvEscape(row.user.email),
          csvEscape(row.role),
          csvEscape(row.status),
          row.presentToday ? 'yes' : 'no',
          row.isCheckedIn ? 'yes' : 'no',
          String(row.hoursWorked),
          String(row.daysPresent),
          String(row.daysAbsent),
          String(row.attendancePercent),
        ].join(','),
      );
    }
    return lines.join('\n');
  }

  async exportLoginHistoryCsv(employeeId: string) {
    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, deletedAt: null },
      include: { user: { select: { email: true, firstName: true, lastName: true } } },
    });
    if (!employee) throw AppError.notFound('Employee not found');

    const rows = await prisma.loginHistory.findMany({
      where: { userId: employee.userId },
      orderBy: { createdAt: 'desc' },
      take: 1000,
    });

    const header = [
      'employeeCode',
      'email',
      'success',
      'ipAddress',
      'browser',
      'os',
      'device',
      'userAgent',
      'loginAt',
      'logoutAt',
    ];
    const lines = [header.join(',')];
    for (const row of rows) {
      lines.push(
        [
          csvEscape(employee.employeeCode),
          csvEscape(employee.user.email),
          row.success ? 'yes' : 'no',
          csvEscape(row.ipAddress || ''),
          csvEscape(row.browser || ''),
          csvEscape(row.os || ''),
          csvEscape(row.device || ''),
          csvEscape(row.userAgent || ''),
          csvEscape(row.createdAt.toISOString()),
          csvEscape(row.logoutAt?.toISOString() || ''),
        ].join(','),
      );
    }
    return lines.join('\n');
  }

  /** Month calendar report for all staff — YYYY-MM. */
  async monthlyReport(month: string) {
    await runAttendanceMidnightCheckout().catch(() => undefined);

    const { from, to, daysInMonth, year, monthIndex } = parseMonthBounds(month);

    const employees = await prisma.employee.findMany({
      where: {
        deletedAt: null,
        role: { in: ['SALES_EXECUTIVE', 'LEAD_EXECUTIVE'] },
        status: { in: ['ACTIVE', 'SUSPENDED'] },
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            role: true,
            status: true,
          },
        },
      },
      orderBy: { employeeCode: 'asc' },
    });

    const sessions = await prisma.attendanceSession.findMany({
      where: {
        employeeId: { in: employees.map((e) => e.id) },
        checkInAt: { gte: from, lte: to },
      },
      orderBy: { checkInAt: 'asc' },
    });

    const now = new Date();
    type DayAgg = {
      date: string;
      firstIn: string | null;
      lastOut: string | null;
      hours: number;
      sessions: number;
    };

    const byEmployee = new Map<string, Map<string, DayAgg>>();
    for (const s of sessions) {
      const dayKey = localDateKey(s.checkInAt);
      if (!byEmployee.has(s.employeeId)) byEmployee.set(s.employeeId, new Map());
      const dayMap = byEmployee.get(s.employeeId)!;
      if (!dayMap.has(dayKey)) {
        dayMap.set(dayKey, {
          date: dayKey,
          firstIn: s.checkInAt.toISOString(),
          lastOut: s.checkOutAt?.toISOString() ?? null,
          hours: 0,
          sessions: 0,
        });
      }
      const day = dayMap.get(dayKey)!;
      day.sessions += 1;
      day.hours += sessionDurationMs(s.checkInAt, s.checkOutAt, now) / 3_600_000;
      if (!day.firstIn || s.checkInAt < new Date(day.firstIn)) {
        day.firstIn = s.checkInAt.toISOString();
      }
      if (s.checkOutAt) {
        if (!day.lastOut || s.checkOutAt > new Date(day.lastOut)) {
          day.lastOut = s.checkOutAt.toISOString();
        }
      }
    }

    const dayKeys = Array.from({ length: daysInMonth }, (_, i) => {
      const d = i + 1;
      return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    });

    // Weekdays in month (Mon–Fri) for attendance %
    const workingDayKeys = dayKeys.filter((key) => {
      const [y, m, d] = key.split('-').map(Number);
      const wd = new Date(y!, m! - 1, d!).getDay();
      return wd !== 0 && wd !== 6;
    });

    const rows = employees.map((e) => {
      const dayMap = byEmployee.get(e.id) || new Map();
      const days = dayKeys.map((date) => {
        const agg = dayMap.get(date);
        const hours = agg ? Math.round(agg.hours * 100) / 100 : 0;
        const hasPunch = Boolean(agg && agg.sessions > 0);
        const status: AttendanceDayStatus = hasPunch
          ? classifyAttendanceDay(hours)
          : 'ABSENT';
        return {
          date,
          present: status === 'PRESENT',
          partial: status === 'PARTIAL',
          status,
          firstIn: agg?.firstIn ?? null,
          lastOut: agg?.lastOut ?? null,
          hours,
          sessions: agg?.sessions ?? 0,
        };
      });

      const daysPresent = days.filter((d) => d.status === 'PRESENT').length;
      const daysPartial = days.filter((d) => d.status === 'PARTIAL').length;
      const daysAbsentMarked = days.filter(
        (d) => d.sessions > 0 && d.status === 'ABSENT',
      ).length;
      const totalHours = Math.round(days.reduce((s, d) => s + d.hours, 0) * 100) / 100;

      const workingWeight = workingDayKeys.reduce((sum, date) => {
        const day = days.find((d) => d.date === date);
        return sum + attendanceDayWeight(day?.status ?? 'ABSENT');
      }, 0);
      const workingAbsent = Math.max(
        0,
        workingDayKeys.length -
          days.filter(
            (d) =>
              workingDayKeys.includes(d.date) &&
              (d.status === 'PRESENT' || d.status === 'PARTIAL'),
          ).length,
      );

      return {
        id: e.id,
        employeeCode: e.employeeCode,
        role: e.role,
        status: e.status,
        user: e.user,
        daysPresent,
        daysPartial,
        daysAbsent: workingAbsent,
        daysShort: daysAbsentMarked,
        workingDays: workingDayKeys.length,
        totalHours,
        attendancePercent:
          workingDayKeys.length > 0
            ? Math.round((workingWeight / workingDayKeys.length) * 1000) / 10
            : 0,
        days,
      };
    });

    return {
      month,
      from,
      to,
      daysInMonth,
      dayKeys,
      workingDays: workingDayKeys.length,
      rules: {
        presentHours: 8,
        partialHours: 5,
        note: 'PRESENT ≥8h · PARTIAL ≥5h · ABSENT <5h. Open sessions auto clock-out at IST midnight.',
      },
      totals: {
        employees: rows.length,
        avgAttendancePercent:
          rows.length > 0
            ? Math.round(
                (rows.reduce((s, r) => s + r.attendancePercent, 0) / rows.length) * 10,
              ) / 10
            : 0,
        totalHours: Math.round(rows.reduce((s, r) => s + r.totalHours, 0) * 100) / 100,
      },
      rows,
    };
  }

  async exportMonthlyCsv(month: string) {
    const report = await this.monthlyReport(month);
    const header = [
      'employeeCode',
      'name',
      'email',
      'role',
      'daysPresent',
      'daysPartial',
      'daysAbsent',
      'workingDays',
      'totalHours',
      'attendancePercent',
      ...report.dayKeys.map((d) => d.slice(8)),
    ];
    const lines = [header.join(',')];
    for (const row of report.rows) {
      lines.push(
        [
          csvEscape(row.employeeCode),
          csvEscape(`${row.user.firstName} ${row.user.lastName}`),
          csvEscape(row.user.email),
          csvEscape(row.role),
          String(row.daysPresent),
          String(row.daysPartial),
          String(row.daysAbsent),
          String(row.workingDays),
          String(row.totalHours),
          String(row.attendancePercent),
          ...row.days.map((d) => {
            if (d.sessions === 0) return '';
            if (d.status === 'PRESENT') return `P:${d.hours}`;
            if (d.status === 'PARTIAL') return `H:${d.hours}`;
            return `A:${d.hours}`;
          }),
        ].join(','),
      );
    }
    return lines.join('\n');
  }

  /** Template for monthly import. */
  monthlyImportTemplate(month?: string) {
    const m = month && /^\d{4}-\d{2}$/.test(month) ? month : currentMonthKey();
    const { year, monthIndex, daysInMonth } = parseMonthBounds(m);
    const sampleDay = `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`;
    const lines = [
      'employeeCode,date,checkIn,checkOut',
      `EMP-000001,${sampleDay},10:00,19:00`,
      `EMP-000001,${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(Math.min(2, daysInMonth)).padStart(2, '0')},09:30,18:30`,
      '# Times are IST (24h HH:mm). One row = one punch session. Omit checkOut for open shift.',
      '# Import replaces existing sessions on the same date for that employee when replaceExisting=true.',
    ];
    return lines.join('\n');
  }

  async importMonthlyCsv(
    adminId: string,
    csv: string,
    options: { replaceExisting?: boolean } = {},
  ) {
    const replaceExisting = options.replaceExisting !== false;
    const rows = parseSimpleCsv(csv).filter((r) => r.length && !r[0]!.startsWith('#'));
    if (rows.length < 2) {
      throw AppError.badRequest('CSV must include a header and at least one data row');
    }

    const header = rows[0]!.map((h) => h.trim().toLowerCase().replace(/\s+/g, ''));
    const col = (names: string[]) => {
      for (const n of names) {
        const i = header.indexOf(n);
        if (i >= 0) return i;
      }
      return -1;
    };
    const codeIdx = col(['employeecode', 'empid', 'employeeid', 'code']);
    const dateIdx = col(['date', 'day', 'attendancedate']);
    const inIdx = col(['checkin', 'checkinat', 'clockin', 'intime', 'in']);
    const outIdx = col(['checkout', 'checkoutat', 'clockout', 'outtime', 'out']);

    if (codeIdx < 0 || dateIdx < 0 || inIdx < 0) {
      throw AppError.badRequest(
        'CSV requires columns: employeeCode, date, checkIn (optional: checkOut)',
      );
    }

    const employees = await prisma.employee.findMany({
      where: { deletedAt: null, role: { in: ['SALES_EXECUTIVE', 'LEAD_EXECUTIVE'] } },
      select: { id: true, employeeCode: true },
    });
    const byCode = new Map(employees.map((e) => [e.employeeCode.toUpperCase(), e]));

    type ParsedRow = {
      line: number;
      employeeId: string;
      employeeCode: string;
      date: string;
      checkInAt: Date;
      checkOutAt: Date | null;
    };

    const parsed: ParsedRow[] = [];
    const errors: string[] = [];

    for (let i = 1; i < rows.length; i++) {
      const line = i + 1;
      const cells = rows[i]!;
      if (cells.every((c) => !c.trim())) continue;

      const code = (cells[codeIdx] || '').trim().toUpperCase();
      const dateRaw = (cells[dateIdx] || '').trim();
      const checkInRaw = (cells[inIdx] || '').trim();
      const checkOutRaw = outIdx >= 0 ? (cells[outIdx] || '').trim() : '';

      if (!code || !dateRaw || !checkInRaw) {
        errors.push(`Line ${line}: employeeCode, date, and checkIn are required`);
        continue;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateRaw)) {
        errors.push(`Line ${line}: date must be YYYY-MM-DD`);
        continue;
      }
      const emp = byCode.get(code);
      if (!emp) {
        errors.push(`Line ${line}: unknown employeeCode ${code}`);
        continue;
      }

      let checkInAt: Date;
      let checkOutAt: Date | null = null;
      try {
        checkInAt = parseIstDateTime(dateRaw, checkInRaw);
        if (checkOutRaw) {
          checkOutAt = parseIstDateTime(dateRaw, checkOutRaw);
          if (checkOutAt <= checkInAt) {
            // overnight checkout — add 1 day
            checkOutAt = new Date(checkOutAt.getTime() + 86_400_000);
          }
        }
      } catch {
        errors.push(`Line ${line}: invalid checkIn/checkOut time (use HH:mm)`);
        continue;
      }

      parsed.push({
        line,
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        date: dateRaw,
        checkInAt,
        checkOutAt,
      });
    }

    if (errors.length && parsed.length === 0) {
      throw AppError.badRequest(`Import failed: ${errors.slice(0, 8).join('; ')}`);
    }

    let deleted = 0;
    let created = 0;

    await prisma.$transaction(async (tx) => {
      if (replaceExisting) {
        const keys = new Map<string, { employeeId: string; from: Date; to: Date }>();
        for (const row of parsed) {
          const key = `${row.employeeId}|${row.date}`;
          if (keys.has(key)) continue;
          const from = parseIstDateTime(row.date, '00:00');
          const to = parseIstDateTime(row.date, '23:59:59');
          keys.set(key, { employeeId: row.employeeId, from, to });
        }
        for (const { employeeId, from, to } of keys.values()) {
          const res = await tx.attendanceSession.deleteMany({
            where: {
              employeeId,
              checkInAt: { gte: from, lte: to },
            },
          });
          deleted += res.count;
        }
      }

      for (const row of parsed) {
        await tx.attendanceSession.create({
          data: {
            employeeId: row.employeeId,
            checkInAt: row.checkInAt,
            checkOutAt: row.checkOutAt,
            source: 'ADMIN',
          },
        });
        created += 1;
      }
    });

    // Activity log (best-effort, one summary)
    const uniqueEmployees = [...new Set(parsed.map((p) => p.employeeId))];
    for (const employeeId of uniqueEmployees.slice(0, 50)) {
      await logEmployeeActivity(
        employeeId,
        'ATTENDANCE_IMPORTED',
        { created: parsed.filter((p) => p.employeeId === employeeId).length, adminId },
        adminId,
      );
    }

    return {
      created,
      deleted,
      rowsParsed: parsed.length,
      errors: errors.slice(0, 20),
      employeeCount: uniqueEmployees.length,
    };
  }
}

function parseMonthBounds(month: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw AppError.badRequest('month must be YYYY-MM');
  }
  const [y, m] = month.split('-').map(Number);
  const year = y!;
  const monthIndex = m! - 1;
  if (monthIndex < 0 || monthIndex > 11) throw AppError.badRequest('Invalid month');
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const from = new Date(`${month}-01T00:00:00+05:30`);
  const to = new Date(
    `${month}-${String(daysInMonth).padStart(2, '0')}T23:59:59.999+05:30`,
  );
  return { from, to, daysInMonth, year, monthIndex };
}

function currentMonthKey() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
}

/** Local calendar day key (IST-oriented via offset on stored UTC). */
function localDateKey(d: Date) {
  // Format in Asia/Kolkata
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

function parseIstDateTime(date: string, time: string): Date {
  const t = time.includes(':') ? time : `${time}:00`;
  const parts = t.split(':');
  const hh = parts[0]!.padStart(2, '0');
  const mm = (parts[1] || '00').padStart(2, '0');
  const ss = (parts[2] || '00').padStart(2, '0');
  const iso = `${date}T${hh}:${mm}:${ss}+05:30`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) throw new Error('invalid');
  return d;
}

function parseSimpleCsv(content: string): string[][] {
  const rows: string[][] = [];
  let current = '';
  let row: string[] = [];
  let inQuotes = false;
  for (let i = 0; i < content.length; i++) {
    const char = content[i]!;
    const next = content[i + 1];
    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push(current);
      current = '';
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') i++;
      row.push(current);
      current = '';
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else {
      current += char;
    }
  }
  row.push(current);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

function csvEscape(value: string) {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export const attendanceService = new AttendanceService();
