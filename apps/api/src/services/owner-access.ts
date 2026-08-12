import { prisma } from '@venue-manager/database';

/**
 * Businesses the user can operate in CRM:
 * - primary business.ownerId match, or
 * - ACTIVE org membership as OWNER / ADMIN on the business organization
 */
export async function getAccessibleBusinessIds(userId: string): Promise<string[]> {
  const memberOrgs = await prisma.organizationMember.findMany({
    where: {
      userId,
      status: 'ACTIVE',
      role: { in: ['OWNER', 'ADMIN'] },
    },
    select: { organizationId: true },
  });
  const orgIds = memberOrgs.map((m) => m.organizationId);

  const businesses = await prisma.business.findMany({
    where: {
      deletedAt: null,
      OR: [
        { ownerId: userId },
        ...(orgIds.length > 0 ? [{ organizationId: { in: orgIds } }] : []),
      ],
    },
    select: { id: true },
  });

  return businesses.map((b) => b.id);
}

/** Prisma `where` fragment for Lead/Task/etc scoped to accessible businesses. */
export async function businessScopeForUser(userId: string, businessId?: string) {
  const ids = await getAccessibleBusinessIds(userId);
  if (businessId) {
    if (!ids.includes(businessId)) return { id: '__none__' };
    return { id: businessId };
  }
  if (ids.length === 0) return { id: '__none__' };
  return { id: { in: ids } };
}
