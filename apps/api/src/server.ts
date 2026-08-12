import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { createServer } from 'http';
import path from 'path';
import fs from 'fs';
import { config } from './config';
import { logger } from './lib/logger';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { globalRateLimiter } from './middleware/rate-limit.middleware';
import routes from './routes';
import { initSocket } from './lib/socket';
import { isCloudinaryConfigured } from './services/upload.service';
import { getRedis, closeRedis } from './lib/redis';
import { startWorkers, stopWorkers } from './jobs/queues';
import { startSaasLifecycleCron, stopSaasLifecycleCron } from './jobs/saas-cron';
import {
  startConciergeFollowUpCron,
  stopConciergeFollowUpCron,
} from './jobs/concierge-cron';
import { startAttendanceCron, stopAttendanceCron } from './jobs/attendance-cron';
import {
  initWhatsAppProvider,
  shutdownWhatsAppProvider,
  startLeadSlaCron,
  stopLeadSlaCron,
} from './modules/notifications';

function assertProductionSecrets() {
  if (config.env !== 'production') return;
  const weak = ['dev-secret-change-in-production', 'dev-refresh-secret', 'change-me'];
  if (
    !process.env.JWT_SECRET ||
    weak.some((w) => process.env.JWT_SECRET!.includes(w)) ||
    !process.env.JWT_REFRESH_SECRET ||
    weak.some((w) => process.env.JWT_REFRESH_SECRET!.includes(w))
  ) {
    logger.error('Fatal: weak or missing JWT secrets in production');
    process.exit(1);
  }
}

assertProductionSecrets();

const app: Express = express();
const httpServer = createServer(app);

// Security
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: config.corsOrigins, credentials: true }));
app.use(compression());
app.use(globalRateLimiter);

// Parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Local upload fallback (dev only when Cloudinary is not configured)
if (!isCloudinaryConfigured()) {
  fs.mkdirSync(config.upload.localDir, { recursive: true });
  app.use(
    config.upload.publicPath,
    express.static(config.upload.localDir, {
      fallthrough: true,
      maxAge: config.env === 'production' ? '7d' : 0,
    }),
  );
}

// Logging
if (config.env !== 'test') {
  app.use(morgan(config.env === 'production' ? 'combined' : 'dev'));
}

// Swagger
const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Evanto API',
      version: '1.0.0',
      description: 'AI-powered Venue Booking & Event Operations Platform API',
    },
    servers: [{ url: `${config.apiUrl}/api/v1` }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
    },
  },
  apis: ['./src/routes/*.ts'],
});

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Routes
app.use('/api/v1', routes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Socket.io
initSocket(httpServer);

// Redis + BullMQ workers
try {
  getRedis();
  startWorkers();
} catch (err) {
  logger.warn(
    `Workers not started: ${err instanceof Error ? err.message : 'Redis unavailable'} — email falls back to inline`,
  );
}

// WhatsApp / Baileys — gated by WHATSAPP_BAILEYS_ENABLED (default: false)
if (config.notifications.whatsappProvider === 'baileys') {
  if (config.notifications.baileysEnabled) {
    logger.info('[WhatsApp] Baileys integration enabled');
  } else {
    logger.info('[WhatsApp] Baileys integration disabled');
  }
}

if (config.notifications.enabled && config.notifications.baileysEnabled) {
  logger.info(
    `WhatsApp notifications enabled (provider=${config.notifications.whatsappProvider}, session=${config.notifications.whatsappSessionPath})`,
  );
  void initWhatsAppProvider()
    .then(() => {
      logger.info('WhatsApp provider init invoked — check /api/v1/health/whatsapp for QR status');
    })
    .catch((err) => {
      logger.warn(
        `WhatsApp provider not started: ${err instanceof Error ? err.message : 'unknown'}`,
      );
      if (err instanceof Error && err.stack) logger.warn(err.stack);
    });
  try {
    startLeadSlaCron();
  } catch (err) {
    logger.warn(
      `Lead SLA cron not started: ${err instanceof Error ? err.message : 'unknown'}`,
    );
  }
} else if (!config.notifications.enabled) {
  logger.info('Outbound notifications disabled (NOTIFICATION_ENABLED=false)');
} else if (!config.notifications.baileysEnabled) {
  logger.info(
    'WhatsApp provider / Lead SLA cron skipped (WHATSAPP_BAILEYS_ENABLED≠true)',
  );
}

// SaaS lifecycle (trial / grace / expiry / renewal invoices) — node-cron, no Redis required
try {
  startSaasLifecycleCron();
} catch (err) {
  logger.warn(
    `SaaS lifecycle cron not started: ${err instanceof Error ? err.message : 'unknown'}`,
  );
}

// Booking Concierge follow-up due / missed sweep
try {
  startConciergeFollowUpCron();
} catch (err) {
  logger.warn(
    `Concierge follow-up cron not started: ${err instanceof Error ? err.message : 'unknown'}`,
  );
}

// Attendance midnight auto clock-out (IST)
try {
  startAttendanceCron();
} catch (err) {
  logger.warn(
    `Attendance cron not started: ${err instanceof Error ? err.message : 'unknown'}`,
  );
}

async function shutdown(signal: string) {
  logger.info(`${signal} received — shutting down gracefully`);
  try {
    stopAttendanceCron();
    stopConciergeFollowUpCron();
    stopSaasLifecycleCron();
    stopLeadSlaCron();
    await shutdownWhatsAppProvider();
    await stopWorkers();
    await closeRedis();
  } catch (err) {
    logger.warn(`Shutdown cleanup error: ${err instanceof Error ? err.message : 'unknown'}`);
  }
  httpServer.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

// Start server
httpServer.listen(config.port, () => {
  logger.info(`🚀 Evanto API running on port ${config.port}`);
  logger.info(`📚 API Docs: ${config.apiUrl}/api/docs`);
  logger.info(`🌍 Environment: ${config.env}`);
  logger.info(`📡 Redis: ${config.redis.url}`);
  logger.info(
    `📎 Uploads: ${isCloudinaryConfigured() ? 'cloudinary' : `local → ${path.relative(process.cwd(), config.upload.localDir)}`}`,
  );
});

export { app, httpServer };
