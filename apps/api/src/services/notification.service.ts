import { NotificationType, Prisma, UserRole } from '@venue-manager/database';
import { prisma } from '@venue-manager/database';
import { emitToUser } from '../lib/socket';
import { enqueueEmail } from '../jobs/queues';
import { AppError } from '../lib/errors';

const notDeleted = { deletedAt: null } as const;

export type NotifyPayload = {
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  /** When true, also email each recipient (uses their account email). Default false. */
  email?: boolean;
  /** Never notify this user (the actor who caused the event). */
  excludeUserId?: string | null;
};

export class NotificationService {
  async notify(params: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    data?: Record<string, unknown>;
    email?: string;
  }) {
    if (!params.userId) return null;

    const notification = await prisma.notification.create({
      data: {
        userId: params.userId,
        type: params.type,
        title: params.title,
        message: params.message,
        data: params.data as Prisma.InputJsonValue | undefined,
      },
    });

    emitToUser(params.userId, 'notification', notification);

    if (params.email) {
      await enqueueEmail({
        to: params.email,
        subject: params.title,
        message: params.message,
        kind: 'booking_update',
      });
    }

    return notification;
  }

  /** Notify many users; skips blanks, duplicates, inactive users, and excludeUserId. */
  async notifyMany(userIds: Array<string | null | undefined>, payload: NotifyPayload) {
    const unique = [
      ...new Set(userIds.filter((id): id is string => Boolean(id && id !== payload.excludeUserId))),
    ];
    if (unique.length === 0) return [];

    const users = await prisma.user.findMany({
      where: { id: { in: unique }, deletedAt: null, status: 'ACTIVE' },
      select: { id: true, email: true },
    });

    return Promise.all(
      users.map((user) =>
        this.notify({
          userId: user.id,
          type: payload.type,
          title: payload.title,
          message: payload.message,
          data: payload.data,
          email: payload.email ? user.email : undefined,
        }),
      ),
    );
  }

  /** All active Super Admins (multi-admin shared inbox). Never emails by default. */
  async notifySuperAdmins(payload: NotifyPayload) {
    const admins = await prisma.user.findMany({
      where: { role: UserRole.SUPER_ADMIN, status: 'ACTIVE', deletedAt: null },
      select: { id: true },
    });
    return this.notifyMany(
      admins.map((a) => a.id),
      { ...payload, email: payload.email === true },
    );
  }

  /** All active Lead Executives (Booking Concierge). */
  async notifyLeadExecutives(payload: NotifyPayload) {
    const executives = await prisma.user.findMany({
      where: {
        role: UserRole.LEAD_EXECUTIVE,
        status: 'ACTIVE',
        deletedAt: null,
        leadExecutiveProfile: { status: 'ACTIVE' },
      },
      select: { id: true },
    });
    return this.notifyMany(
      executives.map((e) => e.id),
      { ...payload, email: payload.email === true },
    );
  }

  /**
   * Venue owner + org OWNER/ADMIN members who operate the business CRM.
   * Used for leads, bookings, and similar owner-facing events.
   */
  async resolveBusinessOperatorIds(businessId: string): Promise<string[]> {
    const business = await prisma.business.findFirst({
      where: { id: businessId, deletedAt: null },
      select: { ownerId: true, organizationId: true },
    });
    if (!business) return [];

    const ids = new Set<string>();
    if (business.ownerId) ids.add(business.ownerId);

    if (business.organizationId) {
      const members = await prisma.organizationMember.findMany({
        where: {
          organizationId: business.organizationId,
          status: 'ACTIVE',
          role: { in: ['OWNER', 'ADMIN'] },
          user: { deletedAt: null, status: 'ACTIVE' },
        },
        select: { userId: true },
      });
      for (const m of members) ids.add(m.userId);
    }

    return [...ids];
  }

  async notifyBusinessOperators(businessId: string, payload: NotifyPayload) {
    const ids = await this.resolveBusinessOperatorIds(businessId);
    return this.notifyMany(ids, payload);
  }

  async list(userId: string, unreadOnly = false) {
    return prisma.notification.findMany({
      where: {
        userId,
        ...notDeleted,
        ...(unreadOnly ? { isRead: false } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async unreadCount(userId: string) {
    return prisma.notification.count({
      where: { userId, isRead: false, ...notDeleted },
    });
  }

  async markRead(userId: string, notificationId: string) {
    const result = await prisma.notification.updateMany({
      where: { id: notificationId, userId, ...notDeleted },
      data: { isRead: true, readAt: new Date() },
    });
    if (result.count === 0) throw AppError.notFound('Notification not found');
    return result;
  }

  async markAllRead(userId: string) {
    return prisma.notification.updateMany({
      where: { userId, isRead: false, ...notDeleted },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async softDelete(userId: string, notificationId: string) {
    const result = await prisma.notification.updateMany({
      where: { id: notificationId, userId, ...notDeleted },
      data: { deletedAt: new Date() },
    });
    if (result.count === 0) throw AppError.notFound('Notification not found');
    return result;
  }
}

export const notificationService = new NotificationService();
