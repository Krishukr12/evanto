import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { UserRole, UserStatus } from '@venue-manager/database';
import { prisma } from '@venue-manager/database';
import { config } from '../config';
import { AppError } from '../lib/errors';
import { forceLogoutUser } from '../lib/socket';
import { auditService } from './audit.service';
import { authService } from './auth.service';
import { emailService } from './email.service';
import {
  createEmployeeShell,
  logEmployeeActivity,
  syncEmployeeStatus,
} from './employee.service';

const SALT_ROUNDS = 12;

function generatePassword(): string {
  return crypto.randomBytes(6).toString('base64url') + 'A1';
}

function sanitizeUser<T extends { passwordHash?: string | null }>(user: T) {
  const { passwordHash: _passwordHash, ...rest } = user;
  return rest;
}

function parseJoiningDate(value?: string | null): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw AppError.badRequest('Invalid joining date');
  return d;
}

export class SalesExecutiveService {
  async create(
    adminId: string,
    data: {
      email: string;
      password?: string;
      firstName: string;
      lastName: string;
      phone: string;
      assignedArea?: string;
      assignedCity?: string;
      joiningDate?: string;
      avatar?: string;
      notes?: string;
    },
  ) {
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: data.email }, { phone: data.phone }], deletedAt: null },
    });
    if (existing) throw AppError.conflict('Email or phone already registered');

    const temporaryPassword = data.password?.trim() || generatePassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, SALT_ROUNDS);
    const joiningDate = parseJoiningDate(data.joiningDate);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: data.email.toLowerCase().trim(),
          passwordHash,
          firstName: data.firstName.trim(),
          lastName: data.lastName.trim(),
          phone: data.phone.trim(),
          avatar: data.avatar,
          role: UserRole.SALES_EXECUTIVE,
          status: 'ACTIVE',
          emailVerified: true,
          phoneVerified: true,
          mustChangePassword: true,
        },
      });

      await tx.salesExecutiveProfile.create({
        data: {
          userId: created.id,
          assignedArea: data.assignedArea?.trim() || undefined,
          assignedCity: data.assignedCity?.trim() || undefined,
          joiningDate: joiningDate ?? undefined,
          notes: data.notes?.trim() || undefined,
          status: 'ACTIVE',
        },
      });

      await createEmployeeShell(tx, {
        userId: created.id,
        role: UserRole.SALES_EXECUTIVE,
        joiningDate,
      });

      return created;
    });

    const mail = await emailService.sendSalesCredentials(
      user.email,
      temporaryPassword,
      user.firstName,
    );

    const employee = await prisma.employee.findUnique({ where: { userId: user.id } });
    if (employee) {
      await logEmployeeActivity(employee.id, 'EMPLOYEE_CREATED', { role: 'SALES_EXECUTIVE' }, adminId);
    }

    await auditService.log({
      userId: adminId,
      action: 'SALES_EXECUTIVE_CREATED',
      entity: 'User',
      entityId: user.id,
      newData: {
        email: user.email,
        assignedCity: data.assignedCity,
        employeeCode: employee?.employeeCode,
      },
    });

    const full = await prisma.user.findUnique({
      where: { id: user.id },
      include: { salesExecutiveProfile: true, employee: true },
    });

    return {
      ...sanitizeUser(full!),
      access: {
        loginUrl: config.urls.superAdmin,
        email: user.email,
        emailSent: Boolean(mail.sent),
        emailStubbed: Boolean(mail.stub),
      },
    };
  }

  async list() {
    const rows = await prisma.user.findMany({
      where: { role: UserRole.SALES_EXECUTIVE, deletedAt: null },
      include: {
        salesExecutiveProfile: true,
        employee: {
          include: {
            attendanceSessions: {
              where: { checkOutAt: null },
              orderBy: { checkInAt: 'desc' },
              take: 1,
            },
          },
        },
        _count: {
          select: { onboardedBusinesses: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => {
      const checkedIn = (row.employee?.attendanceSessions?.length ?? 0) > 0;
      const { attendanceSessions: _open, ...employeeRest } = row.employee ?? ({} as never);
      const employee = row.employee
        ? { ...employeeRest, isCheckedIn: checkedIn }
        : null;
      return {
        ...sanitizeUser({ ...row, employee }),
        isCheckedIn: checkedIn,
        isOnline: checkedIn,
      };
    });
  }

  async setStatus(adminId: string, userId: string, status: UserStatus) {
    if (!['ACTIVE', 'SUSPENDED', 'INACTIVE'].includes(status)) {
      throw AppError.badRequest('Invalid status');
    }

    const user = await prisma.user.findFirst({
      where: { id: userId, role: UserRole.SALES_EXECUTIVE, deletedAt: null },
      include: { salesExecutiveProfile: true, employee: true },
    });
    if (!user) throw AppError.notFound('Sales executive not found');

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.user.update({
        where: { id: userId },
        data: { status },
      });
      if (user.salesExecutiveProfile) {
        await tx.salesExecutiveProfile.update({
          where: { userId },
          data: { status },
        });
      }
      await syncEmployeeStatus(tx, userId, status);
      return next;
    });

    if (user.employee) {
      await logEmployeeActivity(
        user.employee.id,
        status === 'ACTIVE' ? 'EMPLOYEE_REACTIVATED' : 'EMPLOYEE_STATUS_CHANGED',
        { status },
        adminId,
      );
    }

    await auditService.log({
      userId: adminId,
      action: status === 'ACTIVE' ? 'SALES_EXECUTIVE_REACTIVATED' : 'SALES_EXECUTIVE_SUSPENDED',
      entity: 'User',
      entityId: userId,
      oldData: { status: user.status },
      newData: { status },
    });

    if (status !== 'ACTIVE') {
      await authService.logout(userId);
      forceLogoutUser(userId, {
        reason: status,
        message:
          status === 'SUSPENDED'
            ? 'Your account has been suspended. Contact your administrator.'
            : 'Your account is no longer active.',
      });
    }

    const full = await prisma.user.findUnique({
      where: { id: updated.id },
      include: {
        salesExecutiveProfile: true,
        employee: true,
        _count: { select: { onboardedBusinesses: true } },
      },
    });
    return sanitizeUser(full!);
  }

  async getDashboard(salesId: string) {
    const [onboarded, pending, approved, rejected] = await Promise.all([
      prisma.business.count({ where: { onboardedById: salesId, deletedAt: null } }),
      prisma.business.count({
        where: { onboardedById: salesId, status: 'PENDING_VERIFICATION', deletedAt: null },
      }),
      prisma.business.count({
        where: { onboardedById: salesId, status: 'APPROVED', deletedAt: null },
      }),
      prisma.business.count({
        where: { onboardedById: salesId, status: 'REJECTED', deletedAt: null },
      }),
    ]);

    const recent = await prisma.business.findMany({
      where: { onboardedById: salesId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { images: { where: { isPrimary: true }, take: 1 } },
    });

    return { onboarded, pending, approved, rejected, recent };
  }

  async resetPassword(adminId: string, userId: string) {
    const user = await prisma.user.findFirst({
      where: { id: userId, role: UserRole.SALES_EXECUTIVE, deletedAt: null },
      include: { employee: true },
    });
    if (!user) throw AppError.notFound('Sales executive not found');

    const temporaryPassword = generatePassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, SALT_ROUNDS);

    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash, mustChangePassword: true },
    });

    await authService.logout(userId);
    forceLogoutUser(userId, {
      reason: 'PASSWORD_RESET',
      message: 'Your password was reset by an administrator. Please sign in again.',
    });

    const mail = await emailService.sendSalesCredentials(
      user.email,
      temporaryPassword,
      user.firstName,
    );

    if (user.employee) {
      await logEmployeeActivity(user.employee.id, 'EMPLOYEE_PASSWORD_RESET', undefined, adminId);
    }

    await auditService.log({
      userId: adminId,
      action: 'SALES_EXECUTIVE_PASSWORD_RESET',
      entity: 'User',
      entityId: userId,
      newData: { email: user.email },
    });

    return {
      id: userId,
      email: user.email,
      access: {
        loginUrl: config.urls.superAdmin,
        email: user.email,
        emailSent: Boolean(mail.sent),
        emailStubbed: Boolean(mail.stub),
      },
    };
  }
}

export const salesExecutiveService = new SalesExecutiveService();
