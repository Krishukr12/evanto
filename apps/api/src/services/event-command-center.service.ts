import { prisma } from '@venue-manager/database';
import { AppError } from '../lib/errors';
import { loadBookingForWorkspaceUser } from './workspace-access.service';

type TimelineStatus = 'UPCOMING' | 'COMPLETED' | 'CANCELLED';
type TaskStatus = 'PENDING' | 'COMPLETED' | 'OVERDUE';
type NotificationCategory = 'BOOKING' | 'PAYMENTS' | 'TIMELINE' | 'TASKS' | 'SUPPORT';

const EVENT_TYPE_LABELS: Record<string, string> = {
  WEDDING: 'Wedding',
  RECEPTION: 'Reception',
  BIRTHDAY: 'Birthday',
  CORPORATE: 'Corporate',
  ANNIVERSARY: 'Anniversary',
  OTHER: 'Celebration',
};

function computeCountdown(eventDate: Date, startTime?: string | null) {
  const event = new Date(eventDate);
  if (startTime && /^\d{2}:\d{2}$/.test(startTime)) {
    const [h, m] = startTime.split(':').map(Number);
    event.setHours(h!, m!, 0, 0);
  } else {
    event.setHours(18, 0, 0, 0);
  }
  const now = new Date();
  const diff = Math.max(0, event.getTime() - now.getTime());
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  return { days, hours, minutes, totalDays: Math.ceil(diff / 86400000) };
}

function formatEventType(type: string) {
  return EVENT_TYPE_LABELS[type] || type.replace(/_/g, ' ');
}

function eventName(booking: { eventType: string }, venueName: string) {
  return `${formatEventType(booking.eventType)} at ${venueName}`;
}

function mapTimelineStatus(eventAt: Date, cancelled?: boolean): TimelineStatus {
  if (cancelled) return 'CANCELLED';
  return eventAt <= new Date() ? 'COMPLETED' : 'UPCOMING';
}

function inferNotificationCategory(type: string, title: string): NotificationCategory {
  const t = `${type} ${title}`.toLowerCase();
  if (t.includes('payment') || t.includes('invoice')) return 'PAYMENTS';
  if (t.includes('task')) return 'TASKS';
  if (t.includes('timeline') || t.includes('meeting') || t.includes('visit')) return 'TIMELINE';
  if (t.includes('support') || t.includes('manager')) return 'SUPPORT';
  return 'BOOKING';
}

function buildPlannedMilestones(
  bookingId: string,
  eventDate: Date,
  venueName: string,
) {
  const base = new Date(eventDate);
  const offsets = [
    { days: -90, title: 'Venue Visit', time: '11:00', person: 'Venue Manager' },
    { days: -60, title: 'Menu Finalization', time: '15:00', person: 'Catering Lead' },
    { days: -45, title: 'Decoration Meeting', time: '12:00', person: 'Decor Coordinator' },
    { days: -30, title: 'Food Tasting', time: '13:00', person: 'Head Chef' },
    { days: -14, title: 'Balance Payment', time: '10:00', person: 'Accounts Team' },
    { days: -7, title: 'Guest List Freeze', time: '18:00', person: 'Event Planner' },
  ];

  return offsets.map((m, i) => {
    const at = new Date(base);
    at.setDate(at.getDate() + m.days);
    at.setHours(Number(m.time.split(':')[0]), Number(m.time.split(':')[1]), 0, 0);
    return {
      id: `${bookingId}-milestone-${i + 1}`,
      title: m.title,
      description: `${m.title} for your event at ${venueName}`,
      date: at.toISOString().slice(0, 10),
      time: m.time,
      eventAt: at.toISOString(),
      status: mapTimelineStatus(at),
      responsiblePerson: m.person,
      notes: null as string | null,
    };
  });
}

function buildTasks(
  bookingId: string,
  eventDate: Date,
  guestCount: number,
  paidAmount: number,
  totalAmount: number,
  timeline: { title: string }[],
) {
  const done = new Set(
    timeline
      .filter((t) => t.title.startsWith('TASK_DONE:'))
      .map((t) => t.title.replace('TASK_DONE:', '')),
  );

  const defs: Array<{ id: string; title: string; dueDays: number; autoComplete?: boolean }> = [
    { id: 'decoration-theme', title: 'Select Decoration Theme', dueDays: -75 },
    { id: 'guest-count', title: 'Confirm Guest Count', dueDays: -60, autoComplete: guestCount > 0 },
    { id: 'finalize-menu', title: 'Finalize Menu', dueDays: -55 },
    { id: 'upload-guest-list', title: 'Upload Guest List', dueDays: -21 },
    { id: 'stage-design', title: 'Confirm Stage Design', dueDays: -35 },
    { id: 'balance-payment', title: 'Complete Balance Payment', dueDays: -14, autoComplete: paidAmount >= totalAmount },
  ];

  const now = new Date();
  return defs.map((d) => {
    const due = new Date(eventDate);
    due.setDate(due.getDate() + d.dueDays);
    let status: TaskStatus = 'PENDING';
    if (done.has(d.title) || d.autoComplete) status = 'COMPLETED';
    else if (due < now) status = 'OVERDUE';
    return {
      id: `${bookingId}-${d.id}`,
      title: d.title,
      status,
      dueDate: due.toISOString().slice(0, 10),
      completedAt: status === 'COMPLETED' ? due.toISOString() : null,
    };
  });
}

function buildInstallments(
  totalAmount: number,
  paidAmount: number,
  advancePercent: number,
  bookingDate: Date,
  eventDate: Date,
) {
  const advance = Math.round((totalAmount * advancePercent) / 100);
  const balance = totalAmount - advance;
  const due1 = new Date(bookingDate);
  due1.setDate(due1.getDate() + 3);
  const due2 = new Date(eventDate);
  due2.setDate(due2.getDate() - 14);

  const schedule = [
    { id: 'inst-1', label: 'Advance', amount: advance, dueDate: due1.toISOString().slice(0, 10), status: paidAmount >= advance ? 'PAID' : 'PENDING' },
    { id: 'inst-2', label: 'Balance', amount: balance, dueDate: due2.toISOString().slice(0, 10), status: paidAmount >= totalAmount ? 'PAID' : paidAmount >= advance ? 'PENDING' : 'UPCOMING' },
  ];

  const next = schedule.find((s) => s.status === 'PENDING');
  return { schedule, nextInstallment: next || null };
}

async function loadBookingForCustomer(bookingId: string, userId: string) {
  return loadBookingForWorkspaceUser(bookingId, userId);
}

export class EventCommandCenterService {
  async listEvents(userId: string) {
    const owned = await prisma.booking.findMany({
      where: { customerId: userId, deletedAt: null },
      select: { id: true },
    });
    const { ensureWorkspaceForBooking } = await import('./workspace-access.service');
    await Promise.all(owned.map((b) => ensureWorkspaceForBooking(b.id)));

    const memberBookings = await prisma.workspaceMember.findMany({
      where: { userId, status: 'ACTIVE' },
      select: { workspace: { select: { bookingId: true } } },
    });
    const bookingIds = [...new Set(memberBookings.map((m) => m.workspace.bookingId))];

    const bookings = await prisma.booking.findMany({
      where: {
        id: { in: bookingIds.length > 0 ? bookingIds : ['__none__'] },
        deletedAt: null,
        status: { notIn: ['CANCELLED', 'REFUNDED'] },
      },
      include: {
        venue: { include: { images: { where: { isPrimary: true }, take: 1 } } },
        business: { select: { businessName: true } },
        packages: { include: { package: { select: { name: true } } }, take: 1 },
      },
      orderBy: { eventDate: 'asc' },
    });

    return bookings.map((b) => {
      const venueName = b.venue?.name || b.business?.businessName || 'Venue';
      const countdown = computeCountdown(b.eventDate, b.eventStartTime);
      return {
        id: b.id,
        bookingNumber: b.bookingNumber,
        eventName: eventName(b, venueName),
        eventType: b.eventType,
        eventTypeLabel: formatEventType(b.eventType),
        eventDate: b.eventDate,
        eventStatus: b.status,
        bookingStatus: b.status,
        venueName,
        hallName: b.packages[0]?.package?.name || 'Grand Ballroom',
        guestCount: b.guestCount,
        packageName: b.packages[0]?.package?.name || 'Standard Package',
        imageUrl: b.venue?.images[0]?.url || null,
        daysRemaining: countdown.totalDays,
        totalAmount: Number(b.totalAmount),
        paidAmount: Number(b.paidAmount),
      };
    });
  }

  async getCommandCenter(bookingId: string, userId: string) {
    const booking = await loadBookingForCustomer(bookingId, userId);
    const venueName = booking.venue?.name || booking.business?.businessName || 'Venue';
    const hallName = booking.packages[0]?.package?.name || booking.venue?.packages[0]?.name || 'Grand Ballroom';
    const packageName = booking.packages[0]?.package?.name || 'Standard Package';
    const totalAmount = Number(booking.totalAmount);
    const paidAmount = Number(booking.paidAmount);
    const taxAmount = Number(booking.taxAmount);
    const discountAmount = Number(booking.discountAmount);
    const countdown = computeCountdown(booking.eventDate, booking.eventStartTime);
    const paymentProgress = totalAmount > 0 ? Math.min(100, Math.round((paidAmount / totalAmount) * 100)) : 0;

    const tasks = buildTasks(
      booking.id,
      booking.eventDate,
      booking.guestCount,
      paidAmount,
      totalAmount,
      booking.timeline,
    );
    const pendingTasks = tasks.filter((t) => t.status !== 'COMPLETED').length;
    const taskCompletion = tasks.length
      ? Math.round((tasks.filter((t) => t.status === 'COMPLETED').length / tasks.length) * 100)
      : 0;

    const dbTimeline = booking.timeline
      .filter((t) => !t.title.startsWith('TASK_DONE:'))
      .map((t) => ({
        id: t.id,
        title: t.title,
        description: t.description,
        date: t.eventAt.toISOString().slice(0, 10),
        time: t.eventAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false }),
        eventAt: t.eventAt.toISOString(),
        status: mapTimelineStatus(t.eventAt),
        responsiblePerson: 'Venue Team',
        notes: t.description,
      }));

    const planned = buildPlannedMilestones(booking.id, booking.eventDate, venueName);
    const timeline = [...dbTimeline, ...planned.filter((p) => !dbTimeline.some((d) => d.title === p.title))].sort(
      (a, b) => new Date(a.eventAt).getTime() - new Date(b.eventAt).getTime(),
    );

    const { schedule, nextInstallment } = buildInstallments(
      totalAmount,
      paidAmount,
      booking.advancePercent,
      booking.createdAt,
      booking.eventDate,
    );

    const notifications = await prisma.notification.findMany({
      where: {
        userId: userId,
        deletedAt: null,
        OR: [
          { data: { path: ['bookingId'], equals: bookingId } },
          { createdAt: { gte: booking.createdAt } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    const updates = notifications.slice(0, 6).map((n) => ({
      id: n.id,
      title: n.title,
      description: n.message,
      timestamp: n.createdAt.toISOString(),
      category: inferNotificationCategory(n.type, n.title),
      isRead: n.isRead,
    }));

    const owner = booking.venue?.owner || booking.business?.owner;
    const managerName = owner ? `${owner.firstName} ${owner.lastName}` : 'Event Manager';
    const managerPhone = booking.venue?.contactPhone || owner?.phone || '+91 98765 43210';
    const managerEmail = booking.venue?.contactEmail || owner?.email || 'events@evanto.co.in';

    const amenityNames = booking.venue?.amenities.map((a) => a.amenity.name) || [];
    const hasParking = amenityNames.some((a) => /parking/i.test(a));
    const hasRooms = amenityNames.some((a) => /room|suite|stay/i.test(a));

    const heroImage =
      booking.venue?.images.find((i) => i.isPrimary)?.url ||
      booking.venue?.images[0]?.url ||
      null;

    return {
      id: booking.id,
      hero: {
        eventName: eventName(booking, venueName),
        eventType: booking.eventType,
        eventTypeLabel: formatEventType(booking.eventType),
        eventDate: booking.eventDate,
        daysRemaining: countdown.totalDays,
        eventStatus: booking.status,
        bookingStatus: booking.status,
        venueName,
        hallName,
        guestCount: booking.guestCount,
        packageName,
        imageUrl: heroImage,
      },
      stats: {
        bookingStatus: booking.status,
        paymentProgress,
        pendingTasks,
        guestsInvited: booking.guestCount,
        vendorsAssigned: 3,
        daysRemaining: countdown.totalDays,
      },
      timelinePreview: timeline.slice(0, 4),
      timeline,
      payments: {
        totalAmount,
        taxAmount,
        discountAmount,
        paidAmount,
        remainingBalance: Math.max(0, totalAmount - paidAmount),
        nextInstallment: nextInstallment
          ? { label: nextInstallment.label, amount: nextInstallment.amount, dueDate: nextInstallment.dueDate }
          : null,
        paymentProgress,
        installments: schedule,
        history: booking.payments.map((p) => ({
          id: p.id,
          date: (p.paidAt || p.createdAt).toISOString(),
          amount: Number(p.amount),
          method: p.method,
          transactionId: p.razorpayPaymentId || p.paymentNumber,
          status: p.status,
        })),
      },
      tasks,
      taskCompletion,
      booking: {
        venueName,
        hallName,
        eventDate: booking.eventDate,
        eventStartTime: booking.eventStartTime,
        eventEndTime: booking.eventEndTime,
        guestCapacity: booking.guestCount,
        packageName,
        parkingIncluded: hasParking,
        roomsIncluded: hasRooms,
        bookingId: booking.bookingNumber,
        bookingDate: booking.createdAt,
        amenities: amenityNames,
        address: booking.venue?.address || null,
        city: booking.venue?.city?.name || null,
        cancellationPolicy: booking.venue?.policies || 'Standard cancellation policy applies. Contact venue for details.',
        termsAndConditions: 'By confirming this booking, you agree to venue terms, house rules, and payment schedule.',
        subtotal: Number(booking.subtotal),
        totalAmount,
        taxAmount,
        discountAmount,
      },
      updates,
      notifications: notifications.map((n) => ({
        id: n.id,
        title: n.title,
        description: n.message,
        timestamp: n.createdAt.toISOString(),
        category: inferNotificationCategory(n.type, n.title),
        isRead: n.isRead,
      })),
      support: {
        assignedManager: managerName,
        contactNumber: managerPhone,
        email: managerEmail,
        availability: 'Mon–Sat, 9:00 AM – 8:00 PM IST',
        whatsappUrl: `https://wa.me/${managerPhone.replace(/\D/g, '')}`,
        callUrl: `tel:${managerPhone}`,
      },
      countdown,
    };
  }

  async completeTask(bookingId: string, customerId: string, taskId: string) {
    const data = await this.getCommandCenter(bookingId, customerId);
    const task = data.tasks.find((t) => t.id === taskId);
    if (!task) throw AppError.notFound('Task not found');
    if (task.status === 'COMPLETED') return data;

    await prisma.bookingTimeline.create({
      data: {
        bookingId,
        title: `TASK_DONE:${task.title}`,
        description: `Completed by customer`,
        eventAt: new Date(),
        createdBy: customerId,
      },
    });

    return this.getCommandCenter(bookingId, customerId);
  }

  async markAllNotificationsRead(customerId: string, bookingId?: string) {
    const where: Record<string, unknown> = { userId: customerId, isRead: false };
    if (bookingId) {
      where.data = { path: ['bookingId'], equals: bookingId };
    }
    await prisma.notification.updateMany({
      where,
      data: { isRead: true, readAt: new Date() },
    });
    return { success: true };
  }
}

export const eventCommandCenterService = new EventCommandCenterService();
