import { Router } from 'express';
import { authenticate, authorize, requireRole } from '../middleware/auth.middleware';
import { validateBody, validateParams } from '../middleware/validate.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { UserRole, PERMISSIONS } from '@venue-manager/types';
import {
  createBusinessSchema,
  createSalesDraftSchema,
  updateBusinessSchema,
  updateSalesDraftSchema,
} from '@venue-manager/validation';
import { businessService } from '../services/business.service';
import { salesDashboardService } from '../services/sales-dashboard.service';
import { z } from 'zod';

const router = Router();

/** Venue onboarding portal — sales executives only (not Super Admin). */
router.use(authenticate, requireRole(UserRole.SALES_EXECUTIVE));

router.get(
  '/dashboard',
  authorize(PERMISSIONS.ANALYTICS_READ, PERMISSIONS.BUSINESS_READ),
  asyncHandler(async (req, res) => {
    const stats = await salesDashboardService.getOverview(req.user!.id);
    res.json({ success: true, data: stats });
  }),
);

router.get(
  '/businesses',
  authorize(PERMISSIONS.BUSINESS_READ),
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const list = await businessService.listBySales(req.user!.id, status as never);
    res.json({ success: true, data: list });
  }),
);

router.post(
  '/businesses/drafts',
  authorize(PERMISSIONS.BUSINESS_CREATE),
  validateBody(createSalesDraftSchema),
  asyncHandler(async (req, res) => {
    const business = await businessService.createSalesDraft(req.user!.id, req.body, {
      ip: req.ip,
      ua: req.headers['user-agent'],
    });
    res.status(201).json({ success: true, data: business });
  }),
);

router.patch(
  '/businesses/:id/draft',
  authorize(PERMISSIONS.BUSINESS_CREATE),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(updateSalesDraftSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const business = await businessService.updateSalesDraft(req.user!.id, id, req.body, {
      ip: req.ip,
      ua: req.headers['user-agent'],
    });
    res.json({ success: true, data: business });
  }),
);

router.post(
  '/businesses/:id/submit',
  authorize(PERMISSIONS.BUSINESS_CREATE),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(updateBusinessSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const business = await businessService.submitSalesDraft(req.user!.id, id, req.body, {
      ip: req.ip,
      ua: req.headers['user-agent'],
    });
    res.json({ success: true, data: business });
  }),
);

router.post(
  '/businesses',
  authorize(PERMISSIONS.BUSINESS_CREATE),
  validateBody(createBusinessSchema),
  asyncHandler(async (req, res) => {
    const business = await businessService.createBySales(req.user!.id, req.body, {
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
    const id = String(req.params.id);
    const business = await businessService.getById(id);
    if (business.onboardedById !== req.user!.id) {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }
    res.json({ success: true, data: business });
  }),
);

export default router;
