import { prisma } from '@venue-manager/database';
import { slugify } from '@venue-manager/utils';
import { AppError, handlePrismaError } from '../../lib/errors';
import { asJson } from '../../lib/saas';

export class TenantService {
  async getById(id: string) {
    const org = await prisma.organization.findFirst({
      where: { id, deletedAt: null },
      include: {
        owner: {
          select: { id: true, email: true, firstName: true, lastName: true, role: true },
        },
        businesses: {
          where: { deletedAt: null },
          select: {
            id: true,
            businessName: true,
            slug: true,
            status: true,
            type: true,
            city: true,
          },
          orderBy: { createdAt: 'asc' },
        },
        members: {
          include: {
            user: {
              select: { id: true, email: true, firstName: true, lastName: true, role: true },
            },
          },
        },
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          take: 5,
          include: { planVersion: { include: { plan: true } } },
        },
      },
    });
    if (!org) throw AppError.notFound('Organization not found');
    return org;
  }

  async getByOwnerId(ownerId: string) {
    return prisma.organization.findFirst({
      where: { ownerId, deletedAt: null, status: 'ACTIVE' },
      include: {
        businesses: {
          where: { deletedAt: null },
          select: {
            id: true,
            businessName: true,
            slug: true,
            status: true,
            type: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async list(opts: { page: number; limit: number; q?: string; status?: string }) {
    const where = {
      deletedAt: null as null,
      ...(opts.status ? { status: opts.status as 'ACTIVE' | 'SUSPENDED' | 'CLOSED' } : {}),
      ...(opts.q
        ? {
            OR: [
              { name: { contains: opts.q, mode: 'insensitive' as const } },
              { slug: { contains: opts.q, mode: 'insensitive' as const } },
              { billingEmail: { contains: opts.q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [total, data] = await Promise.all([
      prisma.organization.count({ where }),
      prisma.organization.findMany({
        where,
        include: {
          owner: {
            select: { id: true, email: true, firstName: true, lastName: true },
          },
          _count: { select: { businesses: true, subscriptions: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (opts.page - 1) * opts.limit,
        take: opts.limit,
      }),
    ]);

    return {
      data,
      meta: {
        total,
        page: opts.page,
        limit: opts.limit,
        totalPages: Math.max(1, Math.ceil(total / opts.limit)),
        hasNext: opts.page * opts.limit < total,
        hasPrev: opts.page > 1,
      },
    };
  }

  async create(input: {
    name: string;
    ownerId: string;
    billingEmail?: string;
    slug?: string;
    metadata?: Record<string, unknown>;
    actorId?: string;
  }) {
    const owner = await prisma.user.findFirst({
      where: { id: input.ownerId, deletedAt: null },
    });
    if (!owner) throw AppError.notFound('Owner user not found');

    const baseSlug = input.slug || slugify(input.name) || `org-${input.ownerId.slice(-8)}`;
    let slug = baseSlug;
    let attempt = 0;
    while (await prisma.organization.findUnique({ where: { slug } })) {
      attempt += 1;
      slug = `${baseSlug}-${attempt}`;
      if (attempt > 20) throw AppError.conflict('Unable to allocate organization slug');
    }

    try {
      return await prisma.$transaction(async (tx) => {
        const org = await tx.organization.create({
          data: {
            name: input.name,
            slug,
            ownerId: input.ownerId,
            billingEmail: input.billingEmail ?? owner.email,
            metadata: asJson(input.metadata ?? { source: 'api_create' }),
            members: {
              create: {
                userId: input.ownerId,
                role: 'OWNER',
                status: 'ACTIVE',
              },
            },
          },
          include: {
            owner: {
              select: { id: true, email: true, firstName: true, lastName: true },
            },
            members: true,
          },
        });

        await tx.saasAuditLog.create({
          data: {
            organizationId: org.id,
            actorId: input.actorId,
            action: 'ORGANIZATION_CREATED',
            entity: 'Organization',
            entityId: org.id,
            newData: { name: org.name, slug: org.slug, ownerId: org.ownerId },
          },
        });

        return org;
      });
    } catch (err) {
      throw handlePrismaError(err);
    }
  }

  /**
   * Ensure the owner has an organization. Creates one if missing.
   * Does not create a subscription — caller should assign a plan.
   */
  async ensureForOwner(ownerId: string, opts?: { name?: string; actorId?: string }) {
    const existing = await this.getByOwnerId(ownerId);
    if (existing) return existing;

    const owner = await prisma.user.findFirst({
      where: { id: ownerId, deletedAt: null },
      select: { firstName: true, lastName: true, email: true },
    });
    if (!owner) throw AppError.notFound('Owner user not found');

    return this.create({
      name: opts?.name || `${owner.firstName} ${owner.lastName}`.trim() || 'Organization',
      ownerId,
      billingEmail: owner.email,
      slug: `org-${ownerId}`,
      metadata: { source: 'ensure_for_owner' },
      actorId: opts?.actorId,
    });
  }

  async linkBusiness(organizationId: string, businessId: string, actorId?: string) {
    await this.getById(organizationId);

    const business = await prisma.business.findFirst({
      where: { id: businessId, deletedAt: null },
    });
    if (!business) throw AppError.notFound('Business not found');

    if (business.organizationId && business.organizationId !== organizationId) {
      throw AppError.conflict('Business already linked to another organization');
    }

    const updated = await prisma.business.update({
      where: { id: businessId },
      data: { organizationId },
    });

    await prisma.saasAuditLog.create({
      data: {
        organizationId,
        actorId,
        action: 'BUSINESS_LINKED',
        entity: 'Business',
        entityId: businessId,
        newData: { organizationId },
      },
    });

    return updated;
  }
}

export const tenantService = new TenantService();
