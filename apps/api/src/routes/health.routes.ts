import { Router, Request, Response } from 'express';
import fs from 'fs';
import { prisma } from '@venue-manager/database';
import { asyncHandler } from '../middleware/error.middleware';
import { pingRedis, isRedisReady } from '../lib/redis';
import { getQueueStats } from '../jobs/queues';
import { config } from '../config';
import { getWhatsAppProvider } from '../modules/notifications';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req: Request, res: Response) => {
    const checks: {
      database: boolean;
      redis: boolean;
      jobs: Awaited<ReturnType<typeof getQueueStats>> | null;
      whatsapp: ReturnType<ReturnType<typeof getWhatsAppProvider>['getStatus']> | null;
      timestamp: string;
      uptime: number;
      memory: NodeJS.MemoryUsage;
      version: string;
      env: string;
    } = {
      database: false,
      redis: false,
      jobs: null,
      whatsapp: null,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: process.env.npm_package_version || '1.0.0',
      env: process.env.NODE_ENV || 'development',
    };

    try {
      await prisma.$queryRaw`SELECT 1`;
      checks.database = true;
    } catch {
      checks.database = false;
    }

    checks.redis = (await pingRedis()) || isRedisReady();
    try {
      checks.jobs = await getQueueStats();
    } catch {
      checks.jobs = null;
    }

    if (config.notifications.enabled) {
      try {
        checks.whatsapp = getWhatsAppProvider().getStatus();
      } catch {
        checks.whatsapp = null;
      }
    }

    const healthy = checks.database;
    // Redis is preferred but not required for API liveness in development
    const status = healthy ? 200 : 503;
    res.status(status).json({ success: healthy, data: checks });
  }),
);

/** Dev helper — WhatsApp link status without auth. */
router.get(
  '/whatsapp',
  asyncHandler(async (_req: Request, res: Response) => {
    if (!config.notifications.enabled) {
      res.json({
        success: true,
        data: { enabled: false, message: 'NOTIFICATION_ENABLED=false' },
      });
      return;
    }

    const status = getWhatsAppProvider().getStatus();
    res.json({
      success: true,
      data: {
        enabled: true,
        ...status,
        qrUrl:
          status.status === 'qr'
            ? 'http://localhost:4000/api/v1/health/whatsapp/qr.png'
            : null,
        hint:
          status.status === 'qr'
            ? 'Open qrUrl in your browser and scan with WhatsApp → Linked Devices.'
            : status.status === 'connected'
              ? 'Already linked — no QR needed.'
              : 'Wait a few seconds for QR, or restart API and select @venue-manager/api in the Turbo terminal.',
      },
    });
  }),
);

/** Serves the current QR PNG directly (dev convenience). */
router.get(
  '/whatsapp/qr.png',
  asyncHandler(async (_req: Request, res: Response) => {
    if (!config.notifications.enabled) {
      res.status(404).json({ success: false, error: { message: 'Notifications disabled' } });
      return;
    }
    const status = getWhatsAppProvider().getStatus();
    if (!status.qrImagePath || !fs.existsSync(status.qrImagePath)) {
      res.status(404).json({
        success: false,
        error: {
          message: `No QR yet (status=${status.status}). ${status.lastError || 'Wait a few seconds and refresh.'}`,
        },
      });
      return;
    }
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'no-store');
    fs.createReadStream(status.qrImagePath).pipe(res);
  }),
);

export default router;
