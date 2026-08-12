import { Router } from 'express';
import { optionalAuth } from '../middleware/auth.middleware';
import { validateQuery, validateParams } from '../middleware/validate.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { businessSearchSchema } from '@venue-manager/validation';
import { businessService } from '../services/business.service';
import { getPaginationParams } from '@venue-manager/utils';
import { z } from 'zod';

const router = Router();

router.get(
  '/search',
  optionalAuth,
  validateQuery(businessSearchSchema),
  asyncHandler(async (req, res) => {
    const { page, limit, sortBy, sortOrder } = getPaginationParams(req.query);
    const result = await businessService.searchPublic({
      city: req.query.city as string | undefined,
      query: req.query.query as string | undefined,
      type: req.query.type as string | undefined,
      minCapacity: req.query.minCapacity ? Number(req.query.minCapacity) : undefined,
      maxCapacity: req.query.maxCapacity ? Number(req.query.maxCapacity) : undefined,
      minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
      maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
      rating: req.query.rating ? Number(req.query.rating) : undefined,
      page,
      limit,
      sortBy: sortBy as string,
      sortOrder: sortOrder as 'asc' | 'desc',
    });
    res.json({ success: true, ...result });
  }),
);

router.get(
  '/featured',
  asyncHandler(async (_req, res) => {
    const result = await businessService.searchPublic({
      page: 1,
      limit: 8,
      sortBy: 'rating',
      sortOrder: 'desc',
    });
    res.json({ success: true, data: result.data.filter((b) => b.isFeatured).slice(0, 8) });
  }),
);

router.get(
  '/:slug',
  optionalAuth,
  validateParams(z.object({ slug: z.string().min(1) })),
  asyncHandler(async (req, res) => {
    const business = await businessService.getPublicBySlug(req.params.slug);
    res.json({ success: true, data: business });
  }),
);

router.get(
  '/:slug/availability',
  validateParams(z.object({ slug: z.string().min(1) })),
  asyncHandler(async (req, res) => {
    const business = await businessService.getPublicBySlug(req.params.slug);
    res.json({ success: true, data: business.availability });
  }),
);

export default router;
