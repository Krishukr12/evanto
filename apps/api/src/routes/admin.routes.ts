import { Router } from 'express';
import { prisma } from '@venue-manager/database';
import { authenticate, authorize, requireRole } from '../middleware/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { UserRole, PERMISSIONS } from '@venue-manager/types';
import {
  createSalesExecutiveSchema,
  updateSalesExecutiveStatusSchema,
  createLeadExecutiveSchema,
  updateLeadExecutiveSchema,
  updateLeadExecutiveStatusSchema,
  businessVerificationSchema,
  paginationSchema,
} from '@venue-manager/validation';
import { salesExecutiveService } from '../services/sales-executive.service';
import { leadExecutiveService } from '../services/lead-executive.service';
import { businessService } from '../services/business.service';
import { adminDashboardService } from '../services/admin-dashboard.service';
import { adminFinanceService } from '../services/admin-finance.service';
import { adminCatalogService } from '../services/admin-catalog.service';
import { z } from 'zod';

const router = Router();
const salesExecIdParam = z.object({ id: z.string().cuid() });
const leadExecIdParam = z.object({ id: z.string().cuid() });

router.use(authenticate, requireRole(UserRole.SUPER_ADMIN));

router.get(
  '/dashboard',
  authorize(PERMISSIONS.ANALYTICS_READ),
  asyncHandler(async (req, res) => {
    const data = await adminDashboardService.getOverview(req.user!.id);
    res.json({ success: true, data });
  }),
);

router.post(
  '/sales-executives',
  authorize(PERMISSIONS.SALES_MANAGE),
  validateBody(createSalesExecutiveSchema),
  asyncHandler(async (req, res) => {
    const exec = await salesExecutiveService.create(req.user!.id, req.body);
    res.status(201).json({ success: true, data: exec });
  }),
);

router.get(
  '/sales-executives',
  authorize(PERMISSIONS.SALES_MANAGE),
  asyncHandler(async (_req, res) => {
    const list = await salesExecutiveService.list();
    res.json({ success: true, data: list });
  }),
);

router.patch(
  '/sales-executives/:id/status',
  authorize(PERMISSIONS.SALES_MANAGE),
  validateParams(salesExecIdParam),
  validateBody(updateSalesExecutiveStatusSchema),
  asyncHandler(async (req, res) => {
    const exec = await salesExecutiveService.setStatus(
      req.user!.id,
      String(req.params.id),
      req.body.status,
    );
    res.json({ success: true, data: exec });
  }),
);

router.post(
  '/sales-executives/:id/reset-password',
  authorize(PERMISSIONS.SALES_MANAGE),
  validateParams(salesExecIdParam),
  asyncHandler(async (req, res) => {
    const result = await salesExecutiveService.resetPassword(
      req.user!.id,
      String(req.params.id),
    );
    res.json({ success: true, data: result });
  }),
);

router.post(
  '/lead-executives',
  authorize(PERMISSIONS.LEAD_EXEC_MANAGE),
  validateBody(createLeadExecutiveSchema),
  asyncHandler(async (req, res) => {
    const exec = await leadExecutiveService.create(req.user!.id, req.body);
    res.status(201).json({ success: true, data: exec });
  }),
);

router.get(
  '/lead-executives',
  authorize(PERMISSIONS.LEAD_EXEC_MANAGE),
  asyncHandler(async (_req, res) => {
    const list = await leadExecutiveService.list();
    res.json({ success: true, data: list });
  }),
);

router.get(
  '/lead-executives/:id',
  authorize(PERMISSIONS.LEAD_EXEC_MANAGE),
  validateParams(leadExecIdParam),
  asyncHandler(async (req, res) => {
    const exec = await leadExecutiveService.getById(String(req.params.id));
    res.json({ success: true, data: exec });
  }),
);

router.patch(
  '/lead-executives/:id',
  authorize(PERMISSIONS.LEAD_EXEC_MANAGE),
  validateParams(leadExecIdParam),
  validateBody(updateLeadExecutiveSchema),
  asyncHandler(async (req, res) => {
    const exec = await leadExecutiveService.update(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    res.json({ success: true, data: exec });
  }),
);

router.patch(
  '/lead-executives/:id/status',
  authorize(PERMISSIONS.LEAD_EXEC_MANAGE),
  validateParams(leadExecIdParam),
  validateBody(updateLeadExecutiveStatusSchema),
  asyncHandler(async (req, res) => {
    const exec = await leadExecutiveService.setStatus(
      req.user!.id,
      String(req.params.id),
      req.body.status,
    );
    res.json({ success: true, data: exec });
  }),
);

router.post(
  '/lead-executives/:id/reset-password',
  authorize(PERMISSIONS.LEAD_EXEC_MANAGE),
  validateParams(leadExecIdParam),
  asyncHandler(async (req, res) => {
    const result = await leadExecutiveService.resetPassword(
      req.user!.id,
      String(req.params.id),
    );
    res.json({ success: true, data: result });
  }),
);

router.delete(
  '/lead-executives/:id',
  authorize(PERMISSIONS.LEAD_EXEC_MANAGE),
  validateParams(leadExecIdParam),
  asyncHandler(async (req, res) => {
    const result = await leadExecutiveService.softDelete(
      req.user!.id,
      String(req.params.id),
    );
    res.json({ success: true, data: result });
  }),
);

router.get(
  '/verification-queue',
  authorize(PERMISSIONS.BUSINESS_VERIFY),
  asyncHandler(async (req, res) => {
    const status = req.query.status as string | undefined;
    const queue = await businessService.listVerificationQueue(status as never);
    res.json({ success: true, data: queue });
  }),
);

router.get(
  '/businesses/:id',
  authorize(PERMISSIONS.BUSINESS_VERIFY),
  validateParams(z.object({ id: z.string().cuid() })),
  asyncHandler(async (req, res) => {
    const business = await businessService.getById(req.params.id);
    res.json({ success: true, data: business });
  }),
);

router.post(
  '/businesses/:id/verify',
  authorize(PERMISSIONS.BUSINESS_VERIFY),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(businessVerificationSchema),
  asyncHandler(async (req, res) => {
    const business = await businessService.verify(
      req.params.id,
      req.user!.id,
      req.body.action,
      req.body.notes,
      { ip: req.ip, ua: req.headers['user-agent'] },
    );
    res.json({ success: true, data: business });
  }),
);

// ─── Finance (Phase 5) ───────────────────────────────────────

router.get(
  '/payments',
  authorize(PERMISSIONS.PAYMENT_READ),
  validateQuery(
    paginationSchema.extend({
      status: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const result = await adminFinanceService.listPayments({
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 30,
    });
    res.json({ success: true, ...result });
  }),
);

router.get(
  '/refunds',
  authorize(PERMISSIONS.PAYMENT_REFUND),
  validateQuery(paginationSchema),
  asyncHandler(async (req, res) => {
    const result = await adminFinanceService.listRefunds({
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 30,
    });
    res.json({ success: true, ...result });
  }),
);

router.post(
  '/payments/:id/refund',
  authorize(PERMISSIONS.PAYMENT_REFUND),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(
    z.object({
      amount: z.number().positive(),
      reason: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const refund = await adminFinanceService.createRefund(
      req.user!.id,
      req.params.id,
      req.body.amount,
      req.body.reason,
      { ip: req.ip, ua: req.headers['user-agent'] },
    );
    res.status(201).json({ success: true, data: refund });
  }),
);

router.get(
  '/reports',
  authorize(PERMISSIONS.ANALYTICS_READ),
  asyncHandler(async (req, res) => {
    const days = Number(req.query.days) || 30;
    const data = await adminFinanceService.getReports(days);
    res.json({ success: true, data });
  }),
);

// ─── Catalog / ops (Phase 5) ─────────────────────────────────

router.get(
  '/customers',
  authorize(PERMISSIONS.ANALYTICS_READ),
  asyncHandler(async (req, res) => {
    const result = await adminCatalogService.listCustomers({
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 30,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
    });
    res.json({ success: true, ...result });
  }),
);

router.get(
  '/venues',
  authorize(PERMISSIONS.VENUE_READ),
  asyncHandler(async (req, res) => {
    const result = await adminCatalogService.listVenues({
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 30,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
    });
    res.json({ success: true, ...result });
  }),
);

router.get(
  '/cities',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: await adminCatalogService.listCities() });
  }),
);

router.post(
  '/cities',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  validateBody(
    z.object({
      name: z.string().min(2),
      state: z.string().min(2),
      slug: z.string().optional(),
      isPopular: z.boolean().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const city = await adminCatalogService.createCity(req.body);
    res.status(201).json({ success: true, data: city });
  }),
);

router.patch(
  '/cities/:id',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(
    z.object({
      name: z.string().min(2).optional(),
      state: z.string().min(2).optional(),
      isPopular: z.boolean().optional(),
      slug: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const city = await adminCatalogService.updateCity(req.params.id, req.body);
    res.json({ success: true, data: city });
  }),
);

router.get(
  '/amenities',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: await adminCatalogService.listAmenities() });
  }),
);

router.post(
  '/amenities',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  validateBody(
    z.object({
      name: z.string().min(2),
      icon: z.string().optional(),
      category: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const row = await adminCatalogService.createAmenity(req.body);
    res.status(201).json({ success: true, data: row });
  }),
);

router.patch(
  '/amenities/:id',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(
    z.object({
      name: z.string().min(2).optional(),
      icon: z.string().optional(),
      category: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const row = await adminCatalogService.updateAmenity(req.params.id, req.body);
    res.json({ success: true, data: row });
  }),
);

router.get(
  '/coupons',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: await adminCatalogService.listCoupons() });
  }),
);

router.post(
  '/coupons',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  validateBody(
    z.object({
      code: z.string().min(3),
      description: z.string().optional(),
      discountType: z.enum(['percentage', 'fixed']),
      discountValue: z.number().positive(),
      minOrderValue: z.number().optional(),
      maxDiscount: z.number().optional(),
      usageLimit: z.number().int().optional(),
      validFrom: z.string(),
      validUntil: z.string(),
      isActive: z.boolean().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const row = await adminCatalogService.createCoupon(req.body);
    res.status(201).json({ success: true, data: row });
  }),
);

router.patch(
  '/coupons/:id',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(
    z.object({
      description: z.string().optional(),
      discountValue: z.number().positive().optional(),
      isActive: z.boolean().optional(),
      usageLimit: z.number().int().optional(),
      validUntil: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const row = await adminCatalogService.updateCoupon(req.params.id, req.body);
    res.json({ success: true, data: row });
  }),
);

router.get(
  '/settings',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: await adminCatalogService.listSettings() });
  }),
);

router.put(
  '/settings/:key',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  validateParams(z.object({ key: z.string().min(1) })),
  validateBody(z.object({ value: z.string(), type: z.string().optional() })),
  asyncHandler(async (req, res) => {
    const row = await adminCatalogService.upsertSetting(
      req.params.key,
      req.body.value,
      req.body.type || 'string',
    );
    res.json({ success: true, data: row });
  }),
);

/** WhatsApp link (Baileys session) — all outbound notifications use this number. */
router.get(
  '/whatsapp/status',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  asyncHandler(async (_req, res) => {
    const {
      getWhatsAppStatusWithQr,
    } = await import('../modules/notifications');
    res.json({ success: true, data: getWhatsAppStatusWithQr() });
  }),
);

router.post(
  '/whatsapp/reconnect',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  asyncHandler(async (_req, res) => {
    const {
      reconnectWhatsAppProvider,
      getWhatsAppStatusWithQr,
    } = await import('../modules/notifications');
    await reconnectWhatsAppProvider();
    // Give Baileys a moment to emit QR
    await new Promise((r) => setTimeout(r, 1500));
    res.json({ success: true, data: getWhatsAppStatusWithQr() });
  }),
);

router.post(
  '/whatsapp/logout',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  asyncHandler(async (_req, res) => {
    const {
      logoutWhatsAppProvider,
      getWhatsAppStatusWithQr,
    } = await import('../modules/notifications');
    await logoutWhatsAppProvider();
    await new Promise((r) => setTimeout(r, 1500));
    res.json({ success: true, data: getWhatsAppStatusWithQr() });
  }),
);

router.get(
  '/areas',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  asyncHandler(async (req, res) => {
    const cityId = typeof req.query.cityId === 'string' ? req.query.cityId : undefined;
    res.json({ success: true, data: await adminCatalogService.listAreas(cityId) });
  }),
);

router.post(
  '/areas',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  validateBody(
    z.object({
      name: z.string().min(2),
      cityId: z.string().cuid(),
      slug: z.string().optional(),
      isPopular: z.boolean().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const row = await adminCatalogService.createArea(req.body);
    res.status(201).json({ success: true, data: row });
  }),
);

router.patch(
  '/areas/:id',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(
    z.object({
      name: z.string().min(2).optional(),
      slug: z.string().optional(),
      isPopular: z.boolean().optional(),
      cityId: z.string().cuid().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const row = await adminCatalogService.updateArea(req.params.id, req.body);
    res.json({ success: true, data: row });
  }),
);

router.get(
  '/packages',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  asyncHandler(async (req, res) => {
    res.json({
      success: true,
      data: await adminCatalogService.listPackages({
        type: typeof req.query.type === 'string' ? req.query.type : undefined,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
      }),
    });
  }),
);

router.post(
  '/packages',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  validateBody(
    z.object({
      name: z.string().min(2),
      description: z.string().optional(),
      type: z.enum(['VENUE', 'DECOR', 'CATERING', 'COMBO', 'ADDON']),
      price: z.number().positive(),
      venueId: z.string().cuid().optional(),
      minGuests: z.number().int().optional(),
      maxGuests: z.number().int().optional(),
      isActive: z.boolean().optional(),
      isPopular: z.boolean().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const row = await adminCatalogService.createPackage(req.body);
    res.status(201).json({ success: true, data: row });
  }),
);

router.patch(
  '/packages/:id',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(
    z.object({
      name: z.string().min(2).optional(),
      description: z.string().optional(),
      price: z.number().positive().optional(),
      isActive: z.boolean().optional(),
      isPopular: z.boolean().optional(),
      minGuests: z.number().int().optional(),
      maxGuests: z.number().int().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const row = await adminCatalogService.updatePackage(req.params.id, req.body);
    res.json({ success: true, data: row });
  }),
);

router.get(
  '/disputes',
  authorize(PERMISSIONS.ANALYTICS_READ),
  asyncHandler(async (req, res) => {
    const result = await adminCatalogService.listDisputes({
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 30,
    });
    res.json({ success: true, ...result });
  }),
);

router.post(
  '/disputes',
  authorize(PERMISSIONS.ANALYTICS_READ),
  validateBody(
    z.object({
      reason: z.string().min(3),
      description: z.string().optional(),
      bookingId: z.string().cuid().optional(),
      paymentId: z.string().cuid().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const row = await adminCatalogService.createDispute({
      ...req.body,
      raisedBy: req.user!.id,
    });
    res.status(201).json({ success: true, data: row });
  }),
);

router.patch(
  '/disputes/:id',
  authorize(PERMISSIONS.ANALYTICS_READ),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(
    z.object({
      status: z.enum(['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'CLOSED']).optional(),
      resolution: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const row = await adminCatalogService.updateDispute(req.params.id, {
      ...req.body,
      resolvedBy: req.user!.id,
    });
    res.json({ success: true, data: row });
  }),
);

router.get(
  '/platform/health',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  asyncHandler(async (_req, res) => {
    const { platformHealthService } = await import('../services/platform-health.service');
    const { maybeFirePlatformAlert } = await import('../services/platform-alert.service');
    const data = await platformHealthService.getSnapshot();
    // Fire alert asynchronously — never block the health response
    void maybeFirePlatformAlert(data);
    res.json({ success: true, data });
  }),
);

router.get(
  '/platform/alert-settings',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  asyncHandler(async (_req, res) => {
    const { getPlatformAlertSettings } = await import('../services/platform-alert.service');
    res.json({ success: true, data: await getPlatformAlertSettings() });
  }),
);

router.put(
  '/platform/alert-settings',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  validateBody(
    z.object({
      email: z.string().max(500),
      enabled: z.boolean(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const { savePlatformAlertSettings, getPlatformAlertSettings } = await import(
      '../services/platform-alert.service'
    );
    await savePlatformAlertSettings({ email: req.body.email, enabled: req.body.enabled });
    const data = await getPlatformAlertSettings();
    res.json({ success: true, data });
  }),
);

router.post(
  '/platform/crons/:id/run',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  validateParams(z.object({ id: z.string().min(1) })),
  asyncHandler(async (req, res) => {
    const { runPlatformCronNow } = await import('../lib/platform-cron-runner');
    const id = String(req.params.id);
    const result = await runPlatformCronNow(id);
    res.json({ success: true, data: { id, result } });
  }),
);

router.get(
  '/jobs',
  authorize(PERMISSIONS.ANALYTICS_READ),
  asyncHandler(async (_req, res) => {
    const { getQueueStats, listFailedEmailJobs } = await import('../jobs/queues');
    const { isRedisReady, pingRedis } = await import('../lib/redis');
    const redis = (await pingRedis()) || isRedisReady();
    const stats = await getQueueStats();
    const failed = await listFailedEmailJobs(20);
    res.json({ success: true, data: { redis, stats, failed } });
  }),
);

router.post(
  '/jobs/email/:id/retry',
  authorize(PERMISSIONS.ANALYTICS_READ),
  validateParams(z.object({ id: z.string().min(1) })),
  asyncHandler(async (req, res) => {
    const { retryFailedEmailJob } = await import('../jobs/queues');
    const result = await retryFailedEmailJob(req.params.id);
    res.json({ success: true, data: result });
  }),
);

router.post(
  '/jobs/drain-failed',
  authorize(PERMISSIONS.SYSTEM_CONFIG),
  asyncHandler(async (_req, res) => {
    const { drainFailedJobs } = await import('../jobs/queues');
    const result = await drainFailedJobs();
    res.json({ success: true, data: result });
  }),
);

router.get(
  '/audit-logs',
  authorize(PERMISSIONS.AUDIT_READ),
  validateQuery(paginationSchema),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: { user: { select: { email: true, firstName: true, lastName: true, role: true } } },
      }),
      prisma.auditLog.count(),
    ]);
    res.json({
      success: true,
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  }),
);

export default router;
