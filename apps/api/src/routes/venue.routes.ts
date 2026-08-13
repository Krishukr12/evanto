import { Router, Request, Response } from 'express';
import { prisma, BookingStatus } from '@venue-manager/database';
import { UserRole } from '@venue-manager/types';
import { getPaginationParams, generateBookingNumber, calculateGST } from '@venue-manager/utils';
import { asyncHandler } from '../middleware/error.middleware';
import { optionalAuth } from '../middleware/auth.middleware';
import { validateQuery } from '../middleware/validate.middleware';
import { venueSearchSchema } from '@venue-manager/validation';
import { notificationService } from '../services/notification.service';
import { authService } from '../services/auth.service';
import { salesGallerySelect, withSalesGallery } from '../lib/venue-gallery';

const router = Router();

router.get(
  '/featured',
  asyncHandler(async (_req: Request, res: Response) => {
    const venues = await prisma.venue.findMany({
      where: { status: 'APPROVED', isFeatured: true, deletedAt: null },
      include: {
        city: { select: { name: true, slug: true } },
        images: { where: { isPrimary: true }, take: 1 },
        business: salesGallerySelect(1),
      },
      orderBy: { rating: 'desc' },
      take: 8,
    });
    res.json({ success: true, data: venues.map(withSalesGallery) });
  }),
);

router.get(
  '/trending',
  asyncHandler(async (_req: Request, res: Response) => {
    const venues = await prisma.venue.findMany({
      where: { status: 'APPROVED', isTrending: true, deletedAt: null },
      include: {
        city: { select: { name: true, slug: true } },
        images: { where: { isPrimary: true }, take: 1 },
        business: salesGallerySelect(1),
      },
      orderBy: { bookingCount: 'desc' },
      take: 8,
    });
    res.json({ success: true, data: venues.map(withSalesGallery) });
  }),
);

router.get(
  '/recently-booked',
  asyncHandler(async (_req: Request, res: Response) => {
    const recentBookings = await prisma.booking.findMany({
      where: { status: { in: ['CONFIRMED', 'FULLY_PAID', 'COMPLETED'] }, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { venueId: true },
      distinct: ['venueId'],
    });

    const venueIds = recentBookings.map((b) => b.venueId);
    const venues = await prisma.venue.findMany({
      where: { id: { in: venueIds }, deletedAt: null },
      include: {
        city: { select: { name: true, slug: true } },
        images: { where: { isPrimary: true }, take: 1 },
        business: salesGallerySelect(1),
      },
    });

    res.json({ success: true, data: venues.map(withSalesGallery) });
  }),
);

router.get(
  '/search',
  optionalAuth,
  validateQuery(venueSearchSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, sortBy, sortOrder, skip } = getPaginationParams(req.query);
    const { city, query, type, minCapacity, maxCapacity, minPrice, maxPrice, rating, isFeatured, eventDate, amenities } =
      req.query;

    const where: Record<string, unknown> = {
      status: 'APPROVED',
      deletedAt: null,
    };

    if (city) {
      where.city = { slug: city as string };
    }
    if (query) {
      where.OR = [
        { name: { contains: query as string, mode: 'insensitive' } },
        { description: { contains: query as string, mode: 'insensitive' } },
        { address: { contains: query as string, mode: 'insensitive' } },
        { city: { name: { contains: query as string, mode: 'insensitive' } } },
      ];
    }
    if (type) where.type = type;
    if (minCapacity) where.capacityMax = { gte: Number(minCapacity) };
    if (maxCapacity) where.capacityMin = { lte: Number(maxCapacity) };
    if (minPrice) where.basePrice = { ...(where.basePrice as object || {}), gte: Number(minPrice) };
    if (maxPrice) where.basePrice = { ...(where.basePrice as object || {}), lte: Number(maxPrice) };
    if (rating) where.rating = { gte: Number(rating) };
    if (isFeatured === 'true' || isFeatured === true) where.isFeatured = true;
    if (amenities && typeof amenities === 'string') {
      const names = amenities.split(',').map((s) => s.trim()).filter(Boolean);
      if (names.length) {
        where.amenities = {
          some: { amenity: { name: { in: names, mode: 'insensitive' } } },
        };
      }
    }
    if (eventDate && typeof eventDate === 'string') {
      const dateKey = eventDate.slice(0, 10);
      where.NOT = {
        availability: {
          some: { date: new Date(`${dateKey}T12:00:00.000Z`), isAvailable: false },
        },
      };
    }

    const orderBy: Record<string, string> = {};
    orderBy[(sortBy as string) || 'createdAt'] = sortOrder;

    const [venues, total] = await Promise.all([
      prisma.venue.findMany({
        where,
        include: {
          city: { select: { name: true, slug: true, state: true } },
          images: { orderBy: { sortOrder: 'asc' }, take: 3 },
          amenities: { include: { amenity: true }, take: 5 },
          business: salesGallerySelect(3),
        },
        orderBy,
        skip,
        take: limit,
      }),
      prisma.venue.count({ where }),
    ]);

    res.json({
      success: true,
      data: venues.map(withSalesGallery),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    });
  }),
);

router.get(
  '/:slug/vendors',
  asyncHandler(async (req: Request, res: Response) => {
    const venue = await prisma.venue.findFirst({
      where: { slug: req.params.slug, deletedAt: null, status: 'APPROVED' },
      select: { id: true, city: { select: { name: true } } },
    });

    if (!venue) {
      return res.status(404).json({ success: false, error: 'Venue not found' });
    }

    const vendors = await prisma.vendor.findMany({
      where: {
        status: 'APPROVED',
        deletedAt: null,
        city: venue.city.name,
      },
      include: {
        services: {
          where: { isActive: true },
          orderBy: { basePrice: 'asc' },
          take: 4,
        },
      },
      orderBy: [{ rating: 'desc' }, { reviewCount: 'desc' }],
      take: 12,
    });

    res.json({ success: true, data: vendors });
  }),
);

router.post(
  '/:slug/availability/send-otp',
  asyncHandler(async (req: Request, res: Response) => {
    const venue = await prisma.venue.findFirst({
      where: { slug: req.params.slug, deletedAt: null, status: 'APPROVED' },
      select: { id: true, name: true },
    });

    if (!venue) {
      return res.status(404).json({ success: false, error: 'Venue not found' });
    }

    const phone = String(req.body?.phone || '').replace(/\D/g, '');
    if (phone.length < 10) {
      return res.status(400).json({ success: false, error: 'Enter a valid 10-digit phone number' });
    }

    // Mock OTP — any phone accepted; real SMS integration later
    res.json({
      success: true,
      data: {
        message: 'OTP sent successfully',
        phone,
        expiresIn: 300,
        mockOtpHint: 'Use any 4-digit OTP for now',
      },
    });
  }),
);

router.post(
  '/:slug/availability/verify-otp',
  asyncHandler(async (req: Request, res: Response) => {
    const venue = await prisma.venue.findFirst({
      where: { slug: req.params.slug, deletedAt: null, status: 'APPROVED' },
      select: { id: true },
    });

    if (!venue) {
      return res.status(404).json({ success: false, error: 'Venue not found' });
    }

    const phone = String(req.body?.phone || '').replace(/\D/g, '');
    const otp = String(req.body?.otp || '').trim();

    if (phone.length < 10) {
      return res.status(400).json({ success: false, error: 'Enter a valid phone number' });
    }
    if (!/^\d{4,6}$/.test(otp)) {
      return res.status(400).json({ success: false, error: 'Enter a valid OTP' });
    }

    // Mock verification — accepts any OTP for now
    res.json({
      success: true,
      data: {
        verified: true,
        phone,
        verificationToken: `mock_${venue.id}_${Date.now()}`,
      },
    });
  }),
);

router.get(
  '/:slug',
  optionalAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const venue = await prisma.venue.findFirst({
      where: { slug: req.params.slug, deletedAt: null, status: 'APPROVED' },
      include: {
        city: true,
        images: { orderBy: { sortOrder: 'asc' } },
        amenities: { include: { amenity: true } },
        packages: { where: { isActive: true, deletedAt: null } },
        pricingRules: { where: { isActive: true } },
        reviews: {
          where: { isPublished: true, deletedAt: null },
          include: { user: { select: { firstName: true, lastName: true, avatar: true } } },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        owner: { select: { firstName: true, lastName: true, phone: true } },
        business: salesGallerySelect(),
      },
    });

    if (!venue) {
      return res.status(404).json({ success: false, error: 'Venue not found' });
    }

    await prisma.venue.update({
      where: { id: venue.id },
      data: { viewCount: { increment: 1 } },
    });

    res.json({ success: true, data: withSalesGallery(venue) });
  }),
);

router.get(
  '/:slug/availability',
  asyncHandler(async (req: Request, res: Response) => {
    const venue = await prisma.venue.findFirst({
      where: { slug: req.params.slug, deletedAt: null, status: 'APPROVED' },
      select: { id: true },
    });

    if (!venue) {
      return res.status(404).json({ success: false, error: 'Venue not found' });
    }

    const startDate = req.query.startDate
      ? new Date(req.query.startDate as string)
      : new Date();
    const endDate = req.query.endDate
      ? new Date(req.query.endDate as string)
      : new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);

    const slots = await prisma.availabilitySlot.findMany({
      where: {
        venueId: venue.id,
        date: { gte: startDate, lte: endDate },
      },
      orderBy: { date: 'asc' },
    });

    res.json({ success: true, data: slots });
  }),
);

router.post(
  '/:slug/book',
  asyncHandler(async (req: Request, res: Response) => {
    const venue = await prisma.venue.findFirst({
      where: { slug: req.params.slug, deletedAt: null, status: 'APPROVED' },
      select: {
        id: true,
        name: true,
        basePrice: true,
        capacityMin: true,
        capacityMax: true,
        businessId: true,
        ownerId: true,
      },
    });

    if (!venue) {
      return res.status(404).json({ success: false, error: 'Venue not found' });
    }

    const phone = String(req.body?.phone || '').replace(/\D/g, '');
    const eventDateStr = String(req.body?.eventDate || '').slice(0, 10);
    const guestCount = Number(req.body?.guestCount);
    const eventType = String(req.body?.eventType || 'WEDDING');

    if (phone.length < 10) {
      return res.status(400).json({ success: false, error: 'Valid phone number required' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDateStr)) {
      return res.status(400).json({ success: false, error: 'Valid event date required' });
    }
    if (!Number.isFinite(guestCount) || guestCount < 1 || guestCount > venue.capacityMax) {
      return res.status(400).json({
        success: false,
        error: `Guest count must be between 1 and ${venue.capacityMax}`,
      });
    }

    const eventDate = new Date(`${eventDateStr}T12:00:00.000Z`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (eventDate < today) {
      return res.status(400).json({ success: false, error: 'Cannot book a past date' });
    }

    const existingSlot = await prisma.availabilitySlot.findUnique({
      where: { venueId_date: { venueId: venue.id, date: eventDate } },
    });
    if (existingSlot && !existingSlot.isAvailable) {
      return res.status(400).json({ success: false, error: 'Selected date is no longer available' });
    }

    const phoneNormalized = phone.slice(-10);

    let customer = await prisma.user.findFirst({
      where: {
        deletedAt: null,
        role: 'CUSTOMER',
        OR: [{ phone: phoneNormalized }, { phone: { endsWith: phoneNormalized } }],
      },
    });
    if (!customer) {
      customer = await prisma.user.create({
        data: {
          email: `${phoneNormalized}@phone.evanto.co.in`,
          phone: phoneNormalized,
          firstName: 'Guest',
          lastName: phoneNormalized.slice(-4),
          role: UserRole.CUSTOMER,
          status: 'ACTIVE',
          phoneVerified: true,
        },
      });
    }

    const subtotal = Number(venue.basePrice);
    const gst = calculateGST(subtotal, 18);
    const totalAmount = gst.total;

    const booking = await prisma.$transaction(async (tx) => {
      const created = await tx.booking.create({
        data: {
          bookingNumber: generateBookingNumber(),
          customerId: customer!.id,
          venueId: venue.id,
          businessId: venue.businessId,
          eventType: eventType as 'WEDDING',
          eventDate,
          eventStartTime: '18:00',
          eventEndTime: '23:00',
          guestCount,
          status: BookingStatus.CONFIRMED,
          subtotal,
          taxAmount: gst.cgst + gst.sgst + gst.igst,
          totalAmount,
          paidAmount: 0,
          specialRequests: `Booked via phone +91${phone.slice(-10)}`,
        },
        select: {
          id: true,
          bookingNumber: true,
          eventDate: true,
          guestCount: true,
          status: true,
          totalAmount: true,
        },
      });

      await tx.availabilitySlot.upsert({
        where: { venueId_date: { venueId: venue.id, date: eventDate } },
        create: {
          venueId: venue.id,
          date: eventDate,
          isAvailable: false,
          bookingId: created.id,
        },
        update: {
          isAvailable: false,
          bookingId: created.id,
        },
      });

      await tx.venue.update({
        where: { id: venue.id },
        data: { bookingCount: { increment: 1 } },
      });

      await tx.bookingStatusHistory.create({
        data: {
          bookingId: created.id,
          fromStatus: null,
          toStatus: BookingStatus.CONFIRMED,
          changedBy: customer!.id,
          reason: 'Instant confirmation (demo booking)',
        },
      });

      await tx.bookingTimeline.create({
        data: {
          bookingId: created.id,
          title: 'Booking Confirmed',
          description: `Your venue reservation at ${venue.name} is confirmed.`,
          eventAt: new Date(),
          createdBy: customer!.id,
        },
      });

      return created;
    });

    const { bootstrapWorkspaceForBooking } = await import('../services/event-workspace.service');
    await bootstrapWorkspaceForBooking(booking.id);

    try {
      await notificationService.notify({
        userId: customer.id,
        type: 'BOOKING_APPROVED',
        title: 'Booking confirmed',
        message: `Your event at ${venue.name} on ${eventDateStr} is confirmed. Booking ${booking.bookingNumber}.`,
        data: { bookingId: booking.id, bookingNumber: booking.bookingNumber },
      });
    } catch (err) {
      console.warn('[book] notification failed:', err);
    }

    const auth = await authService.createSessionForUser(customer.id);

    res.status(201).json({
      success: true,
      data: {
        ...booking,
        venueName: venue.name,
        phone: phone.slice(-10),
        auth,
      },
    });
  }),
);

export default router;
