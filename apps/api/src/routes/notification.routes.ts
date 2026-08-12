import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validateParams } from '../middleware/validate.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { PERMISSIONS } from '@venue-manager/types';
import { notificationService } from '../services/notification.service';
import { z } from 'zod';

const router = Router();

router.use(authenticate, authorize(PERMISSIONS.NOTIFICATION_READ));

/**
 * @swagger
 * /notifications:
 *   get:
 *     tags: [Notifications]
 *     summary: List recent notifications
 */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const unreadOnly = req.query.unread === 'true';
    const data = await notificationService.list(req.user!.id, unreadOnly);
    res.json({ success: true, data });
  }),
);

router.get(
  '/unread-count',
  asyncHandler(async (req, res) => {
    const count = await notificationService.unreadCount(req.user!.id);
    res.json({ success: true, data: { count } });
  }),
);

router.post(
  '/:id/read',
  validateParams(z.object({ id: z.string().cuid() })),
  asyncHandler(async (req, res) => {
    await notificationService.markRead(req.user!.id, req.params.id);
    res.json({ success: true, data: { read: true } });
  }),
);

router.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    const result = await notificationService.markAllRead(req.user!.id);
    res.json({ success: true, data: { read: true, count: result.count } });
  }),
);

router.delete(
  '/:id',
  validateParams(z.object({ id: z.string().cuid() })),
  asyncHandler(async (req, res) => {
    await notificationService.softDelete(req.user!.id, req.params.id);
    res.json({ success: true, data: { deleted: true } });
  }),
);

export default router;
