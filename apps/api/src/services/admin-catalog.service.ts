import { prisma, UserRole } from '@venue-manager/database';
import { slugify } from '@venue-manager/utils';
import { AppError } from '../lib/errors';

export class AdminCatalogService {
  async listCustomers(opts: { page?: number; limit?: number; q?: string } = {}) {
    const page = opts.page || 1;
    const limit = Math.min(opts.limit || 30, 100);
    const skip = (page - 1) * limit;
    const where = {
      deletedAt: null,
      role: UserRole.CUSTOMER,
      ...(opts.q
        ? {
            OR: [
              { email: { contains: opts.q, mode: 'insensitive' as const } },
              { firstName: { contains: opts.q, mode: 'insensitive' as const } },
              { lastName: { contains: opts.q, mode: 'insensitive' as const } },
              { phone: { contains: opts.q } },
            ],
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          email: true,
          phone: true,
          firstName: true,
          lastName: true,
          status: true,
          createdAt: true,
          _count: { select: { bookings: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async listVenues(opts: { page?: number; limit?: number; q?: string } = {}) {
    const page = opts.page || 1;
    const limit = Math.min(opts.limit || 30, 100);
    const skip = (page - 1) * limit;
    const where = {
      deletedAt: null,
      ...(opts.q
        ? {
            OR: [
              { name: { contains: opts.q, mode: 'insensitive' as const } },
              { slug: { contains: opts.q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      prisma.venue.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          city: { select: { name: true, state: true } },
          owner: { select: { firstName: true, lastName: true, email: true } },
          images: { where: { isPrimary: true }, take: 1 },
        },
      }),
      prisma.venue.count({ where }),
    ]);

    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async listCities() {
    return prisma.city.findMany({ orderBy: { name: 'asc' } });
  }

  async createCity(data: {
    name: string;
    state: string;
    slug?: string;
    isPopular?: boolean;
  }) {
    const slug = data.slug || slugify(data.name);
    const exists = await prisma.city.findFirst({ where: { slug } });
    if (exists) throw AppError.conflict('City slug already exists');
    return prisma.city.create({
      data: {
        name: data.name,
        state: data.state,
        slug,
        isPopular: data.isPopular ?? false,
      },
    });
  }

  async updateCity(
    id: string,
    data: Partial<{ name: string; state: string; isPopular: boolean; slug: string }>,
  ) {
    const city = await prisma.city.findUnique({ where: { id } });
    if (!city) throw AppError.notFound('City not found');
    return prisma.city.update({ where: { id }, data });
  }

  async listAmenities() {
    return prisma.amenity.findMany({ orderBy: { name: 'asc' } });
  }

  async createAmenity(data: { name: string; icon?: string; category?: string }) {
    const exists = await prisma.amenity.findFirst({ where: { name: data.name } });
    if (exists) throw AppError.conflict('Amenity already exists');
    return prisma.amenity.create({ data });
  }

  async updateAmenity(
    id: string,
    data: Partial<{ name: string; icon: string; category: string }>,
  ) {
    const row = await prisma.amenity.findUnique({ where: { id } });
    if (!row) throw AppError.notFound('Amenity not found');
    return prisma.amenity.update({ where: { id }, data });
  }

  async listCoupons() {
    return prisma.coupon.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createCoupon(data: {
    code: string;
    description?: string;
    discountType: string;
    discountValue: number;
    minOrderValue?: number;
    maxDiscount?: number;
    usageLimit?: number;
    validFrom: string;
    validUntil: string;
    isActive?: boolean;
  }) {
    const code = data.code.trim().toUpperCase();
    const exists = await prisma.coupon.findFirst({ where: { code, deletedAt: null } });
    if (exists) throw AppError.conflict('Coupon code already exists');
    return prisma.coupon.create({
      data: {
        code,
        description: data.description,
        discountType: data.discountType,
        discountValue: data.discountValue,
        minOrderValue: data.minOrderValue,
        maxDiscount: data.maxDiscount,
        usageLimit: data.usageLimit,
        validFrom: new Date(data.validFrom),
        validUntil: new Date(data.validUntil),
        isActive: data.isActive ?? true,
      },
    });
  }

  async updateCoupon(
    id: string,
    data: Partial<{
      description: string;
      discountValue: number;
      isActive: boolean;
      usageLimit: number;
      validUntil: string;
    }>,
  ) {
    const row = await prisma.coupon.findFirst({ where: { id, deletedAt: null } });
    if (!row) throw AppError.notFound('Coupon not found');
    return prisma.coupon.update({
      where: { id },
      data: {
        description: data.description,
        discountValue: data.discountValue,
        isActive: data.isActive,
        usageLimit: data.usageLimit,
        validUntil: data.validUntil ? new Date(data.validUntil) : undefined,
      },
    });
  }

  async listSettings() {
    return prisma.systemConfig.findMany({ orderBy: { key: 'asc' } });
  }

  async upsertSetting(key: string, value: string, type = 'string') {
    return prisma.systemConfig.upsert({
      where: { key },
      create: { key, value, type },
      update: { value, type },
    });
  }

  async listAreas(cityId?: string) {
    return prisma.area.findMany({
      where: cityId ? { cityId } : undefined,
      orderBy: [{ city: { name: 'asc' } }, { name: 'asc' }],
      include: { city: { select: { id: true, name: true, state: true } } },
    });
  }

  async createArea(data: { name: string; cityId: string; slug?: string; isPopular?: boolean }) {
    const city = await prisma.city.findUnique({ where: { id: data.cityId } });
    if (!city) throw AppError.notFound('City not found');
    const slug = data.slug || slugify(data.name);
    const exists = await prisma.area.findFirst({ where: { cityId: data.cityId, slug } });
    if (exists) throw AppError.conflict('Area slug already exists in this city');
    return prisma.area.create({
      data: {
        name: data.name,
        cityId: data.cityId,
        slug,
        isPopular: data.isPopular ?? false,
      },
      include: { city: { select: { id: true, name: true, state: true } } },
    });
  }

  async updateArea(
    id: string,
    data: Partial<{ name: string; slug: string; isPopular: boolean; cityId: string }>,
  ) {
    const row = await prisma.area.findUnique({ where: { id } });
    if (!row) throw AppError.notFound('Area not found');
    if (data.cityId) {
      const city = await prisma.city.findUnique({ where: { id: data.cityId } });
      if (!city) throw AppError.notFound('City not found');
    }
    return prisma.area.update({
      where: { id },
      data,
      include: { city: { select: { id: true, name: true, state: true } } },
    });
  }

  async listPackages(opts: { type?: string; q?: string } = {}) {
    return prisma.package.findMany({
      where: {
        deletedAt: null,
        ...(opts.type ? { type: opts.type as never } : {}),
        ...(opts.q
          ? { name: { contains: opts.q, mode: 'insensitive' as const } }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        venue: { select: { id: true, name: true } },
      },
    });
  }

  async createPackage(data: {
    name: string;
    description?: string;
    type: string;
    price: number;
    venueId?: string;
    minGuests?: number;
    maxGuests?: number;
    isActive?: boolean;
    isPopular?: boolean;
  }) {
    return prisma.package.create({
      data: {
        name: data.name,
        description: data.description,
        type: data.type as never,
        price: data.price,
        venueId: data.venueId,
        minGuests: data.minGuests,
        maxGuests: data.maxGuests,
        isActive: data.isActive ?? true,
        isPopular: data.isPopular ?? false,
      },
      include: { venue: { select: { id: true, name: true } } },
    });
  }

  async updatePackage(
    id: string,
    data: Partial<{
      name: string;
      description: string;
      price: number;
      isActive: boolean;
      isPopular: boolean;
      minGuests: number;
      maxGuests: number;
    }>,
  ) {
    const row = await prisma.package.findFirst({ where: { id, deletedAt: null } });
    if (!row) throw AppError.notFound('Package not found');
    return prisma.package.update({
      where: { id },
      data,
      include: { venue: { select: { id: true, name: true } } },
    });
  }

  async listDisputes(opts: { status?: string; page?: number; limit?: number } = {}) {
    const page = opts.page || 1;
    const limit = Math.min(opts.limit || 30, 100);
    const skip = (page - 1) * limit;
    const where = {
      ...(opts.status ? { status: opts.status as never } : {}),
    };
    const [data, total] = await Promise.all([
      prisma.dispute.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.dispute.count({ where }),
    ]);
    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async createDispute(data: {
    raisedBy: string;
    reason: string;
    description?: string;
    bookingId?: string;
    paymentId?: string;
  }) {
    return prisma.dispute.create({
      data: {
        raisedBy: data.raisedBy,
        reason: data.reason,
        description: data.description,
        bookingId: data.bookingId,
        paymentId: data.paymentId,
      },
    });
  }

  async updateDispute(
    id: string,
    data: {
      status?: string;
      resolution?: string;
      resolvedBy?: string;
    },
  ) {
    const row = await prisma.dispute.findUnique({ where: { id } });
    if (!row) throw AppError.notFound('Dispute not found');

    const status = data.status as never | undefined;
    const resolving =
      status === 'RESOLVED' || status === 'CLOSED' || Boolean(data.resolution);

    return prisma.dispute.update({
      where: { id },
      data: {
        ...(status ? { status } : {}),
        ...(data.resolution !== undefined ? { resolution: data.resolution } : {}),
        ...(resolving
          ? {
              resolvedBy: data.resolvedBy,
              resolvedAt: new Date(),
            }
          : {}),
      },
    });
  }
}

export const adminCatalogService = new AdminCatalogService();
