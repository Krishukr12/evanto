import { Router } from 'express';
import { UserRole } from '@venue-manager/types';
import { attendanceRangeQuerySchema } from '@venue-manager/validation';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { validateQuery } from '../middleware/validate.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { attendanceService } from '../services/attendance.service';
import { employeeService } from '../services/employee.service';

const router = Router();

router.use(
  authenticate,
  requireRole(UserRole.SALES_EXECUTIVE, UserRole.LEAD_EXECUTIVE),
);

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const data = await employeeService.getByUserId(req.user!.id);
    res.json({ success: true, data });
  }),
);

router.get(
  '/attendance/status',
  asyncHandler(async (req, res) => {
    const data = await attendanceService.getStatusForUser(req.user!.id);
    res.json({ success: true, data });
  }),
);

router.post(
  '/attendance/check-in',
  asyncHandler(async (req, res) => {
    const data = await attendanceService.checkIn(req.user!.id, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
      source: 'PORTAL',
    });
    res.status(201).json({ success: true, data });
  }),
);

router.post(
  '/attendance/check-out',
  asyncHandler(async (req, res) => {
    const data = await attendanceService.checkOut(req.user!.id, { ip: req.ip });
    res.json({ success: true, data });
  }),
);

router.get(
  '/attendance/history',
  validateQuery(attendanceRangeQuerySchema),
  asyncHandler(async (req, res) => {
    const data = await attendanceService.historyForUser(req.user!.id, req.query as never);
    res.json({ success: true, data });
  }),
);

export default router;
