import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import {
  BusinessStatus,
  BusinessType,
  Prisma,
  UserRole,
  VenueStatus,
  VenueType,
} from '@venue-manager/database';
import { prisma } from '@venue-manager/database';
import { slugify } from '@venue-manager/utils';
import { config } from '../config';
import { AppError, handlePrismaError } from '../lib/errors';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';
import { emailService } from './email.service';
import type { CreateBusinessInput, CreateSalesDraftInput, UpdateSalesDraftInput } from '@venue-manager/validation';
import { createBusinessSchema } from '@venue-manager/validation';
import { syncVenueImagesFromBusiness } from '../lib/venue-gallery';

const SALT_ROUNDS = 12;

/** Platform staff roles — never auto-link these as venue/vendor owners on approve. */
const STAFF_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.SALES_EXECUTIVE,
  UserRole.LEAD_EXECUTIVE,
];

/** Placeholders for required DB columns until the sales draft is fully filled. */
const DRAFT_PLACEHOLDERS = {
  ownerName: 'Pending',
  ownerEmail: 'draft@pending.local',
  ownerPhone: '6000000000',
  address: 'Pending',
  city: 'Pending',
  state: 'Pending',
  pincode: '000000',
} as const;

function generatePassword(): string {
  return crypto.randomBytes(6).toString('base64url') + 'A1';
}

const liveImagesInclude = {
  where: { deletedAt: null },
  orderBy: [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }],
};

function sameImageList(
  existing: Array<{ url: string; caption: string | null; isPrimary: boolean }>,
  incoming: Array<{ url: string; caption?: string; isPrimary?: boolean }>,
) {
  if (existing.length !== incoming.length) return false;
  return existing.every((img, i) => {
    const next = incoming[i]!;
    return (
      img.url === next.url &&
      (img.caption ?? '') === (next.caption ?? '') &&
      img.isPrimary === (next.isPrimary ?? i === 0)
    );
  });
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = slugify(base);
  let i = 0;
  while (true) {
    const candidate = i === 0 ? slug : `${slug}-${i}`;
    const exists = await prisma.business.findFirst({ where: { slug: candidate } });
    if (!exists) return candidate;
    i++;
  }
}

/**
 * Validate owner email/phone can be used to provision (or link) an owner account on approve.
 * Fail at entry/submit — not with a silent 500 later in verification.
 */
async function assertOwnerContactsProvisionable(
  ownerEmail: string,
  ownerPhone: string,
  opts?: { excludeUserId?: string },
) {
  if (!ownerEmail || ownerEmail === DRAFT_PLACEHOLDERS.ownerEmail) {
    return;
  }

  const byEmail = await prisma.user.findFirst({
    where: {
      email: ownerEmail,
      deletedAt: null,
      ...(opts?.excludeUserId ? { id: { not: opts.excludeUserId } } : {}),
    },
    select: { id: true, email: true, phone: true, role: true },
  });

  if (byEmail) {
    if (STAFF_ROLES.includes(byEmail.role)) {
      throw AppError.conflict(
        `Owner email ${ownerEmail} belongs to a platform staff account (${byEmail.role}). Enter the venue owner's email instead.`,
      );
    }
    // Approve links this existing user — User.phone uniqueness is not at risk.
    return;
  }

  // New owner account will be created — phone must be free (or omitted as draft placeholder).
  if (!ownerPhone || ownerPhone === DRAFT_PLACEHOLDERS.ownerPhone) {
    return;
  }

  const byPhone = await prisma.user.findFirst({
    where: {
      phone: ownerPhone,
      deletedAt: null,
      ...(opts?.excludeUserId ? { id: { not: opts.excludeUserId } } : {}),
    },
    select: { id: true, email: true, phone: true, role: true },
  });

  if (!byPhone) return;

  if (STAFF_ROLES.includes(byPhone.role)) {
    throw AppError.conflict(
      `Owner phone ${ownerPhone} belongs to a platform staff account (${byPhone.email}, ${byPhone.role}). Enter the venue owner's phone instead.`,
    );
  }

  throw AppError.conflict(
    `Owner phone ${ownerPhone} is already registered to ${byPhone.email}. Use that email, or a different phone number.`,
  );
}

export class BusinessService {
  async createBySales(onboardedById: string, data: CreateBusinessInput, meta?: { ip?: string; ua?: string }) {
    await assertOwnerContactsProvisionable(data.ownerEmail, data.ownerPhone);
    const slug = await uniqueSlug(data.businessName);

    const business = await prisma.$transaction(async (tx) => {
      const created = await tx.business.create({
        data: {
          type: data.type as BusinessType,
          status: BusinessStatus.PENDING_VERIFICATION,
          slug,
          businessName: data.businessName,
          ownerName: data.ownerName,
          ownerEmail: data.ownerEmail,
          ownerPhone: data.ownerPhone,
          gstNumber: data.gstNumber,
          panNumber: data.panNumber,
          registrationNumber: data.registrationNumber,
          description: data.description,
          shortDescription: data.shortDescription,
          address: data.address,
          city: data.city,
          state: data.state,
          pincode: data.pincode,
          latitude: data.latitude,
          longitude: data.longitude,
          capacityMin: data.capacityMin,
          capacityMax: data.capacityMax,
          basePrice: data.basePrice,
          amenities: data.amenities,
          indoorOutdoor: data.indoorOutdoor,
          foodOptions: data.foodOptions,
          parkingAvailable: data.parkingAvailable ?? false,
          parkingCapacity: data.parkingCapacity,
          roomsAvailable: data.roomsAvailable ?? false,
          roomsCount: data.roomsCount,
          avFeatures: data.avFeatures,
          styleTags: data.styleTags,
          operatingHours: data.operatingHours,
          cancellationPolicy: data.cancellationPolicy,
          terms: data.terms,
          primaryContactName: data.primaryContactName,
          primaryContactPhone: data.primaryContactPhone,
          secondaryContactName: data.secondaryContactName,
          secondaryContactPhone: data.secondaryContactPhone,
          bankAccountName: data.bankAccountName,
          bankAccountNumber: data.bankAccountNumber,
          bankIfsc: data.bankIfsc,
          venueType: data.venueType as VenueType | undefined,
          onboardedById,
          images: data.images?.length
            ? {
                create: data.images.map((img, idx) => ({
                  url: img.url,
                  caption: img.caption,
                  isPrimary: img.isPrimary ?? idx === 0,
                  sortOrder: idx,
                })),
              }
            : undefined,
          documents: data.documents?.length
            ? { create: data.documents }
            : undefined,
        },
        include: { images: true, documents: true, onboardedBy: { select: { id: true, firstName: true, lastName: true } } },
      });

      await tx.businessVerificationHistory.create({
        data: {
          businessId: created.id,
          fromStatus: null,
          toStatus: BusinessStatus.PENDING_VERIFICATION,
          action: 'SUBMITTED',
          notes: 'Business submitted for verification',
          actorId: onboardedById,
        },
      });

      return created;
    });

    await notificationService.notifySuperAdmins({
      type: 'BUSINESS_SUBMITTED',
      title: 'New business pending verification',
      message: `${business.businessName} (${business.type}) submitted by sales team.`,
      data: { businessId: business.id, slug: business.slug },
      excludeUserId: onboardedById,
    });

    await auditService.log({
      userId: onboardedById,
      action: 'BUSINESS_SUBMITTED',
      entity: 'Business',
      entityId: business.id,
      newData: { businessName: business.businessName, type: business.type },
      ipAddress: meta?.ip,
      userAgent: meta?.ua,
    });

    return business;
  }

  async createByOwner(ownerId: string, data: CreateBusinessInput, meta?: { ip?: string; ua?: string }) {
    await assertOwnerContactsProvisionable(data.ownerEmail, data.ownerPhone, {
      excludeUserId: ownerId,
    });
    const slug = await uniqueSlug(data.businessName);

    // Attach to SaaS tenant so venues.max / org scoping stay correct (Phase 3)
    const { tenantService } = await import('./saas/tenant.service');
    const org = await tenantService.ensureForOwner(ownerId, {
      name: data.businessName,
      actorId: ownerId,
    });

    const business = await prisma.$transaction(async (tx) => {
      const created = await tx.business.create({
        data: {
          type: data.type as BusinessType,
          status: BusinessStatus.PENDING_VERIFICATION,
          slug,
          businessName: data.businessName,
          ownerName: data.ownerName,
          ownerEmail: data.ownerEmail,
          ownerPhone: data.ownerPhone,
          gstNumber: data.gstNumber,
          panNumber: data.panNumber,
          registrationNumber: data.registrationNumber,
          description: data.description,
          shortDescription: data.shortDescription,
          address: data.address,
          city: data.city,
          state: data.state,
          pincode: data.pincode,
          latitude: data.latitude,
          longitude: data.longitude,
          capacityMin: data.capacityMin,
          capacityMax: data.capacityMax,
          basePrice: data.basePrice,
          amenities: data.amenities,
          indoorOutdoor: data.indoorOutdoor,
          foodOptions: data.foodOptions,
          parkingAvailable: data.parkingAvailable ?? false,
          parkingCapacity: data.parkingCapacity,
          roomsAvailable: data.roomsAvailable ?? false,
          roomsCount: data.roomsCount,
          avFeatures: data.avFeatures,
          styleTags: data.styleTags,
          operatingHours: data.operatingHours,
          cancellationPolicy: data.cancellationPolicy,
          terms: data.terms,
          primaryContactName: data.primaryContactName,
          primaryContactPhone: data.primaryContactPhone,
          secondaryContactName: data.secondaryContactName,
          secondaryContactPhone: data.secondaryContactPhone,
          bankAccountName: data.bankAccountName,
          bankAccountNumber: data.bankAccountNumber,
          bankIfsc: data.bankIfsc,
          venueType: data.venueType as VenueType | undefined,
          ownerId,
          onboardedById: ownerId,
          organizationId: org.id,
          images: data.images?.length
            ? {
                create: data.images.map((img, idx) => ({
                  url: img.url,
                  caption: img.caption,
                  isPrimary: img.isPrimary ?? idx === 0,
                  sortOrder: idx,
                })),
              }
            : undefined,
          documents: data.documents?.length
            ? { create: data.documents }
            : undefined,
        },
        include: { images: true, documents: true },
      });

      await tx.businessVerificationHistory.create({
        data: {
          businessId: created.id,
          fromStatus: null,
          toStatus: BusinessStatus.PENDING_VERIFICATION,
          action: 'SUBMITTED_BY_OWNER',
          notes: 'Additional business submitted by owner',
          actorId: ownerId,
        },
      });

      return created;
    });

    await notificationService.notifySuperAdmins({
      type: 'BUSINESS_SUBMITTED',
      title: 'Owner submitted new business',
      message: `${business.businessName} requires verification.`,
      data: { businessId: business.id, slug: business.slug },
      excludeUserId: ownerId,
    });

    await auditService.log({
      userId: ownerId,
      action: 'BUSINESS_SUBMITTED',
      entity: 'Business',
      entityId: business.id,
      ipAddress: meta?.ip,
      userAgent: meta?.ua,
    });

    return business;
  }

  async verify(
    businessId: string,
    adminId: string,
    action: 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES' | 'SUSPEND' | 'RESTORE',
    notes?: string,
    meta?: { ip?: string; ua?: string },
  ) {
    const business = await prisma.business.findFirst({
      where: { id: businessId, deletedAt: null },
      include: { owner: true },
    });
    if (!business) throw AppError.notFound('Business not found');

    const fromStatus = business.status;

    if (action === 'APPROVE') {
      if (!['PENDING_VERIFICATION', 'CHANGES_REQUESTED'].includes(business.status)) {
        throw AppError.badRequest('Business cannot be approved in current status');
      }
      return this.approveBusiness(business, adminId, notes, meta);
    }

    const statusMap: Record<string, BusinessStatus> = {
      REJECT: BusinessStatus.REJECTED,
      REQUEST_CHANGES: BusinessStatus.CHANGES_REQUESTED,
      SUSPEND: BusinessStatus.SUSPENDED,
      RESTORE: BusinessStatus.APPROVED,
    };

    const toStatus = statusMap[action];
    if (!toStatus) throw AppError.badRequest('Invalid action');

    if (action === 'RESTORE' && business.status !== BusinessStatus.SUSPENDED) {
      throw AppError.badRequest('Only suspended businesses can be restored');
    }
    if (action === 'SUSPEND' && business.status !== BusinessStatus.APPROVED) {
      throw AppError.badRequest('Only approved businesses can be suspended');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const b = await tx.business.update({
        where: { id: businessId },
        data: {
          status: toStatus,
          rejectionReason: action === 'REJECT' ? notes : business.rejectionReason,
          changeRequestNotes: action === 'REQUEST_CHANGES' ? notes : business.changeRequestNotes,
          suspendedAt: action === 'SUSPEND' ? new Date() : action === 'RESTORE' ? null : business.suspendedAt,
        },
      });

      await tx.businessVerificationHistory.create({
        data: {
          businessId,
          fromStatus,
          toStatus,
          action,
          notes,
          actorId: adminId,
        },
      });

      return b;
    });

    const typeMap = {
      REJECT: 'BUSINESS_REJECTED' as const,
      REQUEST_CHANGES: 'BUSINESS_CHANGES_REQUESTED' as const,
      SUSPEND: 'BUSINESS_SUSPENDED' as const,
      RESTORE: 'BUSINESS_APPROVED' as const,
    };
    const notifyType = typeMap[action as keyof typeof typeMap];
    const title = `Business ${action.toLowerCase().replace('_', ' ')}`;
    const message = `${business.businessName}: ${notes || action}`;

    // Sales + venue operators — never echo back to the acting Super Admin.
    await notificationService.notifyMany([business.onboardedById], {
      type: notifyType,
      title,
      message,
      data: { businessId },
      excludeUserId: adminId,
    });
    if (business.id) {
      await notificationService.notifyBusinessOperators(business.id, {
        type: notifyType,
        title,
        message,
        data: { businessId },
        excludeUserId: adminId,
      });
    }

    await auditService.log({
      userId: adminId,
      action: `BUSINESS_${action}`,
      entity: 'Business',
      entityId: businessId,
      oldData: { status: fromStatus },
      newData: { status: toStatus, notes },
      ipAddress: meta?.ip,
      userAgent: meta?.ua,
    });

    return updated;
  }

  private async approveBusiness(
    business: Prisma.BusinessGetPayload<{ include: { owner: true } }>,
    adminId: string,
    notes?: string,
    meta?: { ip?: string; ua?: string },
  ) {
    const tempPassword = generatePassword();
    const passwordHash = await bcrypt.hash(tempPassword, SALT_ROUNDS);
    const ownerRole = business.type === BusinessType.VENUE ? UserRole.VENUE_OWNER : UserRole.VENDOR;

    // Fail with a clear 409 before the DB transaction — never a bare Internal Server Error.
    if (!business.ownerId) {
      await assertOwnerContactsProvisionable(business.ownerEmail, business.ownerPhone);
    }

    try {
      const result = await prisma.$transaction(async (tx) => {
        let ownerId = business.ownerId;
        let ownerEmail = business.ownerEmail;
        let createdOwner = false;

        if (!ownerId) {
          const existingByEmail = await tx.user.findFirst({
            where: { email: business.ownerEmail, deletedAt: null },
          });

          if (existingByEmail) {
            ownerId = existingByEmail.id;
            ownerEmail = existingByEmail.email;
            if (existingByEmail.role === UserRole.CUSTOMER) {
              await tx.user.update({
                where: { id: existingByEmail.id },
                data: { role: ownerRole },
              });
            }
          } else {
            const [firstName, ...rest] = business.ownerName.split(' ');
            const owner = await tx.user.create({
              data: {
                email: business.ownerEmail,
                phone: business.ownerPhone,
                passwordHash,
                firstName: firstName || business.ownerName,
                lastName: rest.join(' ') || 'Owner',
                role: ownerRole,
                status: 'ACTIVE',
                emailVerified: true,
                phoneVerified: true,
                mustChangePassword: true,
              },
            });
            ownerId = owner.id;
            ownerEmail = owner.email;
            createdOwner = true;
          }
        }

        let cityId: string | undefined;
        const cityRecord = await tx.city.findFirst({
          where: { name: { equals: business.city, mode: 'insensitive' } },
        });
        if (cityRecord) cityId = cityRecord.id;
        else {
          const baseCitySlug = slugify(`${business.city}-${business.state}`) || 'city';
          let citySlug = baseCitySlug;
          let cityAttempt = 0;
          while (await tx.city.findFirst({ where: { slug: citySlug } })) {
            cityAttempt += 1;
            citySlug = `${baseCitySlug}-${cityAttempt}`;
          }
          const createdCity = await tx.city.create({
            data: {
              name: business.city,
              state: business.state,
              slug: citySlug,
            },
          });
          cityId = createdCity.id;
        }

        const approved = await tx.business.update({
          where: { id: business.id },
          data: {
            status: BusinessStatus.APPROVED,
            ownerId,
            approvedAt: new Date(),
            approvedById: adminId,
            cityId,
            rejectionReason: null,
            changeRequestNotes: null,
          },
          include: { images: liveImagesInclude, packages: true },
        });

        if (
          approved.type === BusinessType.VENUE &&
          approved.basePrice &&
          approved.capacityMin &&
          approved.capacityMax
        ) {
          const existingVenue = await tx.venue.findFirst({
            where: { businessId: approved.id },
            select: { id: true },
          });
          let venueId = existingVenue?.id;
          if (!venueId) {
            let venueSlug = approved.slug;
            let slugAttempt = 0;
            while (await tx.venue.findFirst({ where: { slug: venueSlug } })) {
              slugAttempt += 1;
              venueSlug = `${approved.slug}-${slugAttempt}`;
            }
            const createdVenue = await tx.venue.create({
              data: {
                name: approved.businessName,
                slug: venueSlug,
                description: approved.description || approved.shortDescription || approved.businessName,
                shortDescription: approved.shortDescription,
                type: approved.venueType || VenueType.BANQUET_HALL,
                status: VenueStatus.APPROVED,
                address: approved.address,
                pincode: approved.pincode,
                latitude: approved.latitude || 0,
                longitude: approved.longitude || 0,
                capacityMin: approved.capacityMin,
                capacityMax: approved.capacityMax,
                basePrice: approved.basePrice,
                gstNumber: approved.gstNumber,
                contactPhone: approved.ownerPhone,
                contactEmail: approved.ownerEmail,
                policies: approved.cancellationPolicy,
                ownerId: ownerId!,
                cityId: cityId!,
                businessId: approved.id,
                approvedAt: new Date(),
                approvedBy: adminId,
              },
            });
            venueId = createdVenue.id;
          }
          await syncVenueImagesFromBusiness(tx, venueId, approved.id);
        }

        await tx.businessVerificationHistory.create({
          data: {
            businessId: business.id,
            fromStatus: business.status,
            toStatus: BusinessStatus.APPROVED,
            action: 'APPROVE',
            notes,
            actorId: adminId,
          },
        });

        return {
          approved,
          ownerId: ownerId!,
          ownerEmail,
          createdOwner,
          tempPassword: createdOwner ? tempPassword : null,
        };
      });

      // Sales-onboarded venues had no org until now — create/link SaaS tenant for CRM access.
      const { tenantService } = await import('./saas/tenant.service');
      const org = await tenantService.ensureForOwner(result.ownerId, {
        name: business.businessName,
        actorId: adminId,
      });
      if (!result.approved.organizationId) {
        await tenantService.linkBusiness(org.id, business.id, adminId);
      }

      let credentialsEmailSent = false;
      let credentialsEmailStubbed = false;
      if (result.createdOwner && result.tempPassword) {
        const mail = await emailService.sendOwnerCredentials(
          result.ownerEmail,
          result.tempPassword,
          business.businessName,
        );
        credentialsEmailSent = Boolean(mail.sent);
        credentialsEmailStubbed = Boolean(mail.stub);
      } else {
        const mail = await emailService.sendBusinessApproved(result.ownerEmail, business.businessName);
        credentialsEmailSent = Boolean(mail.sent);
        credentialsEmailStubbed = Boolean(mail.stub);
      }

      const operatorIds = await notificationService.resolveBusinessOperatorIds(business.id);
      await notificationService.notifyMany([...operatorIds, business.onboardedById], {
        type: 'BUSINESS_APPROVED',
        title: 'Business approved',
        message: `${business.businessName} is now live on Evanto.`,
        data: {
          businessId: business.id,
          slug: business.slug,
          loginUrl: config.urls.venueManager,
        },
        excludeUserId: adminId,
      });

      if (result.createdOwner && result.tempPassword) {
        // Personal credentials notice — owner only, never the approving admin.
        await notificationService.notifyMany([result.ownerId], {
          type: 'OWNER_ACCOUNT_CREATED',
          title: 'Owner account created',
          message: credentialsEmailSent
            ? `Login credentials emailed to ${result.ownerEmail}. Password is not shown in admin.`
            : `Owner account ready for ${result.ownerEmail}. Credentials email could not be confirmed — ask them to contact support if they did not receive it.`,
          data: { businessId: business.id, loginUrl: config.urls.venueManager },
          excludeUserId: adminId,
        });
      }

      await auditService.log({
        userId: adminId,
        action: 'BUSINESS_APPROVED',
        entity: 'Business',
        entityId: business.id,
        newData: { ownerId: result.ownerId, organizationId: org.id },
        ipAddress: meta?.ip,
        userAgent: meta?.ua,
      });

      const full = await this.getById(business.id);
      return {
        ...full,
        access: {
          loginUrl: config.urls.venueManager,
          email: result.ownerEmail,
          accountCreated: result.createdOwner,
          emailSent: credentialsEmailSent,
          emailStubbed: credentialsEmailStubbed,
        },
      };
    } catch (err) {
      throw handlePrismaError(err);
    }
  }

  async searchPublic(params: {
    city?: string;
    query?: string;
    type?: string;
    minCapacity?: number;
    maxCapacity?: number;
    minPrice?: number;
    maxPrice?: number;
    rating?: number;
    page: number;
    limit: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const where: Prisma.BusinessWhereInput = {
      status: BusinessStatus.APPROVED,
      deletedAt: null,
    };

    if (params.city) where.city = { equals: params.city, mode: 'insensitive' };
    if (params.type) where.type = params.type as BusinessType;
    if (params.query) {
      where.OR = [
        { businessName: { contains: params.query, mode: 'insensitive' } },
        { description: { contains: params.query, mode: 'insensitive' } },
        { city: { contains: params.query, mode: 'insensitive' } },
      ];
    }
    if (params.minCapacity) where.capacityMax = { gte: params.minCapacity };
    if (params.maxCapacity) where.capacityMin = { lte: params.maxCapacity };
    if (params.minPrice) where.basePrice = { ...(where.basePrice as object || {}), gte: params.minPrice };
    if (params.maxPrice) where.basePrice = { ...(where.basePrice as object || {}), lte: params.maxPrice };
    if (params.rating) where.rating = { gte: params.rating };

    const skip = (params.page - 1) * params.limit;
    const orderBy: Prisma.BusinessOrderByWithRelationInput = {};
    const sortField = params.sortBy || 'createdAt';
    orderBy[sortField as keyof Prisma.BusinessOrderByWithRelationInput] = params.sortOrder || 'desc';

    const [data, total] = await Promise.all([
      prisma.business.findMany({
        where,
        include: {
          images: {
            where: { deletedAt: null },
            orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
            take: 3,
          },
          packages: { where: { isActive: true }, take: 5 },
        },
        orderBy,
        skip,
        take: params.limit,
      }),
      prisma.business.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page: params.page,
        limit: params.limit,
        totalPages: Math.ceil(total / params.limit),
        hasNext: params.page * params.limit < total,
        hasPrev: params.page > 1,
      },
    };
  }

  async getPublicBySlug(slug: string) {
    const business = await prisma.business.findFirst({
      where: { slug, status: BusinessStatus.APPROVED, deletedAt: null },
      include: {
        images: {
          where: { deletedAt: null },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
        packages: { where: { isActive: true } },
        availability: {
          where: { date: { gte: new Date() }, isAvailable: true },
          orderBy: { date: 'asc' },
          take: 90,
        },
        reviews: {
          where: { isPublished: true },
          include: { user: { select: { firstName: true, lastName: true, avatar: true } } },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });
    if (!business) throw AppError.notFound('Business not found');
    await prisma.business.update({
      where: { id: business.id },
      data: { viewCount: { increment: 1 } },
    });
    return business;
  }

  async listVerificationQueue(status?: BusinessStatus) {
    if (status === BusinessStatus.DRAFT) {
      throw AppError.badRequest('Drafts are not shown in the verification queue');
    }
    return prisma.business.findMany({
      where: {
        deletedAt: null,
        status: status || { in: [BusinessStatus.PENDING_VERIFICATION, BusinessStatus.CHANGES_REQUESTED] },
      },
      include: {
        images: { take: 1, where: { isPrimary: true, deletedAt: null } },
        onboardedBy: { select: { firstName: true, lastName: true, email: true } },
        verifications: { orderBy: { createdAt: 'desc' }, take: 3 },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getById(id: string) {
    const business = await prisma.business.findFirst({
      where: { id, deletedAt: null },
      include: {
        images: liveImagesInclude,
        documents: true,
        packages: true,
        availability: true,
        verifications: { orderBy: { createdAt: 'desc' }, include: { actor: { select: { firstName: true, lastName: true } } } },
        onboardedBy: { select: { id: true, firstName: true, lastName: true } },
        owner: { select: { id: true, email: true, firstName: true, lastName: true } },
      },
    });
    if (!business) throw AppError.notFound('Business not found');
    return business;
  }

  async listByOwner(ownerId: string) {
    return prisma.business.findMany({
      where: { ownerId, deletedAt: null },
      include: { images: { where: { isPrimary: true, deletedAt: null }, take: 1 } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listBySales(salesId: string, status?: BusinessStatus) {
    return prisma.business.findMany({
      where: {
        onboardedById: salesId,
        deletedAt: null,
        ...(status ? { status } : {}),
      },
      include: { images: { where: { isPrimary: true, deletedAt: null }, take: 1 } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateOwnerBusiness(ownerId: string, businessId: string, data: Partial<CreateBusinessInput>) {
    const business = await prisma.business.findFirst({
      where: { id: businessId, ownerId, deletedAt: null },
    });
    if (!business) throw AppError.notFound('Business not found');
    if (business.status === BusinessStatus.APPROVED) {
      return prisma.business.update({
        where: { id: businessId },
        data: {
          description: data.description,
          shortDescription: data.shortDescription,
          basePrice: data.basePrice,
          amenities: data.amenities,
          indoorOutdoor: data.indoorOutdoor,
          foodOptions: data.foodOptions,
          parkingAvailable: data.parkingAvailable,
          parkingCapacity: data.parkingCapacity,
          roomsAvailable: data.roomsAvailable,
          roomsCount: data.roomsCount,
          avFeatures: data.avFeatures,
          styleTags: data.styleTags,
          operatingHours: data.operatingHours,
          cancellationPolicy: data.cancellationPolicy,
          terms: data.terms,
          primaryContactName: data.primaryContactName,
          primaryContactPhone: data.primaryContactPhone,
          gstNumber: data.gstNumber,
          panNumber: data.panNumber,
          bankAccountName: data.bankAccountName,
          bankAccountNumber: data.bankAccountNumber,
          bankIfsc: data.bankIfsc,
        },
      });
    }
    throw AppError.badRequest('Only approved businesses can be updated. Pending businesses require admin action.');
  }

  private draftScalarData(data: CreateSalesDraftInput | UpdateSalesDraftInput) {
    const emptyToNull = (v: string | null | undefined) => {
      if (v === undefined) return undefined;
      if (v === null || v === '') return null;
      return v;
    };
    return {
      ...(data.type !== undefined ? { type: data.type as BusinessType } : {}),
      ...(data.businessName !== undefined ? { businessName: data.businessName } : {}),
      ...(data.ownerName !== undefined ? { ownerName: data.ownerName } : {}),
      ...(data.ownerEmail !== undefined ? { ownerEmail: data.ownerEmail } : {}),
      ...(data.ownerPhone !== undefined ? { ownerPhone: data.ownerPhone } : {}),
      ...(data.gstNumber !== undefined ? { gstNumber: emptyToNull(data.gstNumber as string | null) } : {}),
      ...(data.panNumber !== undefined ? { panNumber: emptyToNull(data.panNumber as string | null) } : {}),
      ...(data.registrationNumber !== undefined
        ? { registrationNumber: emptyToNull(data.registrationNumber) }
        : {}),
      ...(data.description !== undefined ? { description: emptyToNull(data.description) } : {}),
      ...(data.shortDescription !== undefined
        ? { shortDescription: emptyToNull(data.shortDescription) }
        : {}),
      ...(data.address !== undefined ? { address: data.address } : {}),
      ...(data.city !== undefined ? { city: data.city } : {}),
      ...(data.state !== undefined ? { state: data.state } : {}),
      ...(data.pincode !== undefined ? { pincode: data.pincode } : {}),
      ...(data.latitude !== undefined ? { latitude: data.latitude } : {}),
      ...(data.longitude !== undefined ? { longitude: data.longitude } : {}),
      ...(data.capacityMin !== undefined ? { capacityMin: data.capacityMin } : {}),
      ...(data.capacityMax !== undefined ? { capacityMax: data.capacityMax } : {}),
      ...(data.basePrice !== undefined ? { basePrice: data.basePrice } : {}),
      ...(data.amenities !== undefined ? { amenities: data.amenities } : {}),
      ...(data.indoorOutdoor !== undefined ? { indoorOutdoor: data.indoorOutdoor } : {}),
      ...(data.foodOptions !== undefined ? { foodOptions: data.foodOptions } : {}),
      ...(data.parkingAvailable !== undefined ? { parkingAvailable: data.parkingAvailable } : {}),
      ...(data.parkingCapacity !== undefined ? { parkingCapacity: data.parkingCapacity } : {}),
      ...(data.roomsAvailable !== undefined ? { roomsAvailable: data.roomsAvailable } : {}),
      ...(data.roomsCount !== undefined ? { roomsCount: data.roomsCount } : {}),
      ...(data.avFeatures !== undefined ? { avFeatures: data.avFeatures } : {}),
      ...(data.styleTags !== undefined ? { styleTags: data.styleTags } : {}),
      ...(data.operatingHours !== undefined ? { operatingHours: data.operatingHours } : {}),
      ...(data.cancellationPolicy !== undefined
        ? { cancellationPolicy: emptyToNull(data.cancellationPolicy) }
        : {}),
      ...(data.terms !== undefined ? { terms: emptyToNull(data.terms) } : {}),
      ...(data.primaryContactName !== undefined
        ? { primaryContactName: emptyToNull(data.primaryContactName) }
        : {}),
      ...(data.primaryContactPhone !== undefined
        ? { primaryContactPhone: emptyToNull(data.primaryContactPhone as string | null) }
        : {}),
      ...(data.secondaryContactName !== undefined
        ? { secondaryContactName: emptyToNull(data.secondaryContactName) }
        : {}),
      ...(data.secondaryContactPhone !== undefined
        ? { secondaryContactPhone: emptyToNull(data.secondaryContactPhone as string | null) }
        : {}),
      ...(data.bankAccountName !== undefined
        ? { bankAccountName: emptyToNull(data.bankAccountName) }
        : {}),
      ...(data.bankAccountNumber !== undefined
        ? { bankAccountNumber: emptyToNull(data.bankAccountNumber) }
        : {}),
      ...(data.bankIfsc !== undefined ? { bankIfsc: emptyToNull(data.bankIfsc) } : {}),
      ...(data.venueType !== undefined ? { venueType: data.venueType as VenueType } : {}),
    };
  }

  async createSalesDraft(
    onboardedById: string,
    data: CreateSalesDraftInput,
    meta?: { ip?: string; ua?: string },
  ) {
    if (data.ownerEmail || data.ownerPhone) {
      await assertOwnerContactsProvisionable(
        data.ownerEmail ?? DRAFT_PLACEHOLDERS.ownerEmail,
        data.ownerPhone ?? DRAFT_PLACEHOLDERS.ownerPhone,
      );
    }
    const slug = await uniqueSlug(data.businessName);
    const business = await prisma.$transaction(async (tx) => {
      const created = await tx.business.create({
        data: {
          type: data.type as BusinessType,
          status: BusinessStatus.DRAFT,
          slug,
          businessName: data.businessName,
          ownerName: data.ownerName ?? DRAFT_PLACEHOLDERS.ownerName,
          ownerEmail: data.ownerEmail ?? DRAFT_PLACEHOLDERS.ownerEmail,
          ownerPhone: data.ownerPhone ?? DRAFT_PLACEHOLDERS.ownerPhone,
          address: data.address ?? DRAFT_PLACEHOLDERS.address,
          city: data.city ?? DRAFT_PLACEHOLDERS.city,
          state: data.state ?? DRAFT_PLACEHOLDERS.state,
          pincode: data.pincode ?? DRAFT_PLACEHOLDERS.pincode,
          ...this.draftScalarData({
            ...data,
            type: undefined,
            businessName: undefined,
            ownerName: undefined,
            ownerEmail: undefined,
            ownerPhone: undefined,
            address: undefined,
            city: undefined,
            state: undefined,
            pincode: undefined,
          }),
          parkingAvailable: data.parkingAvailable ?? false,
          roomsAvailable: data.roomsAvailable ?? false,
          onboardedById,
          images: data.images?.length
            ? {
                create: data.images.map((img, idx) => ({
                  url: img.url,
                  caption: img.caption,
                  isPrimary: img.isPrimary ?? idx === 0,
                  sortOrder: idx,
                })),
              }
            : undefined,
        },
        include: {
          images: true,
          documents: true,
          onboardedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });

      await tx.businessVerificationHistory.create({
        data: {
          businessId: created.id,
          fromStatus: null,
          toStatus: BusinessStatus.DRAFT,
          action: 'DRAFT_CREATED',
          notes: 'Sales onboarding draft started',
          actorId: onboardedById,
        },
      });

      return created;
    });

    await auditService.log({
      userId: onboardedById,
      action: 'BUSINESS_DRAFT_CREATED',
      entity: 'Business',
      entityId: business.id,
      newData: { businessName: business.businessName, type: business.type },
      ipAddress: meta?.ip,
      userAgent: meta?.ua,
    });

    return business;
  }

  async updateSalesDraft(
    salesId: string,
    businessId: string,
    data: UpdateSalesDraftInput,
    meta?: { ip?: string; ua?: string },
  ) {
    const business = await prisma.business.findFirst({
      where: { id: businessId, onboardedById: salesId, deletedAt: null },
      include: { images: liveImagesInclude },
    });
    if (!business) throw AppError.notFound('Business not found');
    if (
      business.status !== BusinessStatus.DRAFT &&
      business.status !== BusinessStatus.CHANGES_REQUESTED
    ) {
      throw AppError.badRequest('Only drafts or change-requested venues can be edited');
    }

    const nextEmail = data.ownerEmail ?? business.ownerEmail;
    const nextPhone = data.ownerPhone ?? business.ownerPhone;
    if (data.ownerEmail !== undefined || data.ownerPhone !== undefined) {
      await assertOwnerContactsProvisionable(nextEmail, nextPhone);
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (data.images && !sameImageList(business.images, data.images)) {
        await tx.businessImage.updateMany({
          where: { businessId, deletedAt: null },
          data: { deletedAt: new Date() },
        });
        if (data.images.length) {
          await tx.businessImage.createMany({
            data: data.images.map((img, idx) => ({
              businessId,
              url: img.url,
              caption: img.caption,
              isPrimary: img.isPrimary ?? idx === 0,
              sortOrder: idx,
            })),
          });
        }
      }

      if (data.businessName && data.businessName !== business.businessName) {
        const slug = await uniqueSlug(data.businessName);
        await tx.business.update({
          where: { id: businessId },
          data: { slug, ...this.draftScalarData(data) },
        });
      } else {
        await tx.business.update({
          where: { id: businessId },
          data: this.draftScalarData(data),
        });
      }

      return tx.business.findFirstOrThrow({
        where: { id: businessId },
        include: {
          images: { where: { deletedAt: null } },
          documents: true,
          onboardedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });
    });

    await auditService.log({
      userId: salesId,
      action: 'BUSINESS_DRAFT_UPDATED',
      entity: 'Business',
      entityId: businessId,
      newData: { businessName: updated.businessName },
      ipAddress: meta?.ip,
      userAgent: meta?.ua,
    });

    return updated;
  }

  async submitSalesDraft(
    salesId: string,
    businessId: string,
    payload: Partial<CreateBusinessInput> | undefined,
    meta?: { ip?: string; ua?: string },
  ) {
    const business = await prisma.business.findFirst({
      where: { id: businessId, onboardedById: salesId, deletedAt: null },
      include: { images: { where: { deletedAt: null } } },
    });
    if (!business) throw AppError.notFound('Business not found');
    if (
      business.status !== BusinessStatus.DRAFT &&
      business.status !== BusinessStatus.CHANGES_REQUESTED
    ) {
      throw AppError.badRequest('Only drafts or change-requested venues can be submitted');
    }

    const merged = {
      type: payload?.type ?? business.type,
      businessName: payload?.businessName ?? business.businessName,
      ownerName: payload?.ownerName ?? business.ownerName,
      ownerEmail: payload?.ownerEmail ?? business.ownerEmail,
      ownerPhone: payload?.ownerPhone ?? business.ownerPhone,
      gstNumber: payload?.gstNumber ?? business.gstNumber ?? undefined,
      panNumber: payload?.panNumber ?? business.panNumber ?? undefined,
      registrationNumber: payload?.registrationNumber ?? business.registrationNumber ?? undefined,
      description: payload?.description ?? business.description ?? undefined,
      shortDescription: payload?.shortDescription ?? business.shortDescription ?? undefined,
      address: payload?.address ?? business.address,
      city: payload?.city ?? business.city,
      state: payload?.state ?? business.state,
      pincode: payload?.pincode ?? business.pincode,
      latitude: payload?.latitude ?? business.latitude ?? undefined,
      longitude: payload?.longitude ?? business.longitude ?? undefined,
      capacityMin: payload?.capacityMin ?? business.capacityMin ?? undefined,
      capacityMax: payload?.capacityMax ?? business.capacityMax ?? undefined,
      basePrice:
        payload?.basePrice ??
        (business.basePrice != null ? Number(business.basePrice) : undefined),
      amenities: payload?.amenities ?? (business.amenities as string[] | undefined) ?? undefined,
      indoorOutdoor: payload?.indoorOutdoor ?? business.indoorOutdoor ?? undefined,
      foodOptions: payload?.foodOptions ?? (business.foodOptions as string[] | undefined) ?? undefined,
      parkingAvailable: payload?.parkingAvailable ?? business.parkingAvailable,
      parkingCapacity: payload?.parkingCapacity ?? business.parkingCapacity ?? undefined,
      roomsAvailable: payload?.roomsAvailable ?? business.roomsAvailable,
      roomsCount: payload?.roomsCount ?? business.roomsCount ?? undefined,
      avFeatures: payload?.avFeatures ?? (business.avFeatures as string[] | undefined) ?? undefined,
      styleTags: payload?.styleTags ?? (business.styleTags as string[] | undefined) ?? undefined,
      operatingHours:
        payload?.operatingHours ??
        (business.operatingHours as Record<string, string> | undefined) ??
        undefined,
      cancellationPolicy: payload?.cancellationPolicy ?? business.cancellationPolicy ?? undefined,
      terms: payload?.terms ?? business.terms ?? undefined,
      primaryContactName: payload?.primaryContactName ?? business.primaryContactName ?? undefined,
      primaryContactPhone: payload?.primaryContactPhone ?? business.primaryContactPhone ?? undefined,
      secondaryContactName:
        payload?.secondaryContactName ?? business.secondaryContactName ?? undefined,
      secondaryContactPhone:
        payload?.secondaryContactPhone ?? business.secondaryContactPhone ?? undefined,
      bankAccountName: payload?.bankAccountName ?? business.bankAccountName ?? undefined,
      bankAccountNumber: payload?.bankAccountNumber ?? business.bankAccountNumber ?? undefined,
      bankIfsc: payload?.bankIfsc ?? business.bankIfsc ?? undefined,
      venueType: payload?.venueType ?? business.venueType ?? undefined,
      images:
        payload?.images ??
        business.images.map((img) => ({
          url: img.url,
          caption: img.caption ?? undefined,
          isPrimary: img.isPrimary,
        })),
    };

    const parsed = createBusinessSchema.safeParse(merged);
    if (!parsed.success) {
      throw parsed.error;
    }

    const valid = parsed.data;
    await assertOwnerContactsProvisionable(valid.ownerEmail, valid.ownerPhone);
    const fromStatus = business.status;

    const submitted = await prisma.$transaction(async (tx) => {
      if (payload?.images && !sameImageList(business.images, payload.images)) {
        await tx.businessImage.updateMany({
          where: { businessId, deletedAt: null },
          data: { deletedAt: new Date() },
        });
        if (payload.images.length) {
          await tx.businessImage.createMany({
            data: payload.images.map((img, idx) => ({
              businessId,
              url: img.url,
              caption: img.caption,
              isPrimary: img.isPrimary ?? idx === 0,
              sortOrder: idx,
            })),
          });
        }
      }

      const updated = await tx.business.update({
        where: { id: businessId },
        data: {
          status: BusinessStatus.PENDING_VERIFICATION,
          type: valid.type as BusinessType,
          businessName: valid.businessName,
          ownerName: valid.ownerName,
          ownerEmail: valid.ownerEmail,
          ownerPhone: valid.ownerPhone,
          gstNumber: valid.gstNumber,
          panNumber: valid.panNumber,
          registrationNumber: valid.registrationNumber,
          description: valid.description,
          shortDescription: valid.shortDescription,
          address: valid.address,
          city: valid.city,
          state: valid.state,
          pincode: valid.pincode,
          latitude: valid.latitude,
          longitude: valid.longitude,
          capacityMin: valid.capacityMin,
          capacityMax: valid.capacityMax,
          basePrice: valid.basePrice,
          amenities: valid.amenities,
          indoorOutdoor: valid.indoorOutdoor,
          foodOptions: valid.foodOptions,
          parkingAvailable: valid.parkingAvailable ?? false,
          parkingCapacity: valid.parkingCapacity,
          roomsAvailable: valid.roomsAvailable ?? false,
          roomsCount: valid.roomsCount,
          avFeatures: valid.avFeatures,
          styleTags: valid.styleTags,
          operatingHours: valid.operatingHours,
          cancellationPolicy: valid.cancellationPolicy,
          terms: valid.terms,
          primaryContactName: valid.primaryContactName,
          primaryContactPhone: valid.primaryContactPhone,
          secondaryContactName: valid.secondaryContactName,
          secondaryContactPhone: valid.secondaryContactPhone,
          bankAccountName: valid.bankAccountName,
          bankAccountNumber: valid.bankAccountNumber,
          bankIfsc: valid.bankIfsc,
          venueType: valid.venueType as VenueType | undefined,
          changeRequestNotes: null,
          rejectionReason: null,
        },
        include: {
          images: { where: { deletedAt: null } },
          documents: true,
          onboardedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      });

      await tx.businessVerificationHistory.create({
        data: {
          businessId,
          fromStatus,
          toStatus: BusinessStatus.PENDING_VERIFICATION,
          action: 'SUBMITTED',
          notes: 'Draft submitted for verification',
          actorId: salesId,
        },
      });

      return updated;
    });

    await notificationService.notifySuperAdmins({
      type: 'BUSINESS_SUBMITTED',
      title: 'New business pending verification',
      message: `${submitted.businessName} (${submitted.type}) submitted by sales team.`,
      data: { businessId: submitted.id, slug: submitted.slug },
      excludeUserId: salesId,
    });

    await auditService.log({
      userId: salesId,
      action: 'BUSINESS_SUBMITTED',
      entity: 'Business',
      entityId: submitted.id,
      newData: { businessName: submitted.businessName, type: submitted.type },
      ipAddress: meta?.ip,
      userAgent: meta?.ua,
    });

    return submitted;
  }
}

export const businessService = new BusinessService();
