import { Router } from 'express';
import { authenticate, authorize, requireRole } from '../middleware/auth.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { PERMISSIONS, UserRole } from '@venue-manager/types';
import { customerDashboardService } from '../services/customer-dashboard.service';
import { eventCommandCenterService } from '../services/event-command-center.service';
import guestRoutes from './guest.routes';
import workspaceRoutes from './workspace.routes';
import studioRoutes from './studio.routes';

const router = Router();

router.use(authenticate, requireRole(UserRole.CUSTOMER), authorize(PERMISSIONS.BOOKING_READ));

router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const data = await customerDashboardService.getOverview(req.user!.id);
    res.json({ success: true, data });
  }),
);

router.get(
  '/events',
  asyncHandler(async (req, res) => {
    const data = await eventCommandCenterService.listEvents(req.user!.id);
    res.json({ success: true, data });
  }),
);

router.get(
  '/events/:bookingId',
  asyncHandler(async (req, res) => {
    const data = await eventCommandCenterService.getCommandCenter(req.params.bookingId, req.user!.id);
    res.json({ success: true, data });
  }),
);

router.patch(
  '/events/:bookingId/tasks/:taskId',
  asyncHandler(async (req, res) => {
    const data = await eventCommandCenterService.completeTask(
      req.params.bookingId,
      req.user!.id,
      req.params.taskId,
    );
    res.json({ success: true, data });
  }),
);

router.patch(
  '/events/:bookingId/notifications/read-all',
  asyncHandler(async (req, res) => {
    const data = await eventCommandCenterService.markAllNotificationsRead(req.user!.id, req.params.bookingId);
    res.json({ success: true, data });
  }),
);

router.use('/events/:bookingId/guests', guestRoutes);
router.use('/events/:bookingId/workspace', workspaceRoutes);
router.use('/events/:bookingId/studio', studioRoutes);

export default router;
