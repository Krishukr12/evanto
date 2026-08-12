import { z } from 'zod';
import { Router } from 'express';
import { prisma } from '@venue-manager/database';
import { UserRole, PERMISSIONS } from '@venue-manager/types';
import { authenticate, authorize, requireRole } from '../../../middleware/auth.middleware';
import { validateBody, validateParams } from '../../../middleware/validate.middleware';
import { asyncHandler } from '../../../middleware/error.middleware';
import { AppError } from '../../../lib/errors';
import { outboundNotificationService } from '../services/NotificationService';
import { notifyRecommendationWhatsApp } from '../services/hooks';
import { NotificationEvent } from '../types/notification.types';
import { leadPortalUrl } from '../services/links';
import { normalizePhone } from '../services/phone.util';

const router = Router();

const sendSchema = z.object({
  event: z.string().min(1),
  phone: z.string().min(8),
  name: z.string().optional(),
  payload: z.record(z.unknown()).optional(),
  messageOverride: z.string().max(4000).optional(),
  conciergeLeadId: z.string().min(1).optional(),
  channel: z.enum(['whatsapp', 'email', 'sms', 'push']).default('whatsapp'),
});

const previewSchema = z.object({
  event: z.string().min(1),
  name: z.string().optional(),
  phone: z.string().optional(),
  payload: z.record(z.unknown()).optional(),
  messageOverride: z.string().max(4000).optional(),
});

const recommendationSchema = z.object({
  phone: z.string().min(8).optional(),
  recommendationIds: z.array(z.string().min(1)).optional(),
  optionalMessage: z.string().max(2000).optional(),
});

const leadSendSchema = z.object({
  event: z.string().min(1).default(NotificationEvent.CUSTOM),
  phone: z.string().min(8).optional(),
  messageOverride: z.string().max(4000).optional(),
  payload: z.record(z.unknown()).optional(),
});

const leadParam = z.object({ leadId: z.string().min(1) });

router.use(
  authenticate,
  requireRole(UserRole.LEAD_EXECUTIVE, UserRole.SUPER_ADMIN),
);

router.get(
  '/status',
  authorize(PERMISSIONS.CONCIERGE_LEAD_READ),
  asyncHandler(async (_req, res) => {
    const status = outboundNotificationService.getProviderStatus();
    const queue = await outboundNotificationService.getQueueStats();
    res.json({
      success: true,
      data: {
        enabled: outboundNotificationService.isEnabled(),
        provider: status,
        queue,
      },
    });
  }),
);

router.get(
  '/templates',
  authorize(PERMISSIONS.CONCIERGE_LEAD_READ),
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: outboundNotificationService.listTemplates() });
  }),
);

router.get(
  '/logs',
  authorize(PERMISSIONS.CONCIERGE_LEAD_READ),
  asyncHandler(async (req, res) => {
    const limit = Math.min(parseInt(String(req.query.limit || '50'), 10) || 50, 200);
    res.json({ success: true, data: outboundNotificationService.getRecentLogs(limit) });
  }),
);

router.post(
  '/preview',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateBody(previewSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof previewSchema>;
    const rendered = outboundNotificationService.preview({
      event: body.event,
      recipient: { name: body.name, phone: body.phone },
      payload: (body.payload || {}) as Record<string, unknown>,
      messageOverride: body.messageOverride,
    });
    res.json({ success: true, data: rendered });
  }),
);

router.post(
  '/send',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateBody(sendSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof sendSchema>;
    const result = await outboundNotificationService.send({
      event: body.event,
      channel: body.channel,
      recipient: { phone: body.phone, name: body.name },
      payload: (body.payload || {}) as Record<string, unknown>,
      messageOverride: body.messageOverride,
      conciergeLeadId: body.conciergeLeadId,
      actorId: req.user!.id,
    });
    if (!result.accepted && result.skipped) {
      throw AppError.badRequest(result.reason || 'Notification skipped');
    }
    res.json({ success: true, data: result });
  }),
);

router.post(
  '/leads/:leadId/recommendation',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(leadParam),
  validateBody(recommendationSchema),
  asyncHandler(async (req, res) => {
    const { leadId } = req.params as z.infer<typeof leadParam>;
    const body = req.body as z.infer<typeof recommendationSchema>;

    const lead = await prisma.conciergeLead.findFirst({
      where: { id: leadId, deletedAt: null },
      include: {
        recommendations: {
          orderBy: { rank: 'asc' },
          include: {
            business: {
              select: {
                id: true,
                businessName: true,
                slug: true,
                city: true,
              },
            },
          },
        },
      },
    });
    if (!lead) throw AppError.notFound('Lead not found');

    if (req.user!.role === UserRole.LEAD_EXECUTIVE && lead.currentAssigneeId !== req.user!.id) {
      throw AppError.forbidden('You can only message leads assigned to you');
    }

    let recommendations = lead.recommendations;
    if (body.recommendationIds?.length) {
      const idSet = new Set(body.recommendationIds);
      recommendations = recommendations.filter((r) => idSet.has(r.id));
    }
    if (recommendations.length === 0) {
      throw AppError.badRequest('Select at least one recommended venue');
    }

    const phone = body.phone || lead.phone;
    if (!normalizePhone(phone)) {
      throw AppError.badRequest('Valid customer WhatsApp number is required');
    }

    const result = await notifyRecommendationWhatsApp({
      actorId: req.user!.id,
      leadId: lead.id,
      customerName: lead.customerName,
      phone,
      optionalMessage: body.optionalMessage,
      venues: recommendations.map((r) => ({
        name: r.business?.businessName || 'Venue',
        slug: r.business?.slug,
        id: r.business?.id,
      })),
    });

    if (!result.accepted) {
      throw AppError.badRequest(result.reason || 'Failed to queue recommendation');
    }

    const toShare = recommendations
      .filter((r) => r.status === 'SUGGESTED')
      .map((r) => r.id);
    if (toShare.length > 0) {
      await prisma.conciergeLeadRecommendation.updateMany({
        where: { id: { in: toShare } },
        data: { status: 'SHARED' },
      });
    }

    res.json({ success: true, data: result });
  }),
);

router.post(
  '/leads/:leadId/send',
  authorize(PERMISSIONS.CONCIERGE_LEAD_UPDATE),
  validateParams(leadParam),
  validateBody(leadSendSchema),
  asyncHandler(async (req, res) => {
    const { leadId } = req.params as z.infer<typeof leadParam>;
    const body = req.body as z.infer<typeof leadSendSchema>;

    const lead = await prisma.conciergeLead.findFirst({
      where: { id: leadId, deletedAt: null },
    });
    if (!lead) throw AppError.notFound('Lead not found');

    if (req.user!.role === UserRole.LEAD_EXECUTIVE && lead.currentAssigneeId !== req.user!.id) {
      throw AppError.forbidden('You can only message leads assigned to you');
    }

    const phone = body.phone || lead.phone;
    if (!normalizePhone(phone)) {
      throw AppError.badRequest('Valid WhatsApp number is required');
    }

    const payload = {
      customerName: lead.customerName,
      city: lead.preferredCity,
      budget:
        lead.budget != null
          ? Number(lead.budget)
          : lead.budgetMax != null
            ? Number(lead.budgetMax)
            : null,
      guests: lead.guestCount,
      eventType: lead.eventType,
      leadNumber: lead.leadNumber,
      leadId: lead.id,
      eventDate: lead.preferredDate
        ? lead.preferredDate.toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
        : 'TBD',
      openUrl: leadPortalUrl(lead.id, req.user!.role === UserRole.LEAD_EXECUTIVE),
      ...(body.payload || {}),
    };

    const result = await outboundNotificationService.send({
      event: body.event,
      channel: 'whatsapp',
      recipient: { phone, name: lead.customerName },
      payload: payload as Record<string, unknown>,
      messageOverride: body.messageOverride,
      conciergeLeadId: lead.id,
      actorId: req.user!.id,
    });

    if (!result.accepted) {
      throw AppError.badRequest(result.reason || 'Failed to send');
    }

    res.json({ success: true, data: result });
  }),
);

export default router;
