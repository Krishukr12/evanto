import { Prisma } from '@venue-manager/database';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code?: string;
  public readonly details?: Record<string, string[]>;
  public readonly meta?: Record<string, unknown>;

  constructor(
    message: string,
    statusCode = 500,
    code?: string,
    details?: Record<string, string[]>,
    meta?: Record<string, unknown>,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.meta = meta;
    Object.setPrototypeOf(this, AppError.prototype);
  }

  static badRequest(message: string, details?: Record<string, string[]>) {
    return new AppError(message, 400, 'BAD_REQUEST', details);
  }

  static fileTooLarge(message: string) {
    return new AppError(message, 400, 'FILE_TOO_LARGE');
  }

  static unauthorized(message = 'Unauthorized') {
    return new AppError(message, 401, 'UNAUTHORIZED');
  }

  static forbidden(message = 'Forbidden', meta?: Record<string, unknown>) {
    return new AppError(message, 403, 'FORBIDDEN', undefined, meta);
  }

  static mustChangePassword(message = 'You must change your password before continuing') {
    return new AppError(message, 403, 'MUST_CHANGE_PASSWORD');
  }

  static notFound(message = 'Resource not found') {
    return new AppError(message, 404, 'NOT_FOUND');
  }

  static conflict(message: string, meta?: Record<string, unknown>) {
    return new AppError(message, 409, 'CONFLICT', undefined, meta);
  }

  static tooManyRequests(message = 'Too many requests') {
    return new AppError(message, 429, 'TOO_MANY_REQUESTS');
  }

  /** SaaS plan / feature lock (Phase 3). */
  static featureLocked(message: string, meta?: Record<string, unknown>) {
    return new AppError(message, 403, 'FEATURE_LOCKED', undefined, meta);
  }

  static limitExceeded(message: string, meta?: Record<string, unknown>) {
    return new AppError(message, 403, 'LIMIT_EXCEEDED', undefined, meta);
  }

  static upgradeRequired(message: string, meta?: Record<string, unknown>) {
    return new AppError(message, 403, 'UPGRADE_REQUIRED', undefined, meta);
  }

  static subscriptionRequired(message: string, meta?: Record<string, unknown>) {
    return new AppError(message, 403, 'SUBSCRIPTION_REQUIRED', undefined, meta);
  }

  static subscriptionInactive(message: string, meta?: Record<string, unknown>) {
    return new AppError(message, 403, 'SUBSCRIPTION_INACTIVE', undefined, meta);
  }
}

export function handlePrismaError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  // Interactive transactions sometimes wrap thrown AppErrors; recover status/message.
  if (error instanceof Error) {
    const nested = (error as Error & { cause?: unknown }).cause;
    if (nested instanceof AppError) return nested;
    const anyErr = error as Error & { statusCode?: number; code?: string };
    if (typeof anyErr.statusCode === 'number' && anyErr.statusCode >= 400 && anyErr.statusCode < 600) {
      return new AppError(anyErr.message, anyErr.statusCode, anyErr.code);
    }
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case 'P2002': {
        const target = Array.isArray(error.meta?.target)
          ? (error.meta?.target as string[]).join(', ')
          : String(error.meta?.target || 'field');
        if (target.includes('phone')) {
          return AppError.conflict(
            'This phone number is already registered to another account. Use a different owner phone.',
          );
        }
        if (target.includes('email')) {
          return AppError.conflict(
            'This email is already registered to another account. Use a different owner email.',
          );
        }
        return AppError.conflict(`A record with this value already exists (${target})`);
      }
      case 'P2025':
        return AppError.notFound('Record not found');
      default:
        return new AppError('Database error', 500, error.code);
    }
  }
  if (error instanceof Error) return new AppError(error.message, 500, 'INTERNAL_ERROR');
  return new AppError('An unexpected error occurred');
}
