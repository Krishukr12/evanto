import { Router } from 'express';
import multer from 'multer';
import { prisma } from '@venue-manager/database';
import { authenticate, authorize, requireRole } from '../middleware/auth.middleware';
import { validateBody, validateParams } from '../middleware/validate.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { mediaUpload, imageTooLargeError } from '../middleware/upload.middleware';
import {
  requireModule,
  requireModuleQuota,
  requireQuota,
  resolveOwnerOrganization,
  requireActiveSubscription,
} from '../middleware/entitlement.middleware';
import { UserRole, PERMISSIONS } from '@venue-manager/types';
import {
  createBusinessSchema,
  updateBusinessSchema,
  ownerBookingActionSchema,
  ownerCreateBookingSchema,
  ownerUpdateBookingSchema,
} from '@venue-manager/validation';
import { businessService } from '../services/business.service';
import { bookingService } from '../services/booking.service';
import { ownerDashboardService } from '../services/owner-dashboard.service';
import { ownerCrmService } from '../services/owner-crm.service';
import { mediaService } from '../services/media';
import { meteringService } from '../services/saas/metering.service';
import { AppError } from '../lib/errors';
import { syncLinkedVenueGallery } from '../lib/venue-gallery';
import { z } from 'zod';

const router = Router();

router.use(authenticate, requireRole(UserRole.VENUE_OWNER, UserRole.VENDOR));

router.get(
  '/dashboard',
  authorize(PERMISSIONS.ANALYTICS_READ, PERMISSIONS.BUSINESS_READ),
  asyncHandler(async (req, res) => {
    const data = await ownerDashboardService.getOverview(
      req.user!.id,
      typeof req.query.businessId === 'string' ? req.query.businessId : undefined,
    );
    res.json({ success: true, data });
  }),
);

router.get(
  '/businesses',
  authorize(PERMISSIONS.BUSINESS_READ),
  asyncHandler(async (req, res) => {
    const list = await businessService.listByOwner(req.user!.id);
    res.json({ success: true, data: list });
  }),
);

router.post(
  '/businesses',
  authorize(PERMISSIONS.BUSINESS_CREATE),
  ...requireModuleQuota(null, 'venues.max'),
  validateBody(createBusinessSchema),
  asyncHandler(async (req, res) => {
    const business = await businessService.createByOwner(req.user!.id, req.body, {
      ip: req.ip,
      ua: req.headers['user-agent'],
    });
    res.status(201).json({ success: true, data: business });
  }),
);

router.get(
  '/businesses/:id',
  authorize(PERMISSIONS.BUSINESS_READ),
  validateParams(z.object({ id: z.string().cuid() })),
  asyncHandler(async (req, res) => {
    const business = await businessService.getById(req.params.id);
    if (business.ownerId !== req.user!.id) {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }
    res.json({ success: true, data: business });
  }),
);

router.patch(
  '/businesses/:id',
  authorize(PERMISSIONS.BUSINESS_UPDATE),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(updateBusinessSchema),
  asyncHandler(async (req, res) => {
    const business = await businessService.updateOwnerBusiness(req.user!.id, req.params.id, req.body);
    res.json({ success: true, data: business });
  }),
);

router.post(
  '/businesses/:id/packages',
  authorize(PERMISSIONS.BUSINESS_UPDATE),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(z.object({
    name: z.string().min(2),
    description: z.string().optional(),
    price: z.number().positive(),
    minGuests: z.number().optional(),
    maxGuests: z.number().optional(),
  })),
  asyncHandler(async (req, res) => {
    const business = await prisma.business.findFirst({
      where: { id: req.params.id, ownerId: req.user!.id, status: 'APPROVED' },
    });
    if (!business) return res.status(404).json({ success: false, error: 'Business not found' });
    const pkg = await prisma.businessPackage.create({ data: { businessId: business.id, ...req.body } });
    res.status(201).json({ success: true, data: pkg });
  }),
);

router.post(
  '/businesses/:id/availability',
  authorize(PERMISSIONS.BUSINESS_UPDATE),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(z.object({
    date: z.string(),
    isAvailable: z.boolean().default(true),
    price: z.number().optional(),
  })),
  asyncHandler(async (req, res) => {
    const business = await prisma.business.findFirst({
      where: { id: req.params.id, ownerId: req.user!.id, status: 'APPROVED' },
    });
    if (!business) return res.status(404).json({ success: false, error: 'Business not found' });
    const slot = await prisma.businessAvailability.upsert({
      where: {
        businessId_date: {
          businessId: business.id,
          date: new Date(req.body.date),
        },
      },
      create: {
        businessId: business.id,
        date: new Date(req.body.date),
        isAvailable: req.body.isAvailable,
        price: req.body.price,
      },
      update: {
        isAvailable: req.body.isAvailable,
        price: req.body.price,
      },
    });
    res.json({ success: true, data: slot });
  }),
);

router.post(
  '/businesses/:id/images',
  authorize(PERMISSIONS.BUSINESS_UPDATE),
  validateParams(z.object({ id: z.string().cuid() })),
  (req, res, next) => {
    mediaUpload.single('file')(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(imageTooLargeError());
        }
        return next(AppError.badRequest(err.message));
      }
      return next(err);
    });
  },
  asyncHandler(async (req, res) => {
    const business = await prisma.business.findFirst({
      where: { id: req.params.id, ownerId: req.user!.id, status: 'APPROVED', deletedAt: null },
    });
    if (!business) return res.status(404).json({ success: false, error: 'Business not found' });

    let url = typeof req.body?.url === 'string' ? req.body.url : undefined;
    let publicId: string | undefined;
    let assetId: string | undefined;
    let width: number | undefined;
    let height: number | undefined;
    let format: string | undefined;
    let bytes: number | undefined;
    let resourceType: string | undefined;
    let mediaAssetId: string | undefined;
    let caption =
      typeof req.body?.caption === 'string' ? req.body.caption : undefined;
    const isPrimaryRaw = req.body?.isPrimary;
    const isPrimary =
      isPrimaryRaw === true ||
      isPrimaryRaw === 'true' ||
      isPrimaryRaw === '1'
        ? true
        : isPrimaryRaw === false || isPrimaryRaw === 'false' || isPrimaryRaw === '0'
          ? false
          : undefined;

    if (req.file) {
      await meteringService.assertStorageUpload({
        ownerId: req.user!.id,
        bytes: req.file.size,
      });
      const uploaded = await mediaService.upload({
        file: req.file,
        entityType: 'business',
        entityId: business.id,
        category: 'gallery',
        uploadedById: req.user!.id,
      });
      url = uploaded.secureUrl;
      publicId = uploaded.publicId;
      assetId = uploaded.assetId ?? undefined;
      width = uploaded.width ?? undefined;
      height = uploaded.height ?? undefined;
      format = uploaded.format ?? undefined;
      bytes = uploaded.bytes;
      resourceType = uploaded.resourceType;
      mediaAssetId = uploaded.id;
      await meteringService.recordStorageUpload({
        ownerId: req.user!.id,
        bytes: uploaded.bytes || req.file.size,
      });
    } else if (typeof req.body?.mediaAssetId === 'string') {
      // Attach a previously uploaded MediaAsset (e.g. from temp → gallery)
      const asset = await mediaService.getById(req.body.mediaAssetId);
      if (!asset) {
        return res.status(404).json({ success: false, error: 'Media asset not found' });
      }
      url = asset.secureUrl;
      publicId = asset.publicId;
      assetId = asset.assetId ?? undefined;
      width = asset.width ?? undefined;
      height = asset.height ?? undefined;
      format = asset.format ?? undefined;
      bytes = asset.bytes;
      resourceType = asset.resourceType;
      mediaAssetId = asset.id;
    } else {
      if (typeof req.body?.publicId === 'string') publicId = req.body.publicId;
      if (typeof req.body?.assetId === 'string') assetId = req.body.assetId;
      if (typeof req.body?.format === 'string') format = req.body.format;
      if (typeof req.body?.resourceType === 'string') resourceType = req.body.resourceType;
      if (typeof req.body?.width === 'number') width = req.body.width;
      if (typeof req.body?.height === 'number') height = req.body.height;
      if (typeof req.body?.bytes === 'number') bytes = req.body.bytes;
    }

    if (!url) {
      return res.status(400).json({
        success: false,
        error: 'Provide multipart file, mediaAssetId, or JSON body { url }',
      });
    }

    try {
      z.string().url().parse(url);
    } catch {
      return res.status(400).json({ success: false, error: 'Invalid image URL' });
    }

    const count = await prisma.businessImage.count({
      where: { businessId: business.id, deletedAt: null },
    });
    const makePrimary = isPrimary ?? count === 0;
    if (makePrimary) {
      await prisma.businessImage.updateMany({
        where: { businessId: business.id, deletedAt: null },
        data: { isPrimary: false },
      });
    }
    const image = await prisma.businessImage.create({
      data: {
        businessId: business.id,
        url,
        publicId,
        assetId,
        width,
        height,
        format,
        bytes,
        resourceType,
        mediaAssetId,
        caption,
        isPrimary: makePrimary,
        sortOrder: count,
      },
    });
    await syncLinkedVenueGallery(business.id);
    res.status(201).json({ success: true, data: image });
  }),
);

router.patch(
  '/businesses/:id/images/:imageId',
  authorize(PERMISSIONS.BUSINESS_UPDATE),
  validateParams(z.object({ id: z.string().cuid(), imageId: z.string().cuid() })),
  validateBody(
    z.object({
      isPrimary: z.boolean().optional(),
      caption: z.string().max(200).nullable().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const business = await prisma.business.findFirst({
      where: { id: req.params.id, ownerId: req.user!.id, status: 'APPROVED', deletedAt: null },
    });
    if (!business) return res.status(404).json({ success: false, error: 'Business not found' });

    const existing = await prisma.businessImage.findFirst({
      where: {
        id: req.params.imageId,
        businessId: business.id,
        deletedAt: null,
      },
    });
    if (!existing) return res.status(404).json({ success: false, error: 'Image not found' });

    if (req.body.isPrimary === true) {
      await prisma.$transaction([
        prisma.businessImage.updateMany({
          where: { businessId: business.id, deletedAt: null },
          data: { isPrimary: false },
        }),
        prisma.businessImage.update({
          where: { id: existing.id },
          data: {
            isPrimary: true,
            ...(req.body.caption !== undefined ? { caption: req.body.caption } : {}),
          },
        }),
      ]);
    } else {
      await prisma.businessImage.update({
        where: { id: existing.id },
        data: {
          ...(req.body.isPrimary === false ? { isPrimary: false } : {}),
          ...(req.body.caption !== undefined ? { caption: req.body.caption } : {}),
        },
      });
    }

    const images = await prisma.businessImage.findMany({
      where: { businessId: business.id, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    await syncLinkedVenueGallery(business.id);
    res.json({ success: true, data: images });
  }),
);

router.put(
  '/businesses/:id/images/reorder',
  authorize(PERMISSIONS.BUSINESS_UPDATE),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(z.object({ imageIds: z.array(z.string().cuid()).min(1) })),
  asyncHandler(async (req, res) => {
    const business = await prisma.business.findFirst({
      where: { id: req.params.id, ownerId: req.user!.id, status: 'APPROVED', deletedAt: null },
    });
    if (!business) return res.status(404).json({ success: false, error: 'Business not found' });

    const existing = await prisma.businessImage.findMany({
      where: { businessId: business.id, deletedAt: null },
      select: { id: true },
    });
    const existingIds = new Set(existing.map((i) => i.id));
    const imageIds = req.body.imageIds as string[];
    if (imageIds.length !== existingIds.size || imageIds.some((id) => !existingIds.has(id))) {
      return res.status(400).json({
        success: false,
        error: 'imageIds must include every gallery image exactly once',
      });
    }

    await prisma.$transaction(
      imageIds.map((imageId, index) =>
        prisma.businessImage.update({
          where: { id: imageId },
          data: { sortOrder: index },
        }),
      ),
    );

    const images = await prisma.businessImage.findMany({
      where: { businessId: business.id, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    await syncLinkedVenueGallery(business.id);
    res.json({ success: true, data: images });
  }),
);

router.delete(
  '/businesses/:id/images/:imageId',
  authorize(PERMISSIONS.BUSINESS_UPDATE),
  validateParams(z.object({ id: z.string().cuid(), imageId: z.string().cuid() })),
  asyncHandler(async (req, res) => {
    const business = await prisma.business.findFirst({
      where: { id: req.params.id, ownerId: req.user!.id, status: 'APPROVED', deletedAt: null },
    });
    if (!business) return res.status(404).json({ success: false, error: 'Business not found' });

    const existing = await prisma.businessImage.findFirst({
      where: {
        id: req.params.imageId,
        businessId: business.id,
        deletedAt: null,
      },
    });
    if (!existing) return res.status(404).json({ success: false, error: 'Image not found' });

    // Soft-delete DB row, then remove from Cloudinary via MediaService
    await prisma.businessImage.update({
      where: { id: existing.id },
      data: { deletedAt: new Date(), isPrimary: false },
    });

    if (existing.publicId) {
      try {
        await mediaService.deleteByPublicId(existing.publicId, { skipNotFound: true });
      } catch {
        // Cloudinary cleanup best-effort; gallery row already soft-deleted
      }
    }

    const remaining = await prisma.businessImage.findMany({
      where: { businessId: business.id, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    // Keep a thumbnail if the deleted one was primary.
    if (existing.isPrimary && remaining[0]) {
      await prisma.businessImage.update({
        where: { id: remaining[0].id },
        data: { isPrimary: true },
      });
      remaining[0].isPrimary = true;
    }

    // Compact sortOrder
    await prisma.$transaction(
      remaining.map((img, index) =>
        prisma.businessImage.update({
          where: { id: img.id },
          data: { sortOrder: index },
        }),
      ),
    );

    const images = remaining.map((img, index) => ({ ...img, sortOrder: index }));
    await syncLinkedVenueGallery(business.id);
    res.json({ success: true, data: images });
  }),
);

router.get(
  '/bookings',
  authorize(PERMISSIONS.BOOKING_READ),
  asyncHandler(async (req, res) => {
    const list = await bookingService.listForOwner(
      req.user!.id,
      typeof req.query.businessId === 'string' ? req.query.businessId : undefined,
    );
    res.json({ success: true, data: list });
  }),
);

router.post(
  '/bookings',
  authorize(PERMISSIONS.BOOKING_CREATE, PERMISSIONS.BOOKING_UPDATE),
  resolveOwnerOrganization,
  requireActiveSubscription,
  requireQuota('bookings.monthly', { meterOnSuccess: true }),
  validateBody(ownerCreateBookingSchema),
  asyncHandler(async (req, res) => {
    const booking = await bookingService.createByOwner(req.user!.id, req.body);
    res.status(201).json({ success: true, data: booking });
  }),
);

router.patch(
  '/bookings/:id',
  authorize(PERMISSIONS.BOOKING_UPDATE),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(ownerUpdateBookingSchema),
  asyncHandler(async (req, res) => {
    const booking = await bookingService.updateByOwner(req.user!.id, req.params.id, req.body);
    res.json({ success: true, data: booking });
  }),
);

router.post(
  '/bookings/:id/action',
  authorize(PERMISSIONS.BOOKING_APPROVE),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(ownerBookingActionSchema),
  asyncHandler(async (req, res) => {
    const booking = await bookingService.ownerAction(
      req.user!.id,
      req.params.id,
      req.body.action,
      {
        reason: req.body.reason,
        counterAmount: req.body.counterAmount,
        message: req.body.message,
      },
    );
    res.json({ success: true, data: booking });
  }),
);

// ─── Phase 8 CRM modules ────────────────────────────────────────────────────

router.get(
  '/leads',
  authorize(PERMISSIONS.LEAD_READ),
  ...requireModule('module.crm'),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.listLeads(req.user!.id, {
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      businessId: typeof req.query.businessId === 'string' ? req.query.businessId : undefined,
    });
    res.json({ success: true, data });
  }),
);

router.post(
  '/leads',
  authorize(PERMISSIONS.LEAD_CREATE),
  ...requireModuleQuota('module.crm', 'leads.monthly', { meterOnSuccess: true }),
  validateBody(
    z.object({
      firstName: z.string().min(1),
      lastName: z.string().optional(),
      phone: z.string().min(8),
      email: z.string().email().optional(),
      source: z.string().optional(),
      eventType: z.string().optional(),
      eventDate: z.string().optional(),
      guestCount: z.number().int().optional(),
      budget: z.number().optional(),
      notes: z.string().optional(),
      businessId: z.string().cuid().optional(),
      venueId: z.string().cuid().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.createLead(req.user!.id, req.body);
    res.status(201).json({ success: true, data });
  }),
);

router.patch(
  '/leads/:id',
  authorize(PERMISSIONS.LEAD_UPDATE),
  ...requireModule('module.crm'),
  validateParams(z.object({ id: z.string().min(1) })),
  validateBody(
    z.object({
      status: z
        .enum([
          'NEW',
          'ASSIGNED',
          'CONTACTED',
          'CUSTOMER_INTERESTED',
          'VENUE_SHORTLISTED',
          'NEGOTIATION',
          'QUOTATION_SENT',
          'WAITING_FOR_CUSTOMER',
          'WAITING_FOR_VENUE',
          'BOOKING_CONFIRMED',
          'WON',
          'LOST',
          'CANCELLED',
          'SPAM',
        ])
        .optional(),
      notes: z.string().optional(),
      quotationAmount: z.number().optional(),
      followUpAt: z.string().optional(),
      lostReason: z.string().optional(),
      guestCount: z.number().int().optional(),
      budget: z.number().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.updateLead(req.user!.id, req.params.id, req.body);
    res.json({ success: true, data });
  }),
);

router.get(
  '/leads/:id',
  authorize(PERMISSIONS.LEAD_READ),
  ...requireModule('module.crm'),
  validateParams(z.object({ id: z.string().min(1) })),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.getLead(req.user!.id, req.params.id);
    res.json({ success: true, data });
  }),
);

// Owner converts an agreed lead into a CONFIRMED booking (counts toward booking quota).
router.post(
  '/leads/:id/convert',
  authorize(PERMISSIONS.BOOKING_CREATE, PERMISSIONS.BOOKING_UPDATE),
  resolveOwnerOrganization,
  requireActiveSubscription,
  requireQuota('bookings.monthly', { meterOnSuccess: true }),
  validateParams(z.object({ id: z.string().min(1) })),
  validateBody(
    z.object({
      businessId: z.string().cuid().optional(),
      venueId: z.string().cuid().optional(),
      eventType: z.string().optional(),
      eventDate: z
        .string()
        .datetime()
        .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
      eventStartTime: z.string().max(20).optional(),
      eventEndTime: z.string().max(20).optional(),
      guestCount: z.number().int().positive().max(100_000).optional(),
      quotedAmount: z.number().positive().max(100_000_000).optional(),
      specialRequests: z.string().max(5000).optional(),
      internalNotes: z.string().max(5000).optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const booking = await ownerCrmService.convertLead(req.user!.id, req.params.id, req.body);
    res.status(201).json({ success: true, data: booking });
  }),
);

router.get(
  '/customers',
  authorize(PERMISSIONS.BOOKING_READ),
  ...requireModule('module.crm'),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.listCustomers(req.user!.id, {
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      businessId: typeof req.query.businessId === 'string' ? req.query.businessId : undefined,
    });
    res.json({ success: true, data });
  }),
);

router.get(
  '/calendar',
  authorize(PERMISSIONS.BOOKING_READ, PERMISSIONS.BUSINESS_READ),
  ...requireModule('module.calendar'),
  asyncHandler(async (req, res) => {
    const from =
      typeof req.query.from === 'string'
        ? req.query.from
        : new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    const to =
      typeof req.query.to === 'string'
        ? req.query.to
        : new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString();
    const data = await ownerCrmService.getCalendar(
      req.user!.id,
      from,
      to,
      typeof req.query.businessId === 'string' ? req.query.businessId : undefined,
    );
    res.json({ success: true, data });
  }),
);

router.get(
  '/invoices',
  authorize(PERMISSIONS.PAYMENT_READ),
  ...requireModule('module.invoices'),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.listInvoices(req.user!.id, {
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      businessId: typeof req.query.businessId === 'string' ? req.query.businessId : undefined,
    });
    res.json({ success: true, data });
  }),
);

router.get(
  '/payments',
  authorize(PERMISSIONS.PAYMENT_READ),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.listPayments(req.user!.id, {
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      businessId: typeof req.query.businessId === 'string' ? req.query.businessId : undefined,
    });
    res.json({ success: true, data });
  }),
);

router.get(
  '/tasks',
  authorize(PERMISSIONS.BUSINESS_READ),
  ...requireModule('module.crm'),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.listTasks(req.user!.id, {
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      businessId: typeof req.query.businessId === 'string' ? req.query.businessId : undefined,
    });
    res.json({ success: true, data });
  }),
);

router.post(
  '/tasks',
  authorize(PERMISSIONS.BUSINESS_UPDATE),
  ...requireModule('module.crm'),
  validateBody(
    z.object({
      title: z.string().min(2),
      description: z.string().optional(),
      priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
      dueAt: z.string().optional(),
      businessId: z.string().cuid().optional(),
      leadId: z.string().cuid().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.createTask(req.user!.id, req.body);
    res.status(201).json({ success: true, data });
  }),
);

router.patch(
  '/tasks/:id',
  authorize(PERMISSIONS.BUSINESS_UPDATE),
  ...requireModule('module.crm'),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(
    z.object({
      status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
      priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
      title: z.string().min(2).optional(),
      dueAt: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.updateTask(req.user!.id, req.params.id, req.body);
    res.json({ success: true, data });
  }),
);

router.get(
  '/staff',
  authorize(PERMISSIONS.BUSINESS_READ),
  ...requireModule('module.staff'),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.listStaff(
      req.user!.id,
      typeof req.query.businessId === 'string' ? req.query.businessId : undefined,
    );
    res.json({ success: true, data });
  }),
);

router.post(
  '/staff',
  authorize(PERMISSIONS.BUSINESS_UPDATE),
  ...requireModuleQuota('module.staff', 'staff.max'),
  validateBody(
    z.object({
      businessId: z.string().cuid(),
      name: z.string().min(2),
      email: z.string().email().optional(),
      phone: z.string().optional(),
      role: z.string().optional(),
      notes: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.createStaff(req.user!.id, req.body);
    res.status(201).json({ success: true, data });
  }),
);

router.patch(
  '/staff/:id',
  authorize(PERMISSIONS.BUSINESS_UPDATE),
  ...requireModule('module.staff'),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(
    z.object({
      name: z.string().min(2).optional(),
      role: z.string().optional(),
      status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
      phone: z.string().optional(),
      email: z.string().email().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.updateStaff(req.user!.id, req.params.id, req.body);
    res.json({ success: true, data });
  }),
);

router.get(
  '/inventory',
  authorize(PERMISSIONS.BUSINESS_READ),
  ...requireModule('module.inventory'),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.listInventory(
      req.user!.id,
      typeof req.query.businessId === 'string' ? req.query.businessId : undefined,
    );
    res.json({ success: true, data });
  }),
);

router.post(
  '/inventory',
  authorize(PERMISSIONS.BUSINESS_UPDATE),
  ...requireModule('module.inventory'),
  validateBody(
    z.object({
      businessId: z.string().cuid(),
      name: z.string().min(2),
      sku: z.string().optional(),
      category: z.string().optional(),
      quantity: z.number().int().optional(),
      unit: z.string().optional(),
      reorderLevel: z.number().int().optional(),
      unitCost: z.number().optional(),
      notes: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.createInventory(req.user!.id, req.body);
    res.status(201).json({ success: true, data });
  }),
);

router.patch(
  '/inventory/:id',
  authorize(PERMISSIONS.BUSINESS_UPDATE),
  ...requireModule('module.inventory'),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(
    z.object({
      quantity: z.number().int().optional(),
      reorderLevel: z.number().int().optional(),
      name: z.string().min(2).optional(),
      category: z.string().optional(),
      notes: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.updateInventory(req.user!.id, req.params.id, req.body);
    res.json({ success: true, data });
  }),
);

router.get(
  '/reports',
  authorize(PERMISSIONS.ANALYTICS_READ),
  ...requireModuleQuota('module.reports', 'reports.monthly', { meterOnSuccess: true }),
  asyncHandler(async (req, res) => {
    const days = Number(req.query.days) || 30;
    const data = await ownerCrmService.getReports(
      req.user!.id,
      days,
      typeof req.query.businessId === 'string' ? req.query.businessId : undefined,
    );
    res.json({ success: true, data });
  }),
);

router.get(
  '/settings/businesses',
  authorize(PERMISSIONS.BUSINESS_READ),
  asyncHandler(async (req, res) => {
    const data = await ownerCrmService.listSettingsBusinesses(req.user!.id);
    res.json({ success: true, data });
  }),
);

export default router;
