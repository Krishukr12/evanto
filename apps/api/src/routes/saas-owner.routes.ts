import { Router } from 'express';
import { z } from 'zod';
import { UserRole, PERMISSIONS } from '@venue-manager/types';
import {
  confirmBillingPaymentSchema,
  ownerSubscribeSchema,
  saasPaginationSchema,
} from '@venue-manager/validation';
import { authenticate, authorize, requireRole } from '../middleware/auth.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware';
import { AppError } from '../lib/errors';
import {
  billingService,
  entitlementService,
  planService,
  subscriptionService,
  tenantService,
  usageService,
} from '../services/saas';

const router = Router();
const idParam = z.object({ id: z.string().cuid() });

router.use(
  authenticate,
  requireRole(UserRole.VENUE_OWNER, UserRole.VENDOR),
  authorize(PERMISSIONS.SAAS_READ),
);

async function resolveOwnerOrg(ownerId: string) {
  const org = await tenantService.getByOwnerId(ownerId);
  if (!org) {
    throw AppError.notFound(
      'No SaaS organization found for this account. Contact support if this is unexpected.',
    );
  }
  return org;
}

/**
 * @swagger
 * tags:
 *   - name: SaaS Owner
 *     description: Owner-facing subscription reads
 */

/**
 * @swagger
 * /owner/saas/organization:
 *   get:
 *     tags: [SaaS Owner]
 *     summary: Get the owner's SaaS organization
 *     security: [{ bearerAuth: [] }]
 */
router.get(
  '/organization',
  asyncHandler(async (req, res) => {
    const org = await resolveOwnerOrg(req.user!.id);
    const full = await tenantService.getById(org.id);
    res.json({ success: true, data: full });
  }),
);

/**
 * @swagger
 * /owner/saas/subscription:
 *   get:
 *     tags: [SaaS Owner]
 *     summary: Get current non-terminal subscription
 *     security: [{ bearerAuth: [] }]
 */
router.get(
  '/subscription',
  asyncHandler(async (req, res) => {
    const org = await resolveOwnerOrg(req.user!.id);
    const data = await subscriptionService.getForOrganization(org.id);
    res.json({ success: true, data });
  }),
);

router.get(
  '/entitlements',
  asyncHandler(async (req, res) => {
    const org = await resolveOwnerOrg(req.user!.id);
    const data = await entitlementService.getEntitlements(org.id);
    res.json({ success: true, data });
  }),
);

router.get(
  '/usage',
  asyncHandler(async (req, res) => {
    const org = await resolveOwnerOrg(req.user!.id);
    const data = await usageService.getSummary(org.id);
    res.json({ success: true, data });
  }),
);

router.get(
  '/plans',
  asyncHandler(async (_req, res) => {
    const data = await planService.list({ publicOnly: true });
    res.json({ success: true, data });
  }),
);

/**
 * @swagger
 * /owner/saas/subscribe:
 *   post:
 *     tags: [SaaS Owner]
 *     summary: Self-serve subscribe or change plan (no payment gateway)
 *     security: [{ bearerAuth: [] }]
 */
router.post(
  '/subscribe',
  validateBody(ownerSubscribeSchema),
  asyncHandler(async (req, res) => {
    const org = await resolveOwnerOrg(req.user!.id);
    const data = await subscriptionService.subscribeAsOwner({
      organizationId: org.id,
      planVersionId: req.body.planVersionId,
      billingInterval: req.body.billingInterval,
      startTrial: req.body.startTrial,
      actorId: req.user!.id,
    });
    res.status(data.action === 'ASSIGNED' ? 201 : 200).json({ success: true, data });
  }),
);

router.get(
  '/invoices',
  validateQuery(saasPaginationSchema),
  asyncHandler(async (req, res) => {
    const org = await resolveOwnerOrg(req.user!.id);
    const result = await billingService.listInvoices({
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 30,
      organizationId: org.id,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
    });
    res.json({ success: true, ...result });
  }),
);

router.get(
  '/invoices/:id',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const org = await resolveOwnerOrg(req.user!.id);
    const invoice = await billingService.getInvoice(String(req.params.id));
    if (String(invoice.organizationId) !== org.id) {
      throw AppError.notFound('Billing invoice not found');
    }
    res.json({ success: true, data: invoice });
  }),
);

router.post(
  '/invoices/:id/pay',
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const org = await resolveOwnerOrg(req.user!.id);
    const data = await billingService.createGatewayOrder(String(req.params.id), org.id);
    res.status(201).json({ success: true, data });
  }),
);

router.post(
  '/payments/confirm',
  validateBody(confirmBillingPaymentSchema),
  asyncHandler(async (req, res) => {
    const org = await resolveOwnerOrg(req.user!.id);
    const data = await billingService.confirmGatewayPayment(org.id, req.body);
    res.json({ success: true, data });
  }),
);

export default router;
