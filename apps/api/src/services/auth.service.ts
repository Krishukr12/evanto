import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { UserRole, AuthTokens, JwtPayload } from '@venue-manager/types';
import { prisma } from '@venue-manager/database';
import { config } from '../config';
import { AppError } from '../lib/errors';
import { ROLE_PERMISSIONS } from '@venue-manager/types';
import { parseUserAgent } from '../lib/user-agent';
import { logEmployeeActivity } from './employee.service';

const SALT_ROUNDS = 12;

function parseExpiry(expiry: string): number {
  const match = expiry.match(/^(\d+)([smhd])$/);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const [, num, unit] = match;
  const multipliers: Record<string, number> = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return parseInt(num!) * (multipliers[unit!] || 86400000);
}

async function logStaffAuthActivity(
  userId: string,
  action: string,
  meta?: Record<string, unknown>,
) {
  const employee = await prisma.employee.findFirst({
    where: { userId, deletedAt: null },
    select: { id: true },
  });
  if (!employee) return;
  await logEmployeeActivity(employee.id, action, meta as never, userId);
}

export class AuthService {
  async register(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone: string;
  }) {
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: data.email }, { phone: data.phone }], deletedAt: null },
    });
    if (existing) throw AppError.conflict('Email or phone already registered');

    const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);
    // Public registration is always CUSTOMER — owners/vendors/admins are provisioned separately
    const role = UserRole.CUSTOMER;

    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        role,
        status: 'ACTIVE',
        emailVerified: true,
        phoneVerified: true,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        role: true,
        avatar: true,
        status: true,
        createdAt: true,
      },
    });

    const tokens = await this.generateTokens(user.id, user.email, user.role as UserRole);
    return { user, ...tokens };
  }

  async login(email: string, password: string, meta?: { ip?: string; userAgent?: string }) {
    const user = await prisma.user.findFirst({
      where: { email, deletedAt: null },
    });

    if (!user || !user.passwordHash) {
      throw AppError.unauthorized('Invalid email or password');
    }

    if (user.status === 'SUSPENDED') {
      throw AppError.forbidden('Account suspended');
    }
    if (user.status === 'INACTIVE') {
      throw AppError.forbidden('Account is inactive');
    }
    if (user.status === 'PENDING_VERIFICATION') {
      throw AppError.forbidden('Account pending verification');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    const uaMeta = parseUserAgent(meta?.userAgent);
    if (!valid) {
      await prisma.loginHistory.create({
        data: {
          userId: user.id,
          ipAddress: meta?.ip,
          userAgent: meta?.userAgent,
          browser: uaMeta.browser,
          os: uaMeta.os,
          device: uaMeta.device,
          success: false,
        },
      });
      throw AppError.unauthorized('Invalid email or password');
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await prisma.loginHistory.create({
      data: {
        userId: user.id,
        ipAddress: meta?.ip,
        userAgent: meta?.userAgent,
        browser: uaMeta.browser,
        os: uaMeta.os,
        device: uaMeta.device,
        success: true,
      },
    });

    await logStaffAuthActivity(user.id, 'LOGGED_IN', {
      ip: meta?.ip,
      browser: uaMeta.browser,
      os: uaMeta.os,
    });

    const tokens = await this.generateTokens(user.id, user.email, user.role as UserRole);

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
        status: user.status,
        mustChangePassword: user.mustChangePassword,
      },
      ...tokens,
    };
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
    });
    if (!user || !user.passwordHash) {
      throw AppError.unauthorized('Unable to change password');
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw AppError.badRequest('Current password is incorrect');
    }

    if (currentPassword === newPassword) {
      throw AppError.badRequest('New password must be different from the current password');
    }

    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash, mustChangePassword: false },
    });

    await logStaffAuthActivity(userId, 'PASSWORD_CHANGED');

    return { message: 'Password updated successfully' };
  }

  async requestOtp(phone: string) {
    const normalizedPhone = phone.replace(/\D/g, '').slice(-10);
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.otpCode.create({
      data: { phone: normalizedPhone, code, expiresAt },
    });

    // Mock SMS - in production, integrate SMS provider
    if (config.env === 'development') {
      console.log(`[OTP] Phone: ${normalizedPhone}, Code: ${code}`);
    }

    return { message: 'OTP sent successfully', expiresIn: 600 };
  }

  async verifyOtp(phone: string, otp: string) {
    const normalizedPhone = phone.replace(/\D/g, '').slice(-10);
    const { otpProvider } = await import('./otp-provider');
    const staticOk = await otpProvider.verifyOtp(normalizedPhone, otp);
    const devBypass =
      config.env === 'development' && /^\d{4,6}$/.test(otp);

    if (!staticOk && !devBypass) {
      const otpRecord = await prisma.otpCode.findFirst({
        where: {
          phone: normalizedPhone,
          verified: false,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: 'desc' },
      });

      if (!otpRecord) throw AppError.badRequest('Invalid or expired OTP');
      if (otpRecord.attempts >= 5) throw AppError.badRequest('Too many attempts');

      if (otpRecord.code !== otp) {
        await prisma.otpCode.update({
          where: { id: otpRecord.id },
          data: { attempts: { increment: 1 } },
        });
        throw AppError.badRequest('Invalid or expired OTP');
      }

      await prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { verified: true },
      });
    }

    let user = await prisma.user.findFirst({
      where: {
        deletedAt: null,
        role: UserRole.CUSTOMER,
        OR: [{ phone: normalizedPhone }, { phone: { endsWith: normalizedPhone } }],
      },
    });

    if (!user) {
      user = await prisma.user.findFirst({
        where: {
          deletedAt: null,
          OR: [{ phone: normalizedPhone }, { phone: { endsWith: normalizedPhone } }],
        },
      });
    }

    if (!user) {
      user = await prisma.user.create({
        data: {
          email: `${normalizedPhone}@phone.evanto.co.in`,
          phone: normalizedPhone,
          firstName: 'Guest',
          lastName: normalizedPhone.slice(-4),
          role: UserRole.CUSTOMER,
          status: 'ACTIVE',
          phoneVerified: true,
        },
      });
    }

    const tokens = await this.generateTokens(user.id, user.email, user.role as UserRole);

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
      },
      ...tokens,
    };
  }

  async refreshToken(token: string) {
    // Refresh tokens are opaque DB-backed secrets (not JWTs)
    const stored = await prisma.refreshToken.findFirst({
      where: { token, revokedAt: null, expiresAt: { gt: new Date() } },
      include: { user: true },
    });

    if (!stored || stored.user.deletedAt) {
      throw AppError.unauthorized('Invalid refresh token');
    }

    if (stored.user.status !== 'ACTIVE') {
      await prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      });
      throw AppError.forbidden('Account is not active');
    }

    // Rotate: revoke current token, issue a new pair
    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    return this.generateTokens(
      stored.user.id,
      stored.user.email,
      stored.user.role as UserRole,
    );
  }

  async logout(userId?: string, refreshToken?: string) {
    if (refreshToken) {
      await prisma.refreshToken.updateMany({
        where: {
          token: refreshToken,
          revokedAt: null,
          ...(userId ? { userId } : {}),
        },
        data: { revokedAt: new Date() },
      });
    } else if (userId) {
      await prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    if (userId) {
      const openLogin = await prisma.loginHistory.findFirst({
        where: { userId, success: true, logoutAt: null },
        orderBy: { createdAt: 'desc' },
      });
      if (openLogin) {
        await prisma.loginHistory.update({
          where: { id: openLogin.id },
          data: { logoutAt: new Date() },
        });
      }
      await logStaffAuthActivity(userId, 'LOGGED_OUT');
    }

    return { message: 'Logged out successfully' };
  }

  async getProfile(userId: string) {
    const user = await prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        role: true,
        avatar: true,
        status: true,
        emailVerified: true,
        phoneVerified: true,
        mustChangePassword: true,
        lastLoginAt: true,
        createdAt: true,
        vendorProfile: {
          select: { id: true, businessName: true, category: true, status: true },
        },
      },
    });

    if (!user) throw AppError.notFound('User not found');
    return user;
  }

  async createSessionForUser(userId: string) {
    const user = await prisma.user.findFirst({
      where: { id: userId, deletedAt: null, status: 'ACTIVE' },
    });
    if (!user) throw AppError.notFound('User not found');

    const tokens = await this.generateTokens(user.id, user.email, user.role as UserRole);

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        role: user.role,
        avatar: user.avatar,
        mustChangePassword: user.mustChangePassword,
      },
      ...tokens,
    };
  }

  private async generateTokens(
    userId: string,
    email: string,
    role: UserRole,
  ): Promise<AuthTokens> {
    const permissions = ROLE_PERMISSIONS[role] || [];
    const payload: JwtPayload = { sub: userId, email, role, permissions };

    const accessToken = jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn as jwt.SignOptions['expiresIn'],
    });

    const refreshToken = crypto.randomBytes(64).toString('hex');
    const expiresAt = new Date(Date.now() + parseExpiry(config.jwt.refreshExpiresIn));

    await prisma.refreshToken.create({
      data: { token: refreshToken, userId, expiresAt },
    });

    return { accessToken, refreshToken };
  }
}

export const authService = new AuthService();
