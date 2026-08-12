import { Request, Response, NextFunction } from 'express';
import { prisma } from '@venue-manager/database';

export function auditLog(action: string, entity: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const originalJson = res.json.bind(res);

    res.json = function (body: unknown) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const entityId = req.params.id || (body as { data?: { id?: string } })?.data?.id;
        prisma.auditLog
          .create({
            data: {
              userId: req.user?.id,
              action,
              entity,
              entityId,
              newData: req.method !== 'GET' ? (req.body as object) : undefined,
              ipAddress: req.ip,
              userAgent: req.headers['user-agent'],
            },
          })
          .catch(() => {});
      }
      return originalJson(body);
    };

    next();
  };
}
