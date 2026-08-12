import { prisma } from '@venue-manager/database';
import { logger } from '../lib/logger';
import { endOfIstDay, istDateKey } from '../lib/attendance-day-status';
import { logEmployeeActivity } from './employee.service';
import { syncLeadOnlineFromAttendance } from '../lib/user-presence';

/**
 * Auto clock-out any open sessions whose check-in IST day is before today (IST).
 * Check-out time = 23:59:59.999 IST on the check-in day.
 */
export async function runAttendanceMidnightCheckout() {
  const todayIst = istDateKey();
  const openSessions = await prisma.attendanceSession.findMany({
    where: { checkOutAt: null },
    include: {
      employee: { select: { id: true, employeeCode: true, userId: true } },
    },
  });

  let closed = 0;
  for (const session of openSessions) {
    const checkInDay = istDateKey(session.checkInAt);
    if (checkInDay >= todayIst) continue; // still today — leave open

    const checkOutAt = endOfIstDay(checkInDay);
    // Guard: never set checkout before check-in
    const finalOut =
      checkOutAt.getTime() > session.checkInAt.getTime()
        ? checkOutAt
        : new Date(session.checkInAt.getTime() + 60_000);

    await prisma.attendanceSession.update({
      where: { id: session.id },
      data: { checkOutAt: finalOut },
    });

    await logEmployeeActivity(
      session.employeeId,
      'ATTENDANCE_AUTO_CHECK_OUT',
      {
        sessionId: session.id,
        reason: 'MIDNIGHT_IST',
        checkInDay,
        checkOutAt: finalOut.toISOString(),
      },
      null,
    );
    await syncLeadOnlineFromAttendance(session.employeeId, false).catch(() => undefined);
    closed += 1;
  }

  return { scanned: openSessions.length, closed, todayIst };
}

export async function runAttendanceMidnightCheckoutSafely(source: string) {
  try {
    const result = await runAttendanceMidnightCheckout();
    if (result.closed > 0 || source === 'manual') {
      logger.info(
        `Attendance midnight checkout (${source}): closed=${result.closed} scanned=${result.scanned} day=${result.todayIst}`,
      );
    }
    return result;
  } catch (err) {
    logger.error(
      `Attendance midnight checkout error (${source}): ${
        err instanceof Error ? err.message : 'unknown'
      }`,
    );
    return null;
  }
}
