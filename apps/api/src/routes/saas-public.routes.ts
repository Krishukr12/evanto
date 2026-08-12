import { Router } from 'express';
import { asyncHandler } from '../middleware/error.middleware';
import { planService } from '../services/saas';

const router = Router();

/**
 * @swagger
 * tags:
 *   - name: SaaS Public
 *     description: Public SaaS plan catalog
 */

/**
 * @swagger
 * /saas/plans:
 *   get:
 *     tags: [SaaS Public]
 *     summary: List public active subscription plans
 */
router.get(
  '/plans',
  asyncHandler(async (_req, res) => {
    const data = await planService.list({ publicOnly: true });
    res.json({ success: true, data });
  }),
);

export default router;
