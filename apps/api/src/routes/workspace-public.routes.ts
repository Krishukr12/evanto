import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { UserRole } from '@venue-manager/types';
import { eventWorkspaceService } from '../services/event-workspace.service';

const router = Router();

router.get(
  '/invitations/:token',
  asyncHandler(async (req, res) => {
    const data = await eventWorkspaceService.getInvitationPreview(req.params.token);
    res.json({ success: true, data });
  }),
);

router.post(
  '/invitations/:token/accept',
  authenticate,
  requireRole(UserRole.CUSTOMER),
  asyncHandler(async (req, res) => {
    const data = await eventWorkspaceService.acceptInvitation(req.params.token, req.user!.id);
    res.json({ success: true, data });
  }),
);

export default router;
