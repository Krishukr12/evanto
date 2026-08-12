import { Router } from 'express';
import {
  inviteCollaboratorSchema,
  updateMemberRoleSchema,
  uploadDocumentSchema,
  workspaceNoteSchema,
  workspaceSettingsSchema,
} from '@venue-manager/validation';
import { asyncHandler } from '../middleware/error.middleware';
import { eventWorkspaceService } from '../services/event-workspace.service';

const router = Router({ mergeParams: true });

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const data = await eventWorkspaceService.getDashboard(req.params.bookingId, req.user!.id);
    res.json({ success: true, data });
  }),
);

router.get(
  '/permissions',
  asyncHandler(async (req, res) => {
    const data = await eventWorkspaceService.getMyPermissions(req.params.bookingId, req.user!.id);
    res.json({ success: true, data });
  }),
);

router.get(
  '/members',
  asyncHandler(async (req, res) => {
    const data = await eventWorkspaceService.listMembers(req.params.bookingId, req.user!.id);
    res.json({ success: true, data });
  }),
);

router.post(
  '/members/invite',
  asyncHandler(async (req, res) => {
    const body = inviteCollaboratorSchema.parse(req.body);
    const data = await eventWorkspaceService.inviteCollaborator(req.params.bookingId, req.user!.id, body);
    res.status(201).json({ success: true, data });
  }),
);

router.patch(
  '/members/:memberId/role',
  asyncHandler(async (req, res) => {
    const { role } = updateMemberRoleSchema.parse(req.body);
    const data = await eventWorkspaceService.updateMemberRole(
      req.params.bookingId,
      req.user!.id,
      req.params.memberId,
      role,
    );
    res.json({ success: true, data });
  }),
);

router.post(
  '/members/:memberId/suspend',
  asyncHandler(async (req, res) => {
    const data = await eventWorkspaceService.suspendMember(
      req.params.bookingId,
      req.user!.id,
      req.params.memberId,
    );
    res.json({ success: true, data });
  }),
);

router.delete(
  '/members/:memberId',
  asyncHandler(async (req, res) => {
    const data = await eventWorkspaceService.removeMember(
      req.params.bookingId,
      req.user!.id,
      req.params.memberId,
    );
    res.json({ success: true, data });
  }),
);

router.delete(
  '/invitations/:invitationId',
  asyncHandler(async (req, res) => {
    const data = await eventWorkspaceService.revokeInvitation(
      req.params.bookingId,
      req.user!.id,
      req.params.invitationId,
    );
    res.json({ success: true, data });
  }),
);

router.get(
  '/activity',
  asyncHandler(async (req, res) => {
    const limit = req.query.limit ? Number(req.query.limit) : 30;
    const data = await eventWorkspaceService.listActivity(req.params.bookingId, req.user!.id, limit);
    res.json({ success: true, data });
  }),
);

router.get(
  '/notes',
  asyncHandler(async (req, res) => {
    const data = await eventWorkspaceService.listNotes(req.params.bookingId, req.user!.id);
    res.json({ success: true, data });
  }),
);

router.post(
  '/notes',
  asyncHandler(async (req, res) => {
    const body = workspaceNoteSchema.parse(req.body);
    const data = await eventWorkspaceService.createNote(req.params.bookingId, req.user!.id, body);
    res.status(201).json({ success: true, data });
  }),
);

router.get(
  '/documents',
  asyncHandler(async (req, res) => {
    const data = await eventWorkspaceService.listDocuments(req.params.bookingId, req.user!.id);
    res.json({ success: true, data });
  }),
);

router.post(
  '/documents',
  asyncHandler(async (req, res) => {
    const body = uploadDocumentSchema.parse(req.body);
    const data = await eventWorkspaceService.uploadDocument(req.params.bookingId, req.user!.id, body);
    res.status(201).json({ success: true, data });
  }),
);

router.patch(
  '/settings',
  asyncHandler(async (req, res) => {
    const body = workspaceSettingsSchema.parse(req.body);
    const data = await eventWorkspaceService.updateSettings(req.params.bookingId, req.user!.id, body);
    res.json({ success: true, data });
  }),
);

export default router;
