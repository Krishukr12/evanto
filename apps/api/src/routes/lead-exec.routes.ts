import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize, requireRole } from '../middleware/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { UserRole, PERMISSIONS } from '@venue-manager/types';
import {
  createConciergeFollowUpSchema,
  createConciergeNoteSchema,
  createConciergeNegotiationLogSchema,
  createConciergeRecommendationSchema,
  bulkCreateConciergeRecommendationsSchema,
  shareConciergeShortlistSchema,
  suggestConciergeVenuesQuerySchema,
  createConciergeSiteVisitSchema,
  createConciergeTaskSchema,
  convertConciergeLeadSchema,
  rebookConciergeLeadSchema,
  listConciergeLeadsQuerySchema,
  searchConciergeVenuesQuerySchema,
  updateConciergeFollowUpSchema,
  updateConciergeLeadSchema,
  updateConciergeLeadStatusSchema,
  updateConciergeRecommendationSchema,
  updateConciergeSiteVisitSchema,
  updateConciergeTaskSchema,
} from '@venue-manager/validation';
import { leadExecutiveService } from '../services/lead-executive.service';
import { conciergeLeadService } from '../services/concierge-lead.service';
import { conciergeAnalyticsService } from '../services/concierge-analytics.service';

const router = Router();
/** Lead IDs may be Prisma cuids or migrated `me_…` Master Enquiry ids. */
const idParam = z.object({ id: z.string().min(1) });
const followUpParam = z.object({ id: z.string().min(1), followUpId: z.string().min(1) });
const taskParam = z.object({ id: z.string().min(1), taskId: z.string().min(1) });
const siteVisitParam = z.object({ id: z.string().min(1), siteVisitId: z.string().min(1) });
const recommendationParam = z.object({
  id: z.string().min(1),
  recommendationId: z.string().min(1),
});

/** Booking Concierge portal — lead executives only (not Super Admin / Sales). */
router.use(authenticate, requireRole(UserRole.LEAD_EXECUTIVE));

router.get(
  '/me',
  authorize(PERMISSIONS.CONCIERGE_LEAD_READ),
  asyncHandler(async (req, res) => {
    const profile = await leadExecutiveService.getMe(req.user!.id);
    res.json({ success: true, data: profile });
  }),
);

router.get(
  '/dashboard',
  authorize(PERMISSIONS.CONCIERGE_ANALYTICS_READ),
  asyncHandler(async (req, res) => {
    const data = await conciergeLeadService.getExecutiveDashboard(req.user!.id);
    res.json({ success: true, data });
  }),
);

router.get(
  '/analytics',
  authorize(PERMISSIONS.CONCIERGE_ANALYTICS_READ),
  asyncHandler(async (req, res) => {
    const days = Number(req.query.days) || 30;
    const data = await conciergeAnalyticsService.getAnalytics({
      days,
      executiveId: req.user!.id,
    });
    res.json({ success: true, data });
  }),
);

router.get(
  '/export',
  authorize(PERMISSIONS.CONCIERGE_ANALYTICS_READ),
  asyncHandler(async (req, res) => {
    const days = Number(req.query.days) || 90;
    const csv = await conciergeAnalyticsService.exportLeadsCsv({
      days,
      executiveId: req.user!.id,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="my-concierge-leads.csv"');
    res.send(csv);
  }),
);

router.get(
  '/export/activity',
  authorize(PERMISSIONS.CONCIERGE_ANALYTICS_READ),
  asyncHandler(async (req, res) => {
    const days = Number(req.query.days) || 90;
    const csv = await conciergeAnalyticsService.exportActivityCsv({
      days,
      executiveId: req.user!.id,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="my-concierge-activity.csv"',
    );
    res.send(csv);
  }),
);

router.get(
  '/leads',
  authorize(PERMISSIONS.CONCIERGE_LEAD_READ),
  validateQuery(listConciergeLeadsQuerySchema),
  asyncHandler(async (req, res) => {
    const data = await conciergeLeadService.list(req.query as never, {
      assigneeId: req.user!.id,
      includePool: true,
    });
    res.json({ success: true, data });
  }),
);

router.get(
  '/leads/:id',
  authorize(PERMISSIONS.CONCIERGE_LEAD_READ),
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const lead = await conciergeLeadService.getById(String(req.params.id), {
      assigneeId: req.user!.id,
      allowPool: true,
    });
    res.json({ success: true, data: lead });
  }),
);

router.post(
  '/leads/:id/claim',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const lead = await conciergeLeadService.claim(req.user!.id, String(req.params.id));
    res.json({ success: true, data: lead });
  }),
);

router.patch(
  '/leads/:id',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(idParam),
  validateBody(updateConciergeLeadSchema),
  asyncHandler(async (req, res) => {
    const existing = await conciergeLeadService.getById(String(req.params.id), {
      assigneeId: req.user!.id,
    });
    const lead = await conciergeLeadService.update(req.user!.id, existing.id, req.body);
    res.json({ success: true, data: lead });
  }),
);

router.patch(
  '/leads/:id/status',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(idParam),
  validateBody(updateConciergeLeadStatusSchema),
  asyncHandler(async (req, res) => {
    const lead = await conciergeLeadService.updateStatus(
      req.user!.id,
      String(req.params.id),
      req.body.status,
      req.body.reason,
      { assigneeId: req.user!.id },
    );
    res.json({ success: true, data: lead });
  }),
);

router.post(
  '/leads/:id/notes',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(idParam),
  validateBody(createConciergeNoteSchema),
  asyncHandler(async (req, res) => {
    const note = await conciergeLeadService.addNote(
      req.user!.id,
      String(req.params.id),
      req.body,
      { assigneeId: req.user!.id },
    );
    res.status(201).json({ success: true, data: note });
  }),
);

router.post(
  '/leads/:id/follow-ups',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(idParam),
  validateBody(createConciergeFollowUpSchema),
  asyncHandler(async (req, res) => {
    const followUp = await conciergeLeadService.addFollowUp(
      req.user!.id,
      String(req.params.id),
      req.body,
      { assigneeId: req.user!.id },
    );
    res.status(201).json({ success: true, data: followUp });
  }),
);

router.patch(
  '/leads/:id/follow-ups/:followUpId',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(followUpParam),
  validateBody(updateConciergeFollowUpSchema),
  asyncHandler(async (req, res) => {
    const followUp = await conciergeLeadService.updateFollowUp(
      req.user!.id,
      String(req.params.id),
      String(req.params.followUpId),
      req.body,
      { assigneeId: req.user!.id },
    );
    res.json({ success: true, data: followUp });
  }),
);

router.post(
  '/leads/:id/tasks',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(idParam),
  validateBody(createConciergeTaskSchema),
  asyncHandler(async (req, res) => {
    const task = await conciergeLeadService.addTask(
      req.user!.id,
      String(req.params.id),
      req.body,
      { assigneeId: req.user!.id },
    );
    res.status(201).json({ success: true, data: task });
  }),
);

router.patch(
  '/leads/:id/tasks/:taskId',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(taskParam),
  validateBody(updateConciergeTaskSchema),
  asyncHandler(async (req, res) => {
    const task = await conciergeLeadService.updateTask(
      req.user!.id,
      String(req.params.id),
      String(req.params.taskId),
      req.body,
      { assigneeId: req.user!.id },
    );
    res.json({ success: true, data: task });
  }),
);

router.post(
  '/leads/:id/site-visits',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(idParam),
  validateBody(createConciergeSiteVisitSchema),
  asyncHandler(async (req, res) => {
    const visit = await conciergeLeadService.addSiteVisit(
      req.user!.id,
      String(req.params.id),
      req.body,
      { assigneeId: req.user!.id },
    );
    res.status(201).json({ success: true, data: visit });
  }),
);

router.patch(
  '/leads/:id/site-visits/:siteVisitId',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(siteVisitParam),
  validateBody(updateConciergeSiteVisitSchema),
  asyncHandler(async (req, res) => {
    const visit = await conciergeLeadService.updateSiteVisit(
      req.user!.id,
      String(req.params.id),
      String(req.params.siteVisitId),
      req.body,
      { assigneeId: req.user!.id },
    );
    res.json({ success: true, data: visit });
  }),
);

router.post(
  '/leads/:id/negotiation-logs',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(idParam),
  validateBody(createConciergeNegotiationLogSchema),
  asyncHandler(async (req, res) => {
    const entry = await conciergeLeadService.addNegotiationLog(
      req.user!.id,
      String(req.params.id),
      req.body,
      { assigneeId: req.user!.id },
    );
    res.status(201).json({ success: true, data: entry });
  }),
);

router.get(
  '/venues/search',
  authorize(PERMISSIONS.BUSINESS_READ),
  validateQuery(searchConciergeVenuesQuerySchema),
  asyncHandler(async (req, res) => {
    const data = await conciergeLeadService.searchVenues(req.query as never);
    res.json({ success: true, data });
  }),
);

router.get(
  '/leads/:id/suggestions',
  authorize(PERMISSIONS.CONCIERGE_LEAD_READ),
  validateParams(idParam),
  validateQuery(suggestConciergeVenuesQuerySchema),
  asyncHandler(async (req, res) => {
    const limit = Number((req.query as { limit?: number }).limit) || 12;
    const data = await conciergeLeadService.suggestVenues(
      String(req.params.id),
      { assigneeId: req.user!.id },
      limit,
    );
    res.json({ success: true, data });
  }),
);

router.post(
  '/leads/:id/recommendations',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(idParam),
  validateBody(createConciergeRecommendationSchema),
  asyncHandler(async (req, res) => {
    const recommendation = await conciergeLeadService.addRecommendation(
      req.user!.id,
      String(req.params.id),
      req.body,
      { assigneeId: req.user!.id },
    );
    res.status(201).json({ success: true, data: recommendation });
  }),
);

router.post(
  '/leads/:id/recommendations/bulk',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(idParam),
  validateBody(bulkCreateConciergeRecommendationsSchema),
  asyncHandler(async (req, res) => {
    const data = await conciergeLeadService.addRecommendationsBulk(
      req.user!.id,
      String(req.params.id),
      req.body.businessIds,
      { assigneeId: req.user!.id },
    );
    res.status(201).json({ success: true, data });
  }),
);

router.post(
  '/leads/:id/shortlist/share',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(idParam),
  validateBody(shareConciergeShortlistSchema),
  asyncHandler(async (req, res) => {
    const lead = await conciergeLeadService.shareShortlist(
      req.user!.id,
      String(req.params.id),
      req.body,
      { assigneeId: req.user!.id },
    );
    res.json({ success: true, data: lead });
  }),
);

router.patch(
  '/leads/:id/recommendations/:recommendationId',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(recommendationParam),
  validateBody(updateConciergeRecommendationSchema),
  asyncHandler(async (req, res) => {
    const recommendation = await conciergeLeadService.updateRecommendation(
      req.user!.id,
      String(req.params.id),
      String(req.params.recommendationId),
      req.body,
      { assigneeId: req.user!.id },
    );
    res.json({ success: true, data: recommendation });
  }),
);

router.post(
  '/leads/:id/convert',
  authorize(PERMISSIONS.CONCIERGE_LEAD_CONVERT),
  validateParams(idParam),
  validateBody(convertConciergeLeadSchema),
  asyncHandler(async (req, res) => {
    const lead = await conciergeLeadService.convertToBooking(
      req.user!.id,
      String(req.params.id),
      req.body,
      { assigneeId: req.user!.id },
    );
    res.status(201).json({ success: true, data: lead });
  }),
);

router.post(
  '/leads/:id/rebook',
  authorize(PERMISSIONS.CONCIERGE_LEAD_CONVERT),
  validateParams(idParam),
  validateBody(rebookConciergeLeadSchema),
  asyncHandler(async (req, res) => {
    const lead = await conciergeLeadService.rebookConciergeLead(
      req.user!.id,
      String(req.params.id),
      req.body,
      { assigneeId: req.user!.id },
    );
    res.status(201).json({ success: true, data: lead });
  }),
);

export default router;
