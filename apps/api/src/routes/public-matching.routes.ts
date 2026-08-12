import { Router } from 'express';
import {
  publicVenueMatchSchema,
  publicVenueEnquirySchema,
  publicEnquiryVerifySchema,
  publicRecommendationQuerySchema,
  publicOtpRequestSchema,
  publicOtpVerifySchema,
} from '@venue-manager/validation';
import { validateBody, validateQuery, validateParams } from '../middleware/validate.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { optionalAuth } from '../middleware/auth.middleware';
import { conciergeLeadService } from '../services/concierge-lead.service';
import { masterEnquiryService } from '../services/master-enquiry.service';
import { recommendationService } from '../services/recommendation.service';
import { otpProvider } from '../services/otp-provider';
import { authService } from '../services/auth.service';
import { AppError } from '../lib/errors';
import { z } from 'zod';

const router = Router();

/**
 * Public venue matching — creates a MasterEnquiry (ConciergeLead) and returns ranked suggestions.
 */
router.post(
  '/venue-matches',
  validateBody(publicVenueMatchSchema),
  asyncHandler(async (req, res) => {
    const { limit, ...rest } = req.body as {
      limit?: number;
    } & Record<string, unknown>;
    const data = await conciergeLeadService.createFromPublicEnquiry({
      ...(rest as Parameters<typeof conciergeLeadService.createFromPublicEnquiry>[0]),
      source: (rest.source as 'NEED_HELP_BOOKING' | 'REQUEST_CALLBACK' | undefined) || 'NEED_HELP_BOOKING',
      limit,
    });
    res.status(201).json({ success: true, data });
  }),
);

/**
 * Live AI recommendations — does NOT create a lead.
 */
router.get(
  '/recommendations',
  validateQuery(publicRecommendationQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      city?: string;
      locality?: string;
      eventType?: string;
      guestCount?: number;
      budget?: number;
      budgetMin?: number;
      budgetMax?: number;
      indoorOutdoor?: 'INDOOR' | 'OUTDOOR' | 'EITHER';
      preferredDate?: string;
      latitude?: number;
      longitude?: number;
      radiusKm?: number;
      venueSlug?: string;
      mode?: 'recommend' | 'nearby' | 'similar' | 'trending' | 'popular';
      limit?: number;
      q?: string;
    };
    const data = await recommendationService.recommend({
      preferredCity: q.city,
      preferredLocality: q.locality,
      eventType: q.eventType,
      guestCount: q.guestCount,
      budget: q.budget,
      budgetMin: q.budgetMin,
      budgetMax: q.budgetMax,
      indoorOutdoor: q.indoorOutdoor,
      preferredDate: q.preferredDate,
      latitude: q.latitude,
      longitude: q.longitude,
      radiusKm: q.radiusKm,
      venueSlug: q.venueSlug,
      mode: q.mode,
      limit: q.limit,
      q: q.q,
    });
    res.json({ success: true, data });
  }),
);

router.get(
  '/search/autocomplete',
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const limit = Math.min(Number(req.query.limit) || 8, 20);
    const data = await recommendationService.autocomplete(q, limit);
    res.json({ success: true, data });
  }),
);

/** Pluggable OTP — static 1234 for now. */
router.post(
  '/otp/request',
  validateBody(publicOtpRequestSchema),
  asyncHandler(async (req, res) => {
    try {
      const data = await otpProvider.requestOtp(req.body.phone);
      res.json({ success: true, data });
    } catch (e) {
      throw AppError.badRequest(e instanceof Error ? e.message : 'Invalid phone');
    }
  }),
);

router.post(
  '/otp/verify',
  validateBody(publicOtpVerifySchema),
  asyncHandler(async (req, res) => {
    const ok = await otpProvider.verifyOtp(req.body.phone, req.body.otp);
    if (!ok) throw AppError.badRequest('Invalid OTP. Use 1234 for now.');
    const auth = await authService.verifyOtp(req.body.phone, req.body.otp);
    res.json({ success: true, data: { verified: true, ...auth } });
  }),
);

/**
 * Check Availability enquiry — creates MasterEnquiry immediately (phoneVerified=false by default).
 */
router.post(
  '/enquiries',
  optionalAuth,
  validateBody(publicVenueEnquirySchema),
  asyncHandler(async (req, res) => {
    const body = req.body as {
      customerName?: string;
      phone: string;
      email?: string;
      eventType?: string;
      eventDate?: string;
      guestCount?: number;
      budget?: number;
      specialRequirements?: string;
      indoorOutdoor?: 'INDOOR' | 'OUTDOOR' | 'EITHER';
      preferredCity?: string;
      venueId?: string;
      venueSlug?: string;
      businessId?: string;
      customerId?: string;
      phoneVerified?: boolean;
    };

    const data = await masterEnquiryService.createFromVenueEnquiry({
      ...body,
      phoneVerified: body.phoneVerified ?? false,
      customerId: req.user?.id || body.customerId,
    });
    res.status(201).json({ success: true, data });
  }),
);

/**
 * Verify WhatsApp OTP for an existing enquiry → sets phoneVerified=true.
 */
router.post(
  '/enquiries/:id/verify',
  optionalAuth,
  validateParams(z.object({ id: z.string().min(1) })),
  validateBody(publicEnquiryVerifySchema),
  asyncHandler(async (req, res) => {
    const ok = await otpProvider.verifyOtp(req.body.phone, req.body.otp);
    if (!ok) throw AppError.badRequest('Invalid OTP. Use 1234 for now.');
    const auth = await authService.verifyOtp(req.body.phone, req.body.otp);
    const data = await masterEnquiryService.markPhoneVerified(
      String(req.params.id),
      req.body.phone,
      req.user?.id || auth.user?.id,
    );
    res.json({
      success: true,
      data: {
        enquiry: data,
        verified: true,
        user: auth.user,
        accessToken: auth.accessToken,
        refreshToken: auth.refreshToken,
      },
    });
  }),
);

export default router;
