import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validateBody, validateParams } from '../middleware/validate.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { PERMISSIONS } from '@venue-manager/types';
import { paymentService } from '../services/payment.service';
import { z } from 'zod';

const router = Router();

router.use(authenticate);

router.post(
  '/orders',
  authorize(PERMISSIONS.PAYMENT_CREATE),
  validateBody(z.object({ bookingId: z.string().cuid() })),
  asyncHandler(async (req, res) => {
    const order = await paymentService.createOrder(req.user!.id, req.body.bookingId);
    res.json({ success: true, data: order });
  }),
);

router.post(
  '/:id/confirm',
  authorize(PERMISSIONS.PAYMENT_CREATE),
  validateParams(z.object({ id: z.string().cuid() })),
  validateBody(z.object({
    razorpayPaymentId: z.string().optional(),
    razorpaySignature: z.string().optional(),
  })),
  asyncHandler(async (req, res) => {
    const payment = await paymentService.confirmPayment(
      req.user!.id,
      req.params.id,
      req.body.razorpayPaymentId,
      req.body.razorpaySignature,
    );
    res.json({ success: true, data: payment });
  }),
);

router.get(
  '/booking/:bookingId',
  authorize(PERMISSIONS.PAYMENT_READ),
  validateParams(z.object({ bookingId: z.string().cuid() })),
  asyncHandler(async (req, res) => {
    const payments = await paymentService.listForBooking(req.user!.id, req.params.bookingId);
    res.json({ success: true, data: payments });
  }),
);

export default router;
