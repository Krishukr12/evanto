import { prisma, type Prisma } from '@venue-manager/database';

type Db = Prisma.TransactionClient | typeof prisma;

export const salesGallerySelect = (take?: number) =>
  ({
    select: {
      images: {
        where: { deletedAt: null },
        orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }],
        ...(take != null ? { take } : {}),
      },
    },
  }) as const;

type NestedImage = {
  id?: string;
  url: string;
  caption?: string | null;
  isPrimary?: boolean;
  sortOrder?: number;
  publicId?: string | null;
};

/** Prefer venue_images; if empty, use the sales/owner business gallery. */
export function withSalesGallery<
  T extends { images?: NestedImage[]; business?: { images?: NestedImage[] } | null },
>(venue: T): Omit<T, 'business'> & { images: NestedImage[] } {
  const { business, ...rest } = venue;
  const images =
    venue.images && venue.images.length > 0 ? venue.images : business?.images || [];
  return { ...rest, images };
}

export async function syncVenueImagesFromBusiness(
  db: Db,
  venueId: string,
  businessId: string,
) {
  const images = await db.businessImage.findMany({
    where: { businessId, deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  await db.venueImage.deleteMany({ where: { venueId } });
  if (!images.length) return;
  await db.venueImage.createMany({
    data: images.map((img, idx) => ({
      venueId,
      url: img.url,
      publicId: img.publicId,
      caption: img.caption,
      isPrimary: img.isPrimary,
      sortOrder: idx,
    })),
  });
}

export async function syncLinkedVenueGallery(businessId: string) {
  const venue = await prisma.venue.findFirst({
    where: { businessId, deletedAt: null },
    select: { id: true },
  });
  if (!venue) return;
  await syncVenueImagesFromBusiness(prisma, venue.id, businessId);
}
