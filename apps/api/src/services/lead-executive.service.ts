import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Prisma, UserRole, UserStatus, prisma, softDeleteData } from '@venue-manager/database';
import { config } from '../config';
import { AppError } from '../lib/errors';
import { forceLogoutUser } from '../lib/socket';
import { auditService } from './audit.service';
import { authService } from './auth.service';
import { emailService } from './email.service';
import { conciergeAnalyticsService } from './concierge-analytics.service';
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

function parseJoiningDate(value?: string | null): Date | undefined | null {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw AppError.badRequest('Invalid joining date');
  return d;
}

export type LeadExecutiveCreateInput = {
  email: string;
  password?: string;
  firstName: string;
  lastName: string;
  phone: string;
  department?: string;
  joiningDate?: string;
  city?: string;
  state?: string;
  languagesKnown?: string[];
  shiftTiming?: string;
  notes?: string;
  teamId?: string;
  managerId?: string;
  avatar?: string;
};

export type LeadExecutiveUpdateInput = {
  firstName?: string;
  lastName?: string;
  phone?: string;
  department?: string | null;
  joiningDate?: string | null;
  city?: string | null;
  state?: string | null;
  languagesKnown?: string[] | null;
  shiftTiming?: string | null;
  notes?: string | null;
  teamId?: string | null;
  managerId?: string | null;
  avatar?: string | null;
};

const profileInclude = {
  leadExecutiveProfile: {
    include: {
      team: true,
      manager: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
    },
  },
  employee: {
    include: {
      attendanceSessions: {
        where: { checkOutAt: null },
        orderBy: { checkInAt: 'desc' as const },
        take: 1,
      },
    },
  },
} as const;

export class LeadExecutiveService {
  async create(adminId: string, data: LeadExecutiveCreateInput) {
    const email = data.email.toLowerCase().trim();
    const phone = data.phone.trim();

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { phone }], deletedAt: null },
    });
    if (existing) throw AppError.conflict('Email or phone already registered');

    if (data.managerId) {
      const manager = await prisma.user.findFirst({
        where: {
          id: data.managerId,
          role: { in: [UserRole.LEAD_EXECUTIVE, UserRole.SUPER_ADMIN] },
          deletedAt: null,
        },
      });
      if (!manager) throw AppError.badRequest('Manager not found');
    }

    if (data.teamId) {
      const team = await prisma.leadExecutiveTeam.findUnique({ where: { id: data.teamId } });
      if (!team) throw AppError.badRequest('Team not found');
    }

    const temporaryPassword = data.password?.trim() || generatePassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, SALT_ROUNDS);
    const joiningDate = parseJoiningDate(data.joiningDate);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          passwordHash,
          firstName: data.firstName.trim(),
          lastName: data.lastName.trim(),
          phone,
          avatar: data.avatar,
          role: UserRole.LEAD_EXECUTIVE,
          status: 'ACTIVE',
          emailVerified: true,
          phoneVerified: true,
          mustChangePassword: true,
        },
      });

      await tx.leadExecutiveProfile.create({
        data: {
          userId: created.id,
          department: data.department?.trim() || undefined,
          joiningDate: joiningDate instanceof Date ? joiningDate : undefined,
          city: data.city?.trim() || undefined,
          state: data.state?.trim() || undefined,
          languagesKnown:
            data.languagesKnown !== undefined
              ? (data.languagesKnown as Prisma.InputJsonValue)
              : undefined,
          shiftTiming: data.shiftTiming?.trim() || undefined,
          notes: data.notes?.trim() || undefined,
          teamId: data.teamId || undefined,
          managerId: data.managerId || undefined,
          status: 'ACTIVE',
        },
      });

      await createEmployeeShell(tx, {
        userId: created.id,
        role: UserRole.LEAD_EXECUTIVE,
        joiningDate: joiningDate instanceof Date ? joiningDate : undefined,
      });

      return created;
    });

    const mail = await emailService.sendLeadExecutiveCredentials(
      user.email,
      temporaryPassword,
      user.firstName,
    );

    const employee = await prisma.employee.findUnique({ where: { userId: user.id } });
    if (employee) {
      await logEmployeeActivity(employee.id, 'EMPLOYEE_CREATED', { role: 'LEAD_EXECUTIVE' }, adminId);
    }

    await auditService.log({
      userId: adminId,
      action: 'LEAD_EXECUTIVE_CREATED',
      entity: 'User',
      entityId: user.id,
      newData: {
        email: user.email,
        city: data.city,
        employeeCode: employee?.employeeCode,
      },
    });

    const full = await prisma.user.findUnique({
      where: { id: user.id },
      include: profileInclude,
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
      where: { role: UserRole.LEAD_EXECUTIVE, deletedAt: null },
      include: {
        ...profileInclude,
        _count: {
          select: { conciergeLeadsAssigned: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    const performance = await conciergeAnalyticsService.getExecutivePerformanceSummaries(
      rows.map((r) => r.id),
      30,
    );
    return rows.map((row) => {
      const checkedIn = (row.employee?.attendanceSessions?.length ?? 0) > 0;
      const { attendanceSessions: _open, ...employeeRest } = row.employee ?? ({} as never);
      const employee = row.employee
        ? { ...employeeRest, isCheckedIn: checkedIn }
        : null;
      const profile = row.leadExecutiveProfile
        ? { ...row.leadExecutiveProfile, isOnline: checkedIn }
        : null;
      return {
        ...sanitizeUser({
          ...row,
          employee,
          leadExecutiveProfile: profile,
        }),
        isCheckedIn: checkedIn,
        performance: performance[row.id] || {
          open: 0,
          won: 0,
          lost: 0,
          conversionRate: 0,
          revenue: 0,
        },
      };
    });
  }

  async getById(userId: string) {
    const user = await prisma.user.findFirst({
      where: { id: userId, role: UserRole.LEAD_EXECUTIVE, deletedAt: null },
      include: {
        ...profileInclude,
        _count: {
          select: { conciergeLeadsAssigned: true },
        },
      },
    });
    if (!user) throw AppError.notFound('Lead executive not found');
    const checkedIn = (user.employee?.attendanceSessions?.length ?? 0) > 0;
    const { attendanceSessions: _open, ...employeeRest } = user.employee ?? ({} as never);
    const employee = user.employee
      ? { ...employeeRest, isCheckedIn: checkedIn }
      : null;
    const profile = user.leadExecutiveProfile
      ? { ...user.leadExecutiveProfile, isOnline: checkedIn }
      : null;
    return {
      ...sanitizeUser({
        ...user,
        employee,
        leadExecutiveProfile: profile,
      }),
      isCheckedIn: checkedIn,
    };
  }

  async getMe(userId: string) {
    return this.getById(userId);
  }

  async update(adminId: string, userId: string, data: LeadExecutiveUpdateInput) {
    const user = await prisma.user.findFirst({
      where: { id: userId, role: UserRole.LEAD_EXECUTIVE, deletedAt: null },
      include: { leadExecutiveProfile: true, employee: true },
    });
    if (!user || !user.leadExecutiveProfile) {
      throw AppError.notFound('Lead executive not found');
    }

    if (data.phone) {
      const phoneTaken = await prisma.user.findFirst({
        where: { phone: data.phone.trim(), deletedAt: null, NOT: { id: userId } },
      });
      if (phoneTaken) throw AppError.conflict('Phone already registered');
    }

    if (data.managerId) {
      if (data.managerId === userId) throw AppError.badRequest('Cannot assign self as manager');
      const manager = await prisma.user.findFirst({
        where: {
          id: data.managerId,
          role: { in: [UserRole.LEAD_EXECUTIVE, UserRole.SUPER_ADMIN] },
          deletedAt: null,
        },
      });
      if (!manager) throw AppError.badRequest('Manager not found');
    }

    if (data.teamId) {
      const team = await prisma.leadExecutiveTeam.findUnique({ where: { id: data.teamId } });
      if (!team) throw AppError.badRequest('Team not found');
    }

    const joiningDate = parseJoiningDate(data.joiningDate);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          ...(data.firstName !== undefined ? { firstName: data.firstName.trim() } : {}),
          ...(data.lastName !== undefined ? { lastName: data.lastName.trim() } : {}),
          ...(data.phone !== undefined ? { phone: data.phone.trim() } : {}),
          ...(data.avatar !== undefined ? { avatar: data.avatar } : {}),
        },
      });

      await tx.leadExecutiveProfile.update({
        where: { userId },
        data: {
          ...(data.department !== undefined
            ? { department: data.department?.trim() || null }
            : {}),
          ...(joiningDate !== undefined ? { joiningDate: joiningDate ?? undefined } : {}),
          ...(data.city !== undefined ? { city: data.city?.trim() || null } : {}),
          ...(data.state !== undefined ? { state: data.state?.trim() || null } : {}),
          ...(data.languagesKnown !== undefined
            ? {
                languagesKnown:
                  data.languagesKnown === null
                    ? Prisma.JsonNull
                    : (data.languagesKnown as Prisma.InputJsonValue),
              }
            : {}),
          ...(data.shiftTiming !== undefined
            ? { shiftTiming: data.shiftTiming?.trim() || null }
            : {}),
          ...(data.notes !== undefined ? { notes: data.notes?.trim() || null } : {}),
          ...(data.teamId !== undefined ? { teamId: data.teamId } : {}),
          ...(data.managerId !== undefined ? { managerId: data.managerId } : {}),
        },
      });

      if (joiningDate instanceof Date) {
        await tx.employee.updateMany({
          where: { userId, deletedAt: null },
          data: { joiningDate },
        });
      }

      return tx.user.findUniqueOrThrow({
        where: { id: userId },
        include: {
          ...profileInclude,
          _count: { select: { conciergeLeadsAssigned: true } },
        },
      });
    });

    if (user.employee) {
      await logEmployeeActivity(user.employee.id, 'PROFILE_UPDATED', data as never, adminId);
    }

    await auditService.log({
      userId: adminId,
      action: 'LEAD_EXECUTIVE_UPDATED',
      entity: 'User',
      entityId: userId,
      newData: data,
    });

    return sanitizeUser(updated);
  }

  async setStatus(adminId: string, userId: string, status: UserStatus) {
    if (!['ACTIVE', 'SUSPENDED', 'INACTIVE'].includes(status)) {
      throw AppError.badRequest('Invalid status');
    }

    const user = await prisma.user.findFirst({
      where: { id: userId, role: UserRole.LEAD_EXECUTIVE, deletedAt: null },
      include: { leadExecutiveProfile: true, employee: true },
    });
    if (!user) throw AppError.notFound('Lead executive not found');

    const updated = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { status },
      });
      if (user.leadExecutiveProfile) {
        await tx.leadExecutiveProfile.update({
          where: { userId },
          data: { status, ...(status !== 'ACTIVE' ? { isOnline: false } : {}) },
        });
      }
      await syncEmployeeStatus(tx, userId, status);
      return tx.user.findUniqueOrThrow({
        where: { id: userId },
        include: {
          ...profileInclude,
          _count: { select: { conciergeLeadsAssigned: true } },
        },
      });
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
      action: status === 'ACTIVE' ? 'LEAD_EXECUTIVE_REACTIVATED' : 'LEAD_EXECUTIVE_STATUS_CHANGED',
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

    return sanitizeUser(updated);
  }

  async softDelete(adminId: string, userId: string) {
    const user = await prisma.user.findFirst({
      where: { id: userId, role: UserRole.LEAD_EXECUTIVE, deletedAt: null },
      include: { leadExecutiveProfile: true, employee: true },
    });
    if (!user) throw AppError.notFound('Lead executive not found');

    const deletedAt = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          ...softDeleteData(),
          status: 'INACTIVE',
          email: `deleted.${userId}.${user.email}`,
          phone: user.phone ? `deleted.${userId}.${user.phone}` : null,
        },
      });
      if (user.leadExecutiveProfile) {
        await tx.leadExecutiveProfile.update({
          where: { userId },
          data: {
            status: 'INACTIVE',
            isOnline: false,
          },
        });
      }
      await syncEmployeeStatus(tx, userId, 'INACTIVE', { deletedAt });
    });

    await authService.logout(userId);
    forceLogoutUser(userId, {
      reason: 'DELETED',
      message: 'Your account has been removed.',
    });

    if (user.employee) {
      await logEmployeeActivity(user.employee.id, 'EMPLOYEE_DELETED', undefined, adminId);
    }

    await auditService.log({
      userId: adminId,
      action: 'LEAD_EXECUTIVE_DELETED',
      entity: 'User',
      entityId: userId,
      oldData: { email: user.email, status: user.status, employeeCode: user.employee?.employeeCode },
    });

    return { id: userId, deleted: true };
  }

  async resetPassword(adminId: string, userId: string) {
    const user = await prisma.user.findFirst({
      where: { id: userId, role: UserRole.LEAD_EXECUTIVE, deletedAt: null },
      include: { employee: true },
    });
    if (!user) throw AppError.notFound('Lead executive not found');

    const temporaryPassword = generatePassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, SALT_ROUNDS);

    await prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        mustChangePassword: true,
      },
    });

    await authService.logout(userId);
    forceLogoutUser(userId, {
      reason: 'PASSWORD_RESET',
      message: 'Your password was reset by an administrator. Please sign in again.',
    });

    const mail = await emailService.sendLeadExecutiveCredentials(
      user.email,
      temporaryPassword,
      user.firstName,
    );

    if (user.employee) {
      await logEmployeeActivity(user.employee.id, 'EMPLOYEE_PASSWORD_RESET', undefined, adminId);
    }

    await auditService.log({
      userId: adminId,
      action: 'LEAD_EXECUTIVE_PASSWORD_RESET',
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

export const leadExecutiveService = new LeadExecutiveService();
