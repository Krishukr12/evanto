import { Router } from 'express';
import { z } from 'zod';
import { UserRole, PERMISSIONS } from '@venue-manager/types';
import {
  assignSubscriptionSchema,
  cancelSubscriptionSchema,
  changePlanSchema,
  createBillingCouponSchema,
  createBillingInvoiceSchema,
  createFeatureSchema,
  createOrganizationSchema,
  createPlanSchema,
  createPlanVersionSchema,
  linkBusinessSchema,
  saasPaginationSchema,
  setPlanVersionFeaturesSchema,
  updateBillingCouponSchema,
  updateFeatureSchema,
  updatePlanSchema,
  updateLeadAllocationRuleSchema,
  createPlatformEnquirySchema,
  manualAssignEnquirySchema,
  recordBillingPaymentSchema,
  saasAnalyticsQuerySchema,
} from '@venue-manager/validation';
import { authenticate, authorize, requireRole } from '../middleware/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import {
  billingService,
  featureService,
  leadAllocationService,
  planService,
  saasAdminService,
  saasAnalyticsService,
  saasLifecycleService,
  subscriptionService,
  tenantService,
  usageService,
} from '../services/saas';
import { config } from '../config';
import {
  isSaasLifecycleCronRunning,
  runLifecycleSafely,
} from '../jobs/saas-cron';

const router = Router();
const idParam = z.object({ id: z.string().cuid() });

function param(req: { params: Record<string, string | string[] | undefined> }, key: string) {
  const value = req.params[key];
  return Array.isArray(value) ? value[0]! : value!;
}

router.use(authenticate, requireRole(UserRole.SUPER_ADMIN), authorize(PERMISSIONS.SAAS_MANAGE));

/**
 * @swagger
 * tags:
 *   - name: SaaS Admin
 *     description: SaaS subscription administration (Phase 2)
 */

/**
 * @swagger
 * /admin/saas/overview:
 *   get:
 *     tags: [SaaS Admin]
 *     summary: SaaS ops overview counters
 *     security: [{ bearerAuth: [] }]
 */
router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const data = await saasAdminService.getOverview();
    res.json({ success: true, data });
  }),
);

/**
 * @swagger
 * /admin/saas/audit-logs:
 *   get:
 *     tags: [SaaS Admin]
 *     summary: List SaaS audit log entries
 *     security: [{ bearerAuth: [] }]
 */
router.get(
  '/audit-logs',
  validateQuery(saasPaginationSchema),
  asyncHandler(async (req, res) => {
    const result = await saasAdminService.listAuditLogs({
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 40,
      organizationId:
        typeof req.query.organizationId === 'string' ? req.query.organizationId : undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
    });
    res.json({ success: true, ...result });
  }),
);

// ─── Features ────────────────────────────────────────────────

router.get(
  '/features',
  asyncHandler(async (req, res) => {
    const data = await featureService.list({
      activeOnly: req.query.activeOnly === 'true',
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
    });
    res.json({ success: true, data });
  }),
);

router.post(
  '/features',
  validateBody(createFeatureSchema),
  asyncHandler(async (req, res) => {
    const data = await featureService.create(req.body, req.user!.id);
    res.status(201).json({ success: true, data });
  }),
);

router.patch(
  '/features/:id',
  validateParams(idParam),
  validateBody(updateFeatureSchema),
  asyncHandler(async (req, res) => {
    const data = await featureService.update(param(req, "id"), req.body, req.user!.id);
    res.json({ success: true, data });
  }),
);

// ─── Plans ───────────────────────────────────────────────────

router.get(
  '/plans',
  asyncHandler(async (req, res) => {
    const data = await planService.list({
      includeInactive: req.query.includeInactive === 'true',
    });
    res.json({ success: true, data });
  }),
);

router.post(
  '/plans',
  validateBody(createPlanSchema),
  asyncHandler(async (req, res) => {
    const data = await planService.create(req.body, req.user!.id);
    res.status(201).json({ success: true, data });
  }),
);

router.get(
  '/plans/:id',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await planService.getById(param(req, "id"));
    res.json({ success: true, data });
  }),
);

router.patch(
  '/plans/:id',
  validateParams(idParam),
  validateBody(updatePlanSchema),
  asyncHandler(async (req, res) => {
    const data = await planService.update(param(req, "id"), req.body, req.user!.id);
    res.json({ success: true, data });
  }),
);

router.post(
  '/plans/:id/versions',
  validateParams(idParam),
  validateBody(createPlanVersionSchema),
  asyncHandler(async (req, res) => {
    const data = await planService.createVersion(param(req, "id"), req.body, req.user!.id);
    res.status(201).json({ success: true, data });
  }),
);

router.get(
  '/plan-versions/:id',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await planService.getPlanVersion(param(req, "id"));
    res.json({ success: true, data });
  }),
);

router.put(
  '/plan-versions/:id/features',
  validateParams(idParam),
  validateBody(setPlanVersionFeaturesSchema),
  asyncHandler(async (req, res) => {
    const data = await planService.setVersionFeatures(
      param(req, "id"),
      req.body.features,
      req.user!.id,
    );
    res.json({ success: true, data });
  }),
);

router.post(
  '/plan-versions/:id/activate',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await planService.activateVersion(param(req, "id"), req.user!.id);
    res.json({ success: true, data });
  }),
);

router.post(
  '/plan-versions/:id/retire',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await planService.retireVersion(param(req, "id"), req.user!.id);
    res.json({ success: true, data });
  }),
);

// ─── Organizations ───────────────────────────────────────────

router.get(
  '/organizations',
  validateQuery(saasPaginationSchema),
  asyncHandler(async (req, res) => {
    const result = await tenantService.list({
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 30,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
    });
    res.json({ success: true, ...result });
  }),
);

router.post(
  '/organizations',
  validateBody(createOrganizationSchema),
  asyncHandler(async (req, res) => {
    const data = await tenantService.create({ ...req.body, actorId: req.user!.id });
    res.status(201).json({ success: true, data });
  }),
);

router.get(
  '/organizations/:id',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await tenantService.getById(param(req, "id"));
    res.json({ success: true, data });
  }),
);

router.post(
  '/organizations/:id/link-business',
  validateParams(idParam),
  validateBody(linkBusinessSchema),
  asyncHandler(async (req, res) => {
    const data = await tenantService.linkBusiness(
      param(req, "id"),
      req.body.businessId,
      req.user!.id,
    );
    res.json({ success: true, data });
  }),
);

router.get(
  '/usage/:organizationId',
  validateParams(z.object({ organizationId: z.string().cuid() })),
  asyncHandler(async (req, res) => {
    const data = await usageService.getSummary(param(req, "organizationId"));
    res.json({ success: true, data });
  }),
);

// ─── Subscriptions ───────────────────────────────────────────

router.get(
  '/subscriptions',
  validateQuery(
    saasPaginationSchema.extend({
      organizationId: z.string().cuid().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const result = await subscriptionService.list({
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 30,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      organizationId:
        typeof req.query.organizationId === 'string' ? req.query.organizationId : undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
    });
    res.json({ success: true, ...result });
  }),
);

router.get(
  '/subscriptions/:id',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await subscriptionService.getById(param(req, "id"));
    res.json({ success: true, data });
  }),
);

/**
 * @swagger
 * /admin/saas/subscriptions:
 *   post:
 *     tags: [SaaS Admin]
 *     summary: Assign a plan version to an organization
 *     security: [{ bearerAuth: [] }]
 */
router.post(
  '/subscriptions',
  validateBody(assignSubscriptionSchema),
  asyncHandler(async (req, res) => {
    const data = await subscriptionService.assign({ ...req.body, actorId: req.user!.id });
    res.status(201).json({ success: true, data });
  }),
);

router.post(
  '/subscriptions/:id/change-plan',
  validateParams(idParam),
  validateBody(changePlanSchema),
  asyncHandler(async (req, res) => {
    const data = await subscriptionService.changePlan(param(req, "id"), {
      ...req.body,
      actorId: req.user!.id,
    });
    res.json({ success: true, data });
  }),
);

router.post(
  '/subscriptions/:id/cancel',
  validateParams(idParam),
  validateBody(cancelSubscriptionSchema),
  asyncHandler(async (req, res) => {
    const data = await subscriptionService.cancel(param(req, "id"), {
      ...req.body,
      actorId: req.user!.id,
    });
    res.json({ success: true, data });
  }),
);

router.post(
  '/subscriptions/:id/reactivate',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await subscriptionService.reactivate(param(req, "id"), req.user!.id);
    res.json({ success: true, data });
  }),
);

// ─── Billing ─────────────────────────────────────────────────

router.get(
  '/billing/invoices',
  validateQuery(
    saasPaginationSchema.extend({
      organizationId: z.string().cuid().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const result = await billingService.listInvoices({
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 30,
      organizationId:
        typeof req.query.organizationId === 'string' ? req.query.organizationId : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
    });
    res.json({ success: true, ...result });
  }),
);

router.get(
  '/billing/invoices/:id',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await billingService.getInvoice(param(req, "id"));
    res.json({ success: true, data });
  }),
);

router.post(
  '/billing/invoices',
  validateBody(createBillingInvoiceSchema),
  asyncHandler(async (req, res) => {
    const data = await billingService.createDraftInvoice(req.body, req.user!.id);
    res.status(201).json({ success: true, data });
  }),
);

router.get(
  '/billing/coupons',
  asyncHandler(async (req, res) => {
    const data = await billingService.listCoupons({
      activeOnly: req.query.activeOnly === 'true',
    });
    res.json({ success: true, data });
  }),
);

router.post(
  '/billing/coupons',
  validateBody(createBillingCouponSchema),
  asyncHandler(async (req, res) => {
    const data = await billingService.createCoupon(req.body, req.user!.id);
    res.status(201).json({ success: true, data });
  }),
);

router.patch(
  '/billing/coupons/:id',
  validateParams(idParam),
  validateBody(updateBillingCouponSchema),
  asyncHandler(async (req, res) => {
    const data = await billingService.updateCoupon(param(req, "id"), req.body, req.user!.id);
    res.json({ success: true, data });
  }),
);

router.post(
  '/billing/invoices/:id/open',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await billingService.openInvoice(param(req, 'id'), req.user!.id);
    res.json({ success: true, data });
  }),
);

router.post(
  '/billing/invoices/:id/void',
  validateParams(idParam),
  validateBody(z.object({ reason: z.string().max(500).optional() })),
  asyncHandler(async (req, res) => {
    const data = await billingService.voidInvoice(
      param(req, 'id'),
      req.user!.id,
      req.body.reason,
    );
    res.json({ success: true, data });
  }),
);

router.post(
  '/billing/invoices/:id/record-payment',
  validateParams(idParam),
  validateBody(recordBillingPaymentSchema),
  asyncHandler(async (req, res) => {
    const data = await billingService.recordManualPayment(
      param(req, 'id'),
      req.body,
      req.user!.id,
    );
    res.json({ success: true, data });
  }),
);

router.post(
  '/billing/invoices/:id/mark-paid',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await billingService.markPaid(param(req, 'id'), req.user!.id);
    res.json({ success: true, data });
  }),
);

// ─── Lead allocation (Phase 8) ─────────────────────────────────────────────

router.get(
  '/allocation/rules',
  asyncHandler(async (_req, res) => {
    const data = await leadAllocationService.getActiveRule();
    res.json({ success: true, data });
  }),
);

router.patch(
  '/allocation/rules/:key',
  validateParams(z.object({ key: z.string().min(1) })),
  validateBody(updateLeadAllocationRuleSchema),
  asyncHandler(async (req, res) => {
    const data = await leadAllocationService.updateRule(
      String(req.params.key),
      req.body,
      req.user!.id,
    );
    res.json({ success: true, data });
  }),
);

router.get(
  '/allocation/enquiries',
  validateQuery(saasPaginationSchema),
  asyncHandler(async (req, res) => {
    const result = await leadAllocationService.listEnquiries({
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 30,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
    });
    res.json({ success: true, ...result });
  }),
);

router.post(
  '/allocation/enquiries',
  validateBody(createPlatformEnquirySchema),
  asyncHandler(async (req, res) => {
    const data = await leadAllocationService.createEnquiry(req.body, req.user!.id);
    res.status(201).json({ success: true, data });
  }),
);

router.post(
  '/allocation/enquiries/:id/allocate',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await leadAllocationService.allocateEnquiry(param(req, 'id'), req.user!.id);
    res.json({ success: true, data });
  }),
);

router.post(
  '/allocation/enquiries/:id/assign',
  validateParams(idParam),
  validateBody(manualAssignEnquirySchema),
  asyncHandler(async (req, res) => {
    const data = await leadAllocationService.manualAssign(
      param(req, 'id'),
      req.body.businessId,
      req.user!.id,
      req.body.reason,
    );
    res.json({ success: true, data });
  }),
);

router.get(
  '/allocation/enquiries/:id/preview',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await leadAllocationService.previewCandidates(param(req, 'id'));
    res.json({ success: true, data });
  }),
);

// ─── Lifecycle cron (Phase 10) ─────────────────────────────────────────────

router.get(
  '/jobs/lifecycle',
  asyncHandler(async (_req, res) => {
    res.json({
      success: true,
      data: {
        cronEnabled: isSaasLifecycleCronRunning(),
        expression: config.saas.lifecycleCronExpression,
        lastRun: saasLifecycleService.getLastRun(),
      },
    });
  }),
);

router.post(
  '/jobs/lifecycle/run',
  asyncHandler(async (_req, res) => {
    const data = await runLifecycleSafely('admin');
    res.json({ success: true, data });
  }),
);

// ─── Analytics (Phase 11) ──────────────────────────────────────────────────

router.get(
  '/analytics',
  validateQuery(saasAnalyticsQuerySchema),
  asyncHandler(async (req, res) => {
    const data = await saasAnalyticsService.getAnalytics({
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      days: req.query.days != null ? Number(req.query.days) : undefined,
      bucket: req.query.bucket === 'week' ? 'week' : 'day',
    });
    res.json({ success: true, data });
  }),
);

export default router;
