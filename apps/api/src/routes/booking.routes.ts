import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validateBody, validateParams } from '../middleware/validate.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { PERMISSIONS } from '@venue-manager/types';
import { createBookingSchema } from '@venue-manager/validation';
import { bookingService } from '../services/booking.service';
import { z } from 'zod';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize(PERMISSIONS.BOOKING_CREATE),
  validateBody(createBookingSchema),
  asyncHandler(async (req, res) => {
    const booking = await bookingService.create(req.user!.id, req.body);
    res.status(201).json({ success: true, data: booking });
  }),
);

router.get(
  '/',
  authorize(PERMISSIONS.BOOKING_READ),
  asyncHandler(async (req, res) => {
    const role = req.user!.role;
    let data;
    if (role === 'VENUE_OWNER' || role === 'VENDOR') {
      data = await bookingService.listForOwner(req.user!.id);
    } else {
      data = await bookingService.listForCustomer(req.user!.id);
    }
    res.json({ success: true, data });
  }),
);

router.get(
  '/:id',
  authorize(PERMISSIONS.BOOKING_READ),
  validateParams(z.object({ id: z.string().cuid() })),
  asyncHandler(async (req, res) => {
    const booking = await bookingService.getById(req.user!.id, req.user!.role, req.params.id);
    res.json({ success: true, data: booking });
  }),
);

export default router;
