import { prisma } from '@venue-manager/database';

/**
 * Live resource counters for LIMIT features that do not use period buckets.
 * Keyed by feature key from the catalog.
 */
export async function countResourceUsage(
  organizationId: string,
  featureKey: string,
): Promise<bigint | null> {
  switch (featureKey) {
    case 'venues.max':
      return BigInt(
        await prisma.business.count({
          where: { organizationId, deletedAt: null },
        }),
      );
    case 'staff.max':
      return BigInt(
        await prisma.businessStaff.count({
          where: {
            deletedAt: null,
            business: { organizationId, deletedAt: null },
          },
        }),
      );
    default:
      return null;
  }
}

export function isLiveResourceLimit(featureKey: string): boolean {
  return featureKey === 'venues.max' || featureKey === 'staff.max';
}
