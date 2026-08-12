export { NotificationEvent } from './types/notification.types';
export type {
  SendNotificationInput,
  NotificationChannel,
  NotificationPayload,
  NotificationRecipient,
  RenderedNotification,
  ProviderConnectionStatus,
} from './types/notification.types';

export {
  outboundNotificationService,
  NotificationService,
} from './services/NotificationService';

export {
  notifyLeadCreatedWhatsApp,
  notifyLeadAssignedWhatsApp,
  notifyOwnerShortlistWhatsApp,
  notifyBusinessOwnerEnquiryWhatsApp,
  notifyBookingWhatsApp,
  notifyPaymentWhatsApp,
  notifyRecommendationWhatsApp,
} from './services/hooks';

export {
  initWhatsAppProvider,
  shutdownWhatsAppProvider,
  getWhatsAppProvider,
  getWhatsAppStatusWithQr,
  logoutWhatsAppProvider,
  reconnectWhatsAppProvider,
} from './providers';

export {
  startNotificationWorker,
  stopNotificationWorker,
  isNotificationWorkerRunning,
} from './queue/notification.worker';
export { closeNotificationQueue, getNotificationQueueStats, drainFailedNotificationJobs } from './queue/notification.queue';

export {
  startLeadSlaCron,
  stopLeadSlaCron,
  runLeadSlaSweep,
  runLeadSlaTracked,
} from './cron/escalation.cron';

export { listTemplates, renderTemplate } from './templates';

export { default as outboundNotificationRoutes } from './routes/notification.routes';
