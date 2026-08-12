import { prisma } from '@venue-manager/database';
import type { WorkspaceRole } from '@venue-manager/validation';
import {
  hasWorkspacePermission,
  WORKSPACE_PERMISSIONS,
  type PermissionOverrides,
  type WorkspacePermission,
} from '@venue-manager/validation';
import { AppError } from '../lib/errors';

export interface WorkspaceAccessContext {
  workspaceId: string;
  bookingId: string;
  userId: string;
  role: WorkspaceRole;
  permissions: Set<WorkspacePermission>;
  memberId: string;
  isOwner: boolean;
}

function parseOverrides(raw: unknown): PermissionOverrides | null {
  if (!raw || typeof raw !== 'object') return null;
  return raw as PermissionOverrides;
}

function defaultWorkspaceName(eventType: string, venueName: string) {
  const label = eventType.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
  return `${label} at ${venueName}`;
}

/** Ensure workspace exists for a booking; create owner membership if missing. */
export async function ensureWorkspaceForBooking(bookingId: string) {
  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, deletedAt: null },
    include: {
      venue: { select: { name: true } },
      business: { select: { businessName: true } },
      workspace: true,
    },
  });
  if (!booking) throw AppError.notFound('Booking not found');

  if (booking.workspace) return booking.workspace;

  const venueName = booking.venue?.name || booking.business?.businessName || 'Venue';
  const workspace = await prisma.$transaction(async (tx) => {
    const ws = await tx.eventWorkspace.create({
      data: {
        bookingId: booking.id,
        name: defaultWorkspaceName(booking.eventType, venueName),
        settings: {
          notificationPreferences: {
            guestAdded: true,
            invitationAccepted: true,
            taskCompleted: true,
            timelineUpdated: true,
            paymentCompleted: true,
            documentUploaded: true,
          },
        },
      },
    });

    await tx.workspaceMember.create({
      data: {
        workspaceId: ws.id,
        userId: booking.customerId,
        role: 'EVENT_OWNER',
        status: 'ACTIVE',
      },
    });

    await tx.workspaceActivity.create({
      data: {
        workspaceId: ws.id,
        actorId: booking.customerId,
        action: 'Event workspace created',
        category: 'COLLABORATION',
        metadata: { bookingId: booking.id },
      },
    });

    return ws;
  });

  return workspace;
}

export async function resolveWorkspaceAccess(
  bookingId: string,
  userId: string,
): Promise<WorkspaceAccessContext | null> {
  await ensureWorkspaceForBooking(bookingId);

  const member = await prisma.workspaceMember.findFirst({
    where: {
      userId,
      status: 'ACTIVE',
      workspace: { bookingId, booking: { deletedAt: null } },
    },
    include: { workspace: true },
  });

  if (!member) return null;

  const overrides = parseOverrides(member.permissions);
  const permissions = new Set<WorkspacePermission>();
  for (const perm of Object.values(WORKSPACE_PERMISSIONS)) {
    if (hasWorkspacePermission(member.role as WorkspaceRole, perm, overrides)) {
      permissions.add(perm);
    }
  }

  return {
    workspaceId: member.workspaceId,
    bookingId,
    userId,
    role: member.role as WorkspaceRole,
    permissions,
    memberId: member.id,
    isOwner: member.role === 'EVENT_OWNER',
  };
}

export async function assertWorkspaceAccess(
  bookingId: string,
  userId: string,
  permission?: WorkspacePermission,
): Promise<WorkspaceAccessContext> {
  const ctx = await resolveWorkspaceAccess(bookingId, userId);
  if (!ctx) throw AppError.forbidden('You do not have access to this event workspace');
  if (permission && !ctx.permissions.has(permission)) {
    throw AppError.forbidden('You do not have permission for this action');
  }
  return ctx;
}

export async function loadBookingForWorkspaceUser(bookingId: string, userId: string) {
  await assertWorkspaceAccess(bookingId, userId, WORKSPACE_PERMISSIONS.VIEW_EVENT);

  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, deletedAt: null },
    include: {
      venue: {
        include: {
          images: { orderBy: { sortOrder: 'asc' } },
          amenities: { include: { amenity: true } },
          city: { select: { name: true } },
          owner: { select: { firstName: true, lastName: true, phone: true, email: true } },
          packages: { take: 1, orderBy: { price: 'asc' } },
        },
      },
      business: {
        include: {
          owner: { select: { firstName: true, lastName: true, phone: true, email: true } },
        },
      },
      packages: { include: { package: true } },
      timeline: { orderBy: { eventAt: 'asc' } },
      payments: { orderBy: { createdAt: 'desc' } },
      invoices: { orderBy: { createdAt: 'desc' } },
      workspace: true,
    },
  });

  if (!booking) throw AppError.notFound('Event not found');
  return booking;
}

export async function logWorkspaceActivity(
  workspaceId: string,
  actorId: string,
  action: string,
  category:
    | 'GUESTS'
    | 'COLLABORATION'
    | 'TASKS'
    | 'TIMELINE'
    | 'VENDORS'
    | 'PAYMENTS'
    | 'DOCUMENTS'
    | 'NOTES'
    | 'SETTINGS',
  metadata?: Record<string, unknown>,
) {
  return prisma.workspaceActivity.create({
    data: {
      workspaceId,
      actorId,
      action,
      category,
      metadata: metadata ?? undefined,
    },
  });
}

export function formatActorName(user: { firstName: string; lastName: string }) {
  return `${user.firstName} ${user.lastName}`.trim();
}
