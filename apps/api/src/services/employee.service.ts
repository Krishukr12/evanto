import { Prisma, UserRole, UserStatus, prisma, softDeleteData } from '@venue-manager/database';
import { AppError } from '../lib/errors';
import { logger } from '../lib/logger';
import { forceLogoutUser } from '../lib/socket';
import { auditService } from './audit.service';
import { authService } from './auth.service';
import { conciergeAnalyticsService } from './concierge-analytics.service';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { config } from '../config';
import { emailService } from './email.service';

const SALT_ROUNDS = 12;

const STAFF_ROLES: UserRole[] = [UserRole.SALES_EXECUTIVE, UserRole.LEAD_EXECUTIVE];

type Tx = Prisma.TransactionClient;

function sanitizeUser<T extends { passwordHash?: string | null }>(user: T) {
  const { passwordHash: _passwordHash, ...rest } = user;
  return rest;
}

function generatePassword(): string {
  return crypto.randomBytes(6).toString('base64url') + 'A1';
}

/**
 * `next_employee_code()` lives in a SQL migration, not the Prisma schema.
 * Production DBs set up with `db push` never get that function, so staff create 500s.
 */
async function ensureEmployeeCodeAllocator(tx: Tx): Promise<void> {
  await tx.$executeRawUnsafe(`CREATE SEQUENCE IF NOT EXISTS employee_code_seq START 1`);
  await tx.$executeRawUnsafe(`
CREATE OR REPLACE FUNCTION next_employee_code() RETURNS TEXT AS $$
BEGIN
  RETURN 'EMP-' || lpad(nextval('employee_code_seq')::text, 6, '0');
END;
$$ LANGUAGE plpgsql;
`);
}

export async function allocateEmployeeCode(tx: Tx): Promise<string> {
  await ensureEmployeeCodeAllocator(tx);
  const rows = await tx.$queryRaw<Array<{ code: string }>>`
    SELECT next_employee_code() AS code
  `;
  const row = rows[0] as Record<string, unknown> | undefined;
  const code = row?.code ?? (row ? Object.values(row)[0] : undefined);
  if (typeof code !== 'string' || !code) {
    logger.error('Failed to allocate employee code', { rows });
    throw new AppError('Failed to allocate employee code', 500, 'EMPLOYEE_CODE');
  }
  return code;
}

export async function createEmployeeShell(
  tx: Tx,
  data: {
    userId: string;
    role: UserRole;
    joiningDate?: Date;
    status?: UserStatus;
  },
) {
  const employeeCode = await allocateEmployeeCode(tx);
  return tx.employee.create({
    data: {
      userId: data.userId,
      employeeCode,
      role: data.role,
      joiningDate: data.joiningDate ?? new Date(),
      status: data.status ?? 'ACTIVE',
    },
  });
}

export async function syncEmployeeStatus(
  tx: Tx,
  userId: string,
  status: UserStatus,
  extra?: { deletedAt?: Date | null },
) {
  const existing = await tx.employee.findUnique({ where: { userId } });
  if (!existing) return null;
  return tx.employee.update({
    where: { userId },
    data: {
      status,
      ...(extra?.deletedAt !== undefined ? { deletedAt: extra.deletedAt } : {}),
    },
  });
}

export async function logEmployeeActivity(
  employeeId: string,
  action: string,
  meta?: Prisma.InputJsonValue,
  actorUserId?: string | null,
) {
  try {
    await prisma.employeeActivity.create({
      data: {
        employeeId,
        action,
        meta: meta ?? undefined,
        actorUserId: actorUserId ?? undefined,
      },
    });
  } catch {
    // Activity logging must not break primary flows
  }
}

export type EmployeeListFilters = {
  q?: string;
  role?: UserRole | 'ALL';
  status?: UserStatus | 'ALL';
  attendance?: 'CHECKED_IN' | 'CHECKED_OUT' | 'ALL';
  joiningFrom?: string;
  joiningTo?: string;
};

function parseDayBoundary(value: string, endOfDay: boolean): Date {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw AppError.badRequest('Invalid joining date filter');
  if (endOfDay) {
    d.setHours(23, 59, 59, 999);
  } else {
    d.setHours(0, 0, 0, 0);
  }
  return d;
}

const employeeInclude = {
  user: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      avatar: true,
      role: true,
      status: true,
      lastLoginAt: true,
      mustChangePassword: true,
      createdAt: true,
      salesExecutiveProfile: true,
      leadExecutiveProfile: {
        include: {
          team: true,
          manager: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
      },
      _count: {
        select: {
          onboardedBusinesses: true,
          conciergeLeadsAssigned: true,
        },
      },
    },
  },
  attendanceSessions: {
    where: { checkOutAt: null },
    orderBy: { checkInAt: 'desc' as const },
    take: 1,
  },
} as const;

export class EmployeeService {
  async list(filters: EmployeeListFilters = {}) {
    const where: Prisma.EmployeeWhereInput = {
      deletedAt: null,
      role: { in: STAFF_ROLES },
    };

    if (filters.role && filters.role !== 'ALL') {
      where.role = filters.role;
    }
    if (filters.status && filters.status !== 'ALL') {
      where.status = filters.status;
    }
    if (filters.joiningFrom || filters.joiningTo) {
      where.joiningDate = {};
      if (filters.joiningFrom) {
        where.joiningDate.gte = parseDayBoundary(filters.joiningFrom, false);
      }
      if (filters.joiningTo) {
        where.joiningDate.lte = parseDayBoundary(filters.joiningTo, true);
      }
    }

    const q = filters.q?.trim();
    if (q) {
      where.OR = [
        { employeeCode: { contains: q, mode: 'insensitive' } },
        { user: { email: { contains: q, mode: 'insensitive' } } },
        { user: { phone: { contains: q, mode: 'insensitive' } } },
        { user: { firstName: { contains: q, mode: 'insensitive' } } },
        { user: { lastName: { contains: q, mode: 'insensitive' } } },
      ];
    }

    if (filters.attendance === 'CHECKED_IN') {
      where.attendanceSessions = { some: { checkOutAt: null } };
    } else if (filters.attendance === 'CHECKED_OUT') {
      where.attendanceSessions = { none: { checkOutAt: null } };
    }

    const rows = await prisma.employee.findMany({
      where,
      include: employeeInclude,
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((row) => ({
      ...row,
      openSession: row.attendanceSessions[0] ?? null,
      attendanceSessions: undefined,
      isCheckedIn: row.attendanceSessions.length > 0,
      user: sanitizeUser(row.user as typeof row.user & { passwordHash?: string | null }),
    }));
  }

  async getById(employeeId: string) {
    const row = await prisma.employee.findFirst({
      where: { id: employeeId, deletedAt: null },
      include: employeeInclude,
    });
    if (!row) throw AppError.notFound('Employee not found');
    return {
      ...row,
      openSession: row.attendanceSessions[0] ?? null,
      attendanceSessions: undefined,
      isCheckedIn: row.attendanceSessions.length > 0,
      user: sanitizeUser(row.user as typeof row.user & { passwordHash?: string | null }),
    };
  }

  async getByUserId(userId: string) {
    const row = await prisma.employee.findFirst({
      where: { userId, deletedAt: null },
      include: employeeInclude,
    });
    if (!row) throw AppError.notFound('Employee not found');
    return {
      ...row,
      openSession: row.attendanceSessions[0] ?? null,
      attendanceSessions: undefined,
      isCheckedIn: row.attendanceSessions.length > 0,
      user: sanitizeUser(row.user as typeof row.user & { passwordHash?: string | null }),
    };
  }

  async setStatus(adminId: string, employeeId: string, status: UserStatus) {
    if (!['ACTIVE', 'SUSPENDED', 'INACTIVE'].includes(status)) {
      throw AppError.badRequest('Invalid status');
    }

    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, deletedAt: null },
      include: { user: true },
    });
    if (!employee) throw AppError.notFound('Employee not found');

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: employee.userId },
        data: { status },
      });
      await tx.employee.update({
        where: { id: employeeId },
        data: { status },
      });
      if (employee.role === UserRole.SALES_EXECUTIVE) {
        await tx.salesExecutiveProfile.updateMany({
          where: { userId: employee.userId },
          data: { status },
        });
      }
      if (employee.role === UserRole.LEAD_EXECUTIVE) {
        await tx.leadExecutiveProfile.updateMany({
          where: { userId: employee.userId },
          data: { status, ...(status !== 'ACTIVE' ? { isOnline: false } : {}) },
        });
      }
    });

    await logEmployeeActivity(
      employeeId,
      status === 'ACTIVE' ? 'EMPLOYEE_REACTIVATED' : 'EMPLOYEE_STATUS_CHANGED',
      { status },
      adminId,
    );

    await auditService.log({
      userId: adminId,
      action: status === 'ACTIVE' ? 'EMPLOYEE_REACTIVATED' : 'EMPLOYEE_STATUS_CHANGED',
      entity: 'Employee',
      entityId: employeeId,
      oldData: { status: employee.status },
      newData: { status },
    });

    if (status !== 'ACTIVE') {
      await authService.logout(employee.userId);
      forceLogoutUser(employee.userId, {
        reason: status,
        message:
          status === 'SUSPENDED'
            ? 'Your account has been suspended. Contact your administrator.'
            : 'Your account is no longer active.',
      });
    }

    return this.getById(employeeId);
  }

  async softDelete(adminId: string, employeeId: string) {
    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, deletedAt: null },
      include: { user: true },
    });
    if (!employee) throw AppError.notFound('Employee not found');

    const deletedAt = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: employee.userId },
        data: {
          ...softDeleteData(),
          status: 'INACTIVE',
          email: `deleted.${employee.userId}.${employee.user.email}`,
          phone: employee.user.phone ? `deleted.${employee.userId}.${employee.user.phone}` : null,
        },
      });
      await tx.employee.update({
        where: { id: employeeId },
        data: { status: 'INACTIVE', deletedAt },
      });
      if (employee.role === UserRole.SALES_EXECUTIVE) {
        await tx.salesExecutiveProfile.updateMany({
          where: { userId: employee.userId },
          data: { status: 'INACTIVE' },
        });
      }
      if (employee.role === UserRole.LEAD_EXECUTIVE) {
        await tx.leadExecutiveProfile.updateMany({
          where: { userId: employee.userId },
          data: { status: 'INACTIVE', isOnline: false },
        });
      }
    });

    await authService.logout(employee.userId);
    forceLogoutUser(employee.userId, {
      reason: 'DELETED',
      message: 'Your account has been removed.',
    });

    await logEmployeeActivity(employeeId, 'EMPLOYEE_DELETED', undefined, adminId);
    await auditService.log({
      userId: adminId,
      action: 'EMPLOYEE_DELETED',
      entity: 'Employee',
      entityId: employeeId,
      oldData: { email: employee.user.email, employeeCode: employee.employeeCode },
    });

    return { id: employeeId, deleted: true, employeeCode: employee.employeeCode };
  }

  async resetPassword(adminId: string, employeeId: string) {
    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, deletedAt: null },
      include: { user: true },
    });
    if (!employee) throw AppError.notFound('Employee not found');

    const temporaryPassword = generatePassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, SALT_ROUNDS);

    await prisma.user.update({
      where: { id: employee.userId },
      data: { passwordHash, mustChangePassword: true },
    });

    await authService.logout(employee.userId);
    forceLogoutUser(employee.userId, {
      reason: 'PASSWORD_RESET',
      message: 'Your password was reset by an administrator. Please sign in again.',
    });

    const mail =
      employee.role === UserRole.LEAD_EXECUTIVE
        ? await emailService.sendLeadExecutiveCredentials(
            employee.user.email,
            temporaryPassword,
            employee.user.firstName,
          )
        : await emailService.sendSalesCredentials(
            employee.user.email,
            temporaryPassword,
            employee.user.firstName,
          );

    await logEmployeeActivity(employeeId, 'EMPLOYEE_PASSWORD_RESET', undefined, adminId);
    await auditService.log({
      userId: adminId,
      action: 'EMPLOYEE_PASSWORD_RESET',
      entity: 'Employee',
      entityId: employeeId,
      newData: { email: employee.user.email },
    });

    return {
      id: employeeId,
      email: employee.user.email,
      access: {
        loginUrl: config.urls.superAdmin,
        email: employee.user.email,
        emailSent: Boolean(mail.sent),
        emailStubbed: Boolean(mail.stub),
      },
    };
  }

  async getPerformance(employeeId: string, days = 30) {
    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, deletedAt: null },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            lastLoginAt: true,
          },
        },
      },
    });
    if (!employee) throw AppError.notFound('Employee not found');

    const since = new Date();
    since.setDate(since.getDate() - days);
    const from = since.toISOString().slice(0, 10);
    const { attendanceService } = await import('./attendance.service');
    const report = await attendanceService.employeeReportMetrics(employeeId, { from });

    let sales = null;
    let concierge = null;

    if (employee.role === UserRole.SALES_EXECUTIVE) {
      const [assigned, contacted, onboarded, pending, rejected] = await Promise.all([
        prisma.business.count({ where: { onboardedById: employee.userId, deletedAt: null } }),
        prisma.business.count({
          where: {
            onboardedById: employee.userId,
            deletedAt: null,
            status: { in: ['APPROVED', 'REJECTED', 'CHANGES_REQUESTED', 'SUSPENDED'] },
          },
        }),
        prisma.business.count({
          where: { onboardedById: employee.userId, status: 'APPROVED', deletedAt: null },
        }),
        prisma.business.count({
          where: {
            onboardedById: employee.userId,
            status: 'PENDING_VERIFICATION',
            deletedAt: null,
          },
        }),
        prisma.business.count({
          where: { onboardedById: employee.userId, status: 'REJECTED', deletedAt: null },
        }),
      ]);
      sales = {
        venuesAssigned: assigned,
        venuesContacted: contacted,
        venuesOnboarded: onboarded,
        pendingOnboarding: pending,
        rejectedVenues: rejected,
        // backward-compat aliases
        onboarded,
        pending,
        approved: onboarded,
        rejected,
      };
    } else if (employee.role === UserRole.LEAD_EXECUTIVE) {
      const summaries = await conciergeAnalyticsService.getExecutivePerformanceSummaries(
        [employee.userId],
        days,
      );
      const base = summaries[employee.userId] || {
        open: 0,
        won: 0,
        lost: 0,
        conversionRate: 0,
        revenue: 0,
      };
      const [assigned, contacted, active] = await Promise.all([
        prisma.conciergeLead.count({
          where: { currentAssigneeId: employee.userId, deletedAt: null },
        }),
        prisma.conciergeLead.count({
          where: {
            currentAssigneeId: employee.userId,
            deletedAt: null,
            status: { notIn: ['NEW'] },
          },
        }),
        prisma.conciergeLead.count({
          where: {
            currentAssigneeId: employee.userId,
            deletedAt: null,
            status: {
              in: [
                'ASSIGNED',
                'CONTACTED',
                'CUSTOMER_INTERESTED',
                'VENUE_SHORTLISTED',
                'NEGOTIATION',
                'WAITING_FOR_CUSTOMER',
              ],
            },
          },
        }),
      ]);
      concierge = {
        assignedLeads: assigned,
        contactedLeads: contacted,
        activeLeads: active,
        bookingsConfirmed: base.won,
        lostLeads: base.lost,
        conversionRate: base.conversionRate,
        revenueGenerated: base.revenue,
        // backward-compat
        open: base.open,
        won: base.won,
        lost: base.lost,
        revenue: base.revenue,
      };
    }

    return {
      role: employee.role,
      employee: {
        id: employee.id,
        employeeCode: employee.employeeCode,
        joiningDate: employee.joiningDate,
        status: employee.status,
        user: employee.user,
      },
      report,
      sales,
      concierge,
    };
  }

  async listActivities(employeeId: string, limit = 50) {
    await this.ensureExists(employeeId);
    return prisma.employeeActivity.findMany({
      where: { employeeId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 200),
      include: {
        actor: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });
  }

  async listLoginHistory(employeeId: string, limit = 50) {
    const employee = await this.ensureExists(employeeId);
    return prisma.loginHistory.findMany({
      where: { userId: employee.userId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 200),
    });
  }

  async exportEmployeesCsv(filters: EmployeeListFilters = {}) {
    const rows = await this.list(filters);
    const header = [
      'employeeCode',
      'firstName',
      'lastName',
      'email',
      'phone',
      'role',
      'status',
      'joiningDate',
      'isCheckedIn',
      'lastLoginAt',
    ];
    const lines = [header.join(',')];
    for (const row of rows) {
      lines.push(
        [
          csvEscape(row.employeeCode),
          csvEscape(row.user.firstName),
          csvEscape(row.user.lastName),
          csvEscape(row.user.email),
          csvEscape(row.user.phone || ''),
          csvEscape(row.role),
          csvEscape(row.status),
          csvEscape(row.joiningDate.toISOString()),
          row.isCheckedIn ? 'yes' : 'no',
          csvEscape(row.user.lastLoginAt?.toISOString() || ''),
        ].join(','),
      );
    }
    return lines.join('\n');
  }

  private async ensureExists(employeeId: string) {
    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, deletedAt: null },
    });
    if (!employee) throw AppError.notFound('Employee not found');
    return employee;
  }
}

function csvEscape(value: string) {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export const employeeService = new EmployeeService();
