import { Router } from 'express';
import { z } from 'zod';
import { UserRole, PERMISSIONS } from '@venue-manager/types';
import {
  attendanceRangeQuerySchema,
  attendanceMonthQuerySchema,
  createEmployeeUnifiedSchema,
  employeeListQuerySchema,
  employeeStatusSchema,
  importMonthlyAttendanceSchema,
} from '@venue-manager/validation';
import { authenticate, authorize, requireRole } from '../middleware/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { employeeService } from '../services/employee.service';
import { attendanceService } from '../services/attendance.service';
import { salesExecutiveService } from '../services/sales-executive.service';
import { leadExecutiveService } from '../services/lead-executive.service';

const router = Router();
const idParam = z.object({ id: z.string().min(1) });

router.use(authenticate, requireRole(UserRole.SUPER_ADMIN));

const staffManage = authorize(
  PERMISSIONS.SALES_MANAGE,
  PERMISSIONS.LEAD_EXEC_MANAGE,
  PERMISSIONS.EMPLOYEE_MANAGE,
);

router.get(
  '/',
  staffManage,
  validateQuery(employeeListQuerySchema),
  asyncHandler(async (req, res) => {
    const data = await employeeService.list(req.query as never);
    res.json({ success: true, data });
  }),
);

router.get(
  '/export',
  staffManage,
  validateQuery(employeeListQuerySchema),
  asyncHandler(async (req, res) => {
    const csv = await employeeService.exportEmployeesCsv(req.query as never);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="employees.csv"');
    res.send(csv);
  }),
);

router.get(
  '/attendance',
  staffManage,
  validateQuery(attendanceRangeQuerySchema),
  asyncHandler(async (req, res) => {
    const data = await attendanceService.adminDashboard(req.query as never);
    res.json({ success: true, data });
  }),
);

router.get(
  '/attendance/export',
  staffManage,
  validateQuery(attendanceRangeQuerySchema),
  asyncHandler(async (req, res) => {
    const csv = await attendanceService.exportAttendanceCsv(req.query as never);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="attendance.csv"');
    res.send(csv);
  }),
);

router.get(
  '/attendance/monthly',
  staffManage,
  validateQuery(attendanceMonthQuerySchema),
  asyncHandler(async (req, res) => {
    const data = await attendanceService.monthlyReport(String(req.query.month));
    res.json({ success: true, data });
  }),
);

router.get(
  '/attendance/monthly/export',
  staffManage,
  validateQuery(attendanceMonthQuerySchema),
  asyncHandler(async (req, res) => {
    const month = String(req.query.month);
    const csv = await attendanceService.exportMonthlyCsv(month);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="attendance-${month}.csv"`);
    res.send(csv);
  }),
);

router.get(
  '/attendance/monthly/template',
  staffManage,
  validateQuery(attendanceMonthQuerySchema.partial()),
  asyncHandler(async (req, res) => {
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const csv = attendanceService.monthlyImportTemplate(month);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="attendance-import-template.csv"');
    res.send(csv);
  }),
);

router.post(
  '/attendance/monthly/import',
  staffManage,
  validateBody(importMonthlyAttendanceSchema),
  asyncHandler(async (req, res) => {
    const data = await attendanceService.importMonthlyCsv(req.user!.id, req.body.csv, {
      replaceExisting: req.body.replaceExisting,
    });
    res.json({ success: true, data });
  }),
);

router.post(
  '/',
  staffManage,
  validateBody(createEmployeeUnifiedSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createEmployeeUnifiedSchema>;
    if (body.role === 'SALES_EXECUTIVE') {
      const { role: _role, ...rest } = body;
      const exec = await salesExecutiveService.create(req.user!.id, rest);
      res.status(201).json({ success: true, data: exec });
      return;
    }
    const { role: _role, ...rest } = body;
    const exec = await leadExecutiveService.create(req.user!.id, rest);
    res.status(201).json({ success: true, data: exec });
  }),
);

router.get(
  '/:id',
  staffManage,
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await employeeService.getById(String(req.params.id));
    res.json({ success: true, data });
  }),
);

router.get(
  '/:id/performance',
  staffManage,
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const days = Number(req.query.days) || 30;
    const data = await employeeService.getPerformance(String(req.params.id), days);
    res.json({ success: true, data });
  }),
);

router.get(
  '/:id/attendance',
  staffManage,
  validateParams(idParam),
  validateQuery(attendanceRangeQuerySchema),
  asyncHandler(async (req, res) => {
    const data = await attendanceService.historyForEmployee(
      String(req.params.id),
      req.query as never,
    );
    res.json({ success: true, data });
  }),
);

router.get(
  '/:id/activities',
  staffManage,
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await employeeService.listActivities(String(req.params.id));
    res.json({ success: true, data });
  }),
);

router.get(
  '/:id/login-history',
  staffManage,
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await employeeService.listLoginHistory(String(req.params.id));
    res.json({ success: true, data });
  }),
);

router.get(
  '/:id/login-history/export',
  staffManage,
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const csv = await attendanceService.exportLoginHistoryCsv(String(req.params.id));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="login-history-${req.params.id}.csv"`,
    );
    res.send(csv);
  }),
);

router.patch(
  '/:id/status',
  staffManage,
  validateParams(idParam),
  validateBody(employeeStatusSchema),
  asyncHandler(async (req, res) => {
    const data = await employeeService.setStatus(
      req.user!.id,
      String(req.params.id),
      req.body.status,
    );
    res.json({ success: true, data });
  }),
);

router.post(
  '/:id/reset-password',
  staffManage,
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await employeeService.resetPassword(req.user!.id, String(req.params.id));
    res.json({ success: true, data });
  }),
);

router.delete(
  '/:id',
  staffManage,
  validateParams(idParam),
  asyncHandler(async (req, res) => {
    const data = await employeeService.softDelete(req.user!.id, String(req.params.id));
    res.json({ success: true, data });
  }),
);

export default router;
