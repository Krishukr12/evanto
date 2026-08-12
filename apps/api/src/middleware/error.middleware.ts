import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError, handlePrismaError } from '../lib/errors';
import { logger } from '../lib/logger';

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof ZodError) {
    const details: Record<string, string[]> = {};
    err.errors.forEach((e) => {
      const path = e.path.join('.');
      if (!details[path]) details[path] = [];
      details[path].push(e.message);
    });
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details,
    });
  }

  const appErr = err instanceof AppError ? err : handlePrismaError(err);
  if (appErr.statusCode < 500) {
    return res.status(appErr.statusCode).json({
      success: false,
      error: appErr.message,
      code: appErr.code,
      details: appErr.details,
      ...(appErr.meta ? { meta: appErr.meta } : {}),
    });
  }

  logger.error('Unhandled error:', err);
  return res.status(500).json({
    success: false,
    error: 'Internal server error',
    code: 'INTERNAL_ERROR',
  });
}

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({
    success: false,
    error: 'Route not found',
    code: 'NOT_FOUND',
  });
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
