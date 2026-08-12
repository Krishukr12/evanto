import { prisma } from '@venue-manager/database';

/** User IDs that currently have a non-revoked, non-expired refresh token (= logged in). */
export async function getLoggedInUserIdSet(userIds: string[]): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  const rows = await prisma.refreshToken.findMany({
    where: {
      userId: { in: userIds },
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: { userId: true },
    distinct: ['userId'],
  });
  return new Set(rows.map((r) => r.userId));
}

export async function isUserLoggedIn(userId: string): Promise<boolean> {
  const set = await getLoggedInUserIdSet([userId]);
  return set.has(userId);
}

export async function syncLeadExecutiveOnlineFlag(userId: string, online: boolean) {
  await prisma.leadExecutiveProfile.updateMany({
    where: { userId },
    data: { isOnline: online },
  });
}

/** Sync Online from attendance: checked-in = online. */
export async function syncLeadOnlineFromAttendance(employeeId: string, online: boolean) {
  const employee = await prisma.employee.findFirst({
    where: { id: employeeId },
    select: { userId: true, role: true },
  });
  if (!employee || employee.role !== 'LEAD_EXECUTIVE') return;
  await syncLeadExecutiveOnlineFlag(employee.userId, online);
}
