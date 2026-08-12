import { Router } from 'express';
import { asyncHandler } from '../middleware/error.middleware';
import { AppError } from '../lib/errors';
import { verifyRazorpayWebhookSignature } from '../lib/razorpay';
import { billingService } from '../services/saas';
import { config } from '../config';

const router = Router();

/**
 * Razorpay → SaaS BillingPayment webhook.
 * Configure Razorpay dashboard: POST /api/v1/webhooks/razorpay-saas
 */
router.post(
  '/razorpay-saas',
  asyncHandler(async (req, res) => {
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const rawBody =
      typeof req.body === 'string'
        ? req.body
        : Buffer.isBuffer(req.body)
          ? req.body.toString('utf8')
          : JSON.stringify(req.body ?? {});

    const secretConfigured = Boolean(
      config.razorpay.webhookSecret || config.razorpay.keySecret,
    );
    if (secretConfigured) {
      if (!signature || !verifyRazorpayWebhookSignature(rawBody, signature)) {
        throw AppError.unauthorized('Invalid Razorpay webhook signature');
      }
    }

    const payload =
      typeof req.body === 'object' && req.body && !Buffer.isBuffer(req.body)
        ? req.body
        : (JSON.parse(rawBody || '{}') as Record<string, unknown>);

    const data = await billingService.handleRazorpayWebhook(
      payload as {
        event?: string;
        payload?: {
          payment?: { entity?: Record<string, unknown> };
          order?: { entity?: Record<string, unknown> };
        };
      },
    );
    res.json({ success: true, data });
  }),
);

export default router;
