import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole, JwtPayload, Permission, ROLE_PERMISSIONS } from '@venue-manager/types';
import { config } from '../config';
import { AppError } from '../lib/errors';
import { prisma } from '@venue-manager/database';

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload & { id: string };
    }
  }
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw AppError.unauthorized('No token provided');
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;

    const user = await prisma.user.findFirst({
      where: { id: decoded.sub, deletedAt: null, status: 'ACTIVE' },
      select: { id: true, email: true, role: true, status: true, mustChangePassword: true },
    });

    if (!user) throw AppError.unauthorized('User not found or inactive');

    req.user = {
      ...decoded,
      id: user.id,
      permissions: ROLE_PERMISSIONS[user.role as UserRole] || [],
    };

    // Block app usage until a provisioned temp password is replaced.
    if (user.mustChangePassword) {
      const path = (req.originalUrl || req.url || '').split('?')[0] || '';
      const isAllowed =
        path.endsWith('/auth/change-password') ||
        path.endsWith('/auth/logout') ||
        path.endsWith('/auth/me') ||
        path.endsWith('/auth/profile');
      if (!isAllowed) {
        throw AppError.mustChangePassword();
      }
    }

    next();
  } catch (error) {
    if (error instanceof AppError) return next(error);
    if (error instanceof jwt.JsonWebTokenError) {
      return next(AppError.unauthorized('Invalid token'));
    }
    if (error instanceof jwt.TokenExpiredError) {
      return next(AppError.unauthorized('Token expired'));
    }
    next(error);
  }
}

export function optionalAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return next();

  authenticate(req, res, (err?: unknown) => {
    // Invalid/expired access tokens are ignored for optional routes
    if (err) return next();
    next();
  });
}

export function authorize(...permissions: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(AppError.unauthorized());

    const hasPermission = permissions.some((p) =>
      req.user!.permissions.includes(p),
    );

    if (!hasPermission) {
      return next(AppError.forbidden('Insufficient permissions'));
    }

    next();
  };
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(AppError.unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(AppError.forbidden('Insufficient role'));
    }
    next();
  };
}
