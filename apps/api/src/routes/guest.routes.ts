import { Router } from 'express';
import multer from 'multer';
import { asyncHandler } from '../middleware/error.middleware';
import { validateBody, validateQuery } from '../middleware/validate.middleware';
import {
  createGuestSchema,
  updateGuestSchema,
  guestListQuerySchema,
  sendInvitationSchema,
} from '@venue-manager/validation';
import { guestManagementService } from '../services/guest-management.service';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
const router = Router({ mergeParams: true });

router.get(
  '/analytics',
  asyncHandler(async (req, res) => {
    const data = await guestManagementService.getAnalytics(
      req.params.bookingId,
      req.user!.id,
    );
    res.json({ success: true, data });
  }),
);

router.get(
  '/templates',
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: guestManagementService.getInvitationTemplates() });
  }),
);

router.get(
  '/',
  validateQuery(guestListQuerySchema),
  asyncHandler(async (req, res) => {
    const result = await guestManagementService.listGuests(
      req.params.bookingId,
      req.user!.id,
      req.query as never,
    );
    res.json({ success: true, data: { guests: result.data, meta: result.meta } });
  }),
);

router.get(
  '/:guestId',
  asyncHandler(async (req, res) => {
    const data = await guestManagementService.getGuest(
      req.params.bookingId,
      req.user!.id,
      req.params.guestId,
    );
    res.json({ success: true, data });
  }),
);

router.post(
  '/',
  validateBody(createGuestSchema),
  asyncHandler(async (req, res) => {
    const data = await guestManagementService.createGuest(
      req.params.bookingId,
      req.user!.id,
      req.body,
    );
    res.status(201).json({ success: true, data });
  }),
);

router.patch(
  '/:guestId',
  validateBody(updateGuestSchema),
  asyncHandler(async (req, res) => {
    const data = await guestManagementService.updateGuest(
      req.params.bookingId,
      req.user!.id,
      req.params.guestId,
      req.body,
    );
    res.json({ success: true, data });
  }),
);

router.delete(
  '/:guestId',
  asyncHandler(async (req, res) => {
    const data = await guestManagementService.deleteGuest(
      req.params.bookingId,
      req.user!.id,
      req.params.guestId,
    );
    res.json({ success: true, data });
  }),
);

router.post(
  '/import/validate',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'File required (CSV format)' });
    }
    const content = req.file.buffer.toString('utf-8');
    const data = guestManagementService.validateBulkImport(content, req.file.originalname);
    res.json({ success: true, data });
  }),
);

router.post(
  '/import',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'File required (CSV format)' });
    }
    const content = req.file.buffer.toString('utf-8');
    const data = await guestManagementService.importGuests(
      req.params.bookingId,
      req.user!.id,
      content,
    );
    res.status(201).json({ success: true, data });
  }),
);

router.post(
  '/invitations/send',
  validateBody(sendInvitationSchema),
  asyncHandler(async (req, res) => {
    const data = await guestManagementService.sendInvitations(
      req.params.bookingId,
      req.user!.id,
      req.body,
    );
    res.json({ success: true, data });
  }),
);

export default router;
