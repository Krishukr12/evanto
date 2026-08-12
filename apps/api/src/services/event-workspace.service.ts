import { prisma } from '@venue-manager/database';
import {
  INVITABLE_ROLES,
  WORKSPACE_PERMISSIONS,
  WORKSPACE_ROLE_LABELS,
  type WorkspaceRole,
} from '@venue-manager/validation';
import type {
  InviteCollaboratorInput,
  UploadDocumentInput,
  WorkspaceNoteInput,
  WorkspaceSettingsInput,
} from '@venue-manager/validation';
import { AppError } from '../lib/errors';
import { notificationService } from './notification.service';
import {
  assertWorkspaceAccess,
  formatActorName,
  logWorkspaceActivity,
  resolveWorkspaceAccess,
} from './workspace-access.service';
import { ensureWorkspaceForBooking } from './workspace-access.service';

const INVITE_TTL_DAYS = 14;

function normalizePhone(phone: string) {
  return phone.replace(/\D/g, '').slice(-10);
}

function mapMember(m: {
  id: string;
  role: string;
  status: string;
  joinedAt: Date;
  suspendedAt: Date | null;
  permissions: unknown;
  user: { id: string; firstName: string; lastName: string; email: string; phone: string | null; avatar: string | null };
}) {
  return {
    id: m.id,
    userId: m.user.id,
    name: formatActorName(m.user),
    email: m.user.email,
    phone: m.user.phone,
    avatar: m.user.avatar,
    role: m.role,
    roleLabel: WORKSPACE_ROLE_LABELS[m.role as WorkspaceRole] || m.role,
    status: m.status,
    joinedAt: m.joinedAt.toISOString(),
    suspendedAt: m.suspendedAt?.toISOString() ?? null,
  };
}

export class EventWorkspaceService {
  async getDashboard(bookingId: string, userId: string) {
    const ctx = await assertWorkspaceAccess(bookingId, userId, WORKSPACE_PERMISSIONS.VIEW_EVENT);
    const workspace = await prisma.eventWorkspace.findUniqueOrThrow({
      where: { bookingId },
      include: {
        members: {
          where: { status: { in: ['ACTIVE', 'SUSPENDED'] } },
          include: { user: true },
          orderBy: { joinedAt: 'asc' },
        },
        invitations: {
          where: { status: 'PENDING' },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        activities: {
          orderBy: { createdAt: 'desc' },
          take: 12,
          include: { actor: true },
        },
        documents: { orderBy: { createdAt: 'desc' }, take: 5, include: { uploadedBy: true } },
        notes: { orderBy: { createdAt: 'desc' }, take: 5, include: { author: true } },
      },
    });

    const activeMembers = workspace.members.filter((m) => m.status === 'ACTIVE');

    return {
      workspace: {
        id: workspace.id,
        bookingId: workspace.bookingId,
        name: workspace.name,
        imageUrl: workspace.imageUrl,
        privacy: workspace.privacy,
        settings: workspace.settings,
      },
      access: {
        role: ctx.role,
        permissions: [...ctx.permissions],
        isOwner: ctx.isOwner,
      },
      collaborators: activeMembers.map(mapMember),
      suspendedMembers: workspace.members.filter((m) => m.status === 'SUSPENDED').map(mapMember),
      pendingInvitations: workspace.invitations.map((inv) => ({
        id: inv.id,
        email: inv.email,
        phone: inv.phone,
        role: inv.role,
        roleLabel: WORKSPACE_ROLE_LABELS[inv.role as WorkspaceRole],
        status: inv.status,
        expiresAt: inv.expiresAt.toISOString(),
        createdAt: inv.createdAt.toISOString(),
      })),
      recentActivity: workspace.activities.map((a) => ({
        id: a.id,
        actorName: formatActorName(a.actor),
        actorId: a.actorId,
        action: a.action,
        category: a.category,
        metadata: a.metadata,
        createdAt: a.createdAt.toISOString(),
      })),
      recentNotes: workspace.notes.map((n) => ({
        id: n.id,
        content: n.content,
        mentions: n.mentions,
        authorName: formatActorName(n.author),
        authorId: n.authorId,
        createdAt: n.createdAt.toISOString(),
        updatedAt: n.updatedAt.toISOString(),
      })),
      recentDocuments: workspace.documents.map((d) => ({
        id: d.id,
        fileName: d.fileName,
        fileUrl: d.fileUrl,
        mimeType: d.mimeType,
        fileSize: d.fileSize,
        category: d.category,
        uploadedByName: formatActorName(d.uploadedBy),
        createdAt: d.createdAt.toISOString(),
      })),
      stats: {
        activeMembers: activeMembers.length,
        pendingInvitations: workspace.invitations.length,
        assignedTasks: 6,
        sharedDocuments: workspace.documents.length,
      },
    };
  }

  async listMembers(bookingId: string, userId: string) {
    await assertWorkspaceAccess(bookingId, userId, WORKSPACE_PERMISSIONS.VIEW_EVENT);
    const workspace = await prisma.eventWorkspace.findUniqueOrThrow({
      where: { bookingId },
      include: {
        members: { include: { user: true }, orderBy: { joinedAt: 'asc' } },
        invitations: { where: { status: 'PENDING' }, orderBy: { createdAt: 'desc' } },
      },
    });
    return {
      members: workspace.members.map(mapMember),
      pendingInvitations: workspace.invitations.map((inv) => ({
        id: inv.id,
        email: inv.email,
        phone: inv.phone,
        role: inv.role,
        roleLabel: WORKSPACE_ROLE_LABELS[inv.role as WorkspaceRole],
        expiresAt: inv.expiresAt.toISOString(),
        createdAt: inv.createdAt.toISOString(),
      })),
      invitableRoles: INVITABLE_ROLES.map((r) => ({
        role: r,
        label: WORKSPACE_ROLE_LABELS[r],
      })),
    };
  }

  async inviteCollaborator(bookingId: string, userId: string, data: InviteCollaboratorInput) {
    await assertWorkspaceAccess(bookingId, userId, WORKSPACE_PERMISSIONS.INVITE_COLLABORATORS);
    const workspace = await prisma.eventWorkspace.findUniqueOrThrow({ where: { bookingId } });

    const phone = data.phone ? normalizePhone(data.phone) : null;
    const email = data.email?.toLowerCase() || null;

    const existingMember = await prisma.workspaceMember.findFirst({
      where: {
        workspaceId: workspace.id,
        status: 'ACTIVE',
        user: {
          OR: [
            ...(email ? [{ email }] : []),
            ...(phone ? [{ phone }, { phone: { endsWith: phone } }] : []),
          ],
        },
      },
    });
    if (existingMember) throw AppError.badRequest('This person is already a workspace member');

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + INVITE_TTL_DAYS);

    const invitation = await prisma.workspaceInvitation.create({
      data: {
        workspaceId: workspace.id,
        email,
        phone,
        role: data.role,
        invitedById: userId,
        message: data.message,
        expiresAt,
      },
    });

    const actor = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    await logWorkspaceActivity(
      workspace.id,
      userId,
      `${formatActorName(actor)} invited a ${WORKSPACE_ROLE_LABELS[data.role as WorkspaceRole]}`,
      'COLLABORATION',
      { invitationId: invitation.id, role: data.role },
    );

    await notificationService.notify({
      userId,
      type: 'WORKSPACE_INVITE',
      title: 'Collaborator invited',
      message: `Invitation sent to ${email || phone} as ${WORKSPACE_ROLE_LABELS[data.role as WorkspaceRole]}.`,
      data: { bookingId, invitationId: invitation.id },
    });

    return {
      invitation: {
        id: invitation.id,
        token: invitation.token,
        email: invitation.email,
        phone: invitation.phone,
        role: invitation.role,
        expiresAt: invitation.expiresAt.toISOString(),
        acceptUrl: `/invitations/accept/${invitation.token}`,
      },
    };
  }

  async acceptInvitation(token: string, userId: string) {
    const invitation = await prisma.workspaceInvitation.findFirst({
      where: { token, status: 'PENDING' },
      include: { workspace: { include: { booking: true } } },
    });

    if (!invitation) throw AppError.notFound('Invitation not found or already used');
    if (invitation.expiresAt < new Date()) {
      await prisma.workspaceInvitation.update({
        where: { id: invitation.id },
        data: { status: 'EXPIRED' },
      });
      throw AppError.badRequest('Invitation has expired');
    }

    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });

    const existing = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: { workspaceId: invitation.workspaceId, userId },
      },
    });
    if (existing?.status === 'ACTIVE') {
      throw AppError.badRequest('You are already a member of this workspace');
    }

    await prisma.$transaction(async (tx) => {
      if (existing) {
        await tx.workspaceMember.update({
          where: { id: existing.id },
          data: { role: invitation.role, status: 'ACTIVE', suspendedAt: null, joinedAt: new Date() },
        });
      } else {
        await tx.workspaceMember.create({
          data: {
            workspaceId: invitation.workspaceId,
            userId,
            role: invitation.role,
            status: 'ACTIVE',
            invitedById: invitation.invitedById,
          },
        });
      }

      await tx.workspaceInvitation.update({
        where: { id: invitation.id },
        data: { status: 'ACCEPTED', acceptedAt: new Date() },
      });

      await tx.workspaceActivity.create({
        data: {
          workspaceId: invitation.workspaceId,
          actorId: userId,
          action: `${formatActorName(user)} joined the workspace`,
          category: 'COLLABORATION',
          metadata: { role: invitation.role },
        },
      });
    });

    await notificationService.notify({
      userId: invitation.workspace.booking.customerId,
      type: 'WORKSPACE_MEMBER_JOINED',
      title: 'New collaborator joined',
      message: `${formatActorName(user)} joined your event workspace.`,
      data: { bookingId: invitation.workspace.bookingId, userId },
    });

    return {
      bookingId: invitation.workspace.bookingId,
      workspaceId: invitation.workspaceId,
      role: invitation.role,
    };
  }

  async getInvitationPreview(token: string) {
    const invitation = await prisma.workspaceInvitation.findFirst({
      where: { token, status: 'PENDING' },
      include: {
        workspace: { include: { booking: { include: { venue: true, business: true } } } },
        invitedBy: true,
      },
    });
    if (!invitation || invitation.expiresAt < new Date()) {
      throw AppError.notFound('Invitation not found or expired');
    }
    const venueName =
      invitation.workspace.booking.venue?.name ||
      invitation.workspace.booking.business?.businessName ||
      'Venue';
    return {
      workspaceName: invitation.workspace.name,
      eventDate: invitation.workspace.booking.eventDate,
      venueName,
      role: invitation.role,
      roleLabel: WORKSPACE_ROLE_LABELS[invitation.role as WorkspaceRole],
      invitedBy: formatActorName(invitation.invitedBy),
      message: invitation.message,
      expiresAt: invitation.expiresAt.toISOString(),
    };
  }

  async updateMemberRole(bookingId: string, actorId: string, memberId: string, role: WorkspaceRole) {
    const ctx = await assertWorkspaceAccess(bookingId, actorId, WORKSPACE_PERMISSIONS.MANAGE_MEMBERS);
    if (role === 'EVENT_OWNER') throw AppError.badRequest('Cannot assign Event Owner role');

    const member = await prisma.workspaceMember.findFirst({
      where: { id: memberId, workspace: { bookingId } },
      include: { user: true },
    });
    if (!member) throw AppError.notFound('Member not found');
    if (member.role === 'EVENT_OWNER') throw AppError.badRequest('Cannot change Event Owner role');

    const updated = await prisma.workspaceMember.update({
      where: { id: memberId },
      data: { role },
      include: { user: true },
    });

    const actor = await prisma.user.findUniqueOrThrow({ where: { id: actorId } });
    await logWorkspaceActivity(
      ctx.workspaceId,
      actorId,
      `${formatActorName(actor)} changed ${formatActorName(member.user)}'s role to ${WORKSPACE_ROLE_LABELS[role]}`,
      'COLLABORATION',
      { memberId, role },
    );

    return mapMember(updated);
  }

  async removeMember(bookingId: string, actorId: string, memberId: string) {
    const ctx = await assertWorkspaceAccess(bookingId, actorId, WORKSPACE_PERMISSIONS.MANAGE_MEMBERS);

    const member = await prisma.workspaceMember.findFirst({
      where: { id: memberId, workspace: { bookingId } },
      include: { user: true },
    });
    if (!member) throw AppError.notFound('Member not found');
    if (member.role === 'EVENT_OWNER') throw AppError.badRequest('Cannot remove Event Owner');
    if (member.userId === actorId) throw AppError.badRequest('Cannot remove yourself');

    await prisma.workspaceMember.update({
      where: { id: memberId },
      data: { status: 'LEFT' },
    });

    const actor = await prisma.user.findUniqueOrThrow({ where: { id: actorId } });
    await logWorkspaceActivity(
      ctx.workspaceId,
      actorId,
      `${formatActorName(actor)} removed ${formatActorName(member.user)} from the workspace`,
      'COLLABORATION',
      { memberId },
    );

    return { success: true };
  }

  async suspendMember(bookingId: string, actorId: string, memberId: string) {
    const ctx = await assertWorkspaceAccess(bookingId, actorId, WORKSPACE_PERMISSIONS.MANAGE_MEMBERS);

    const member = await prisma.workspaceMember.findFirst({
      where: { id: memberId, workspace: { bookingId }, status: 'ACTIVE' },
      include: { user: true },
    });
    if (!member) throw AppError.notFound('Member not found');
    if (member.role === 'EVENT_OWNER') throw AppError.badRequest('Cannot suspend Event Owner');

    await prisma.workspaceMember.update({
      where: { id: memberId },
      data: { status: 'SUSPENDED', suspendedAt: new Date() },
    });

    const actor = await prisma.user.findUniqueOrThrow({ where: { id: actorId } });
    await logWorkspaceActivity(
      ctx.workspaceId,
      actorId,
      `${formatActorName(actor)} suspended ${formatActorName(member.user)}`,
      'COLLABORATION',
      { memberId },
    );

    return { success: true };
  }

  async revokeInvitation(bookingId: string, actorId: string, invitationId: string) {
    const ctx = await assertWorkspaceAccess(bookingId, actorId, WORKSPACE_PERMISSIONS.MANAGE_MEMBERS);

    const inv = await prisma.workspaceInvitation.findFirst({
      where: { id: invitationId, workspaceId: ctx.workspaceId, status: 'PENDING' },
    });
    if (!inv) throw AppError.notFound('Invitation not found');

    await prisma.workspaceInvitation.update({
      where: { id: invitationId },
      data: { status: 'REVOKED' },
    });

    return { success: true };
  }

  async listActivity(bookingId: string, userId: string, limit = 30) {
    const ctx = await assertWorkspaceAccess(bookingId, userId, WORKSPACE_PERMISSIONS.VIEW_EVENT);
    const activities = await prisma.workspaceActivity.findMany({
      where: { workspaceId: ctx.workspaceId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { actor: true },
    });
    return activities.map((a) => ({
      id: a.id,
      actorName: formatActorName(a.actor),
      actorId: a.actorId,
      action: a.action,
      category: a.category,
      metadata: a.metadata,
      createdAt: a.createdAt.toISOString(),
    }));
  }

  async listNotes(bookingId: string, userId: string) {
    await assertWorkspaceAccess(bookingId, userId, WORKSPACE_PERMISSIONS.VIEW_EVENT);
    const ctx = await resolveWorkspaceAccess(bookingId, userId);
    const notes = await prisma.workspaceNote.findMany({
      where: { workspaceId: ctx!.workspaceId },
      orderBy: { createdAt: 'desc' },
      include: { author: true },
    });
    return notes.map((n) => ({
      id: n.id,
      content: n.content,
      mentions: n.mentions,
      authorName: formatActorName(n.author),
      authorId: n.authorId,
      createdAt: n.createdAt.toISOString(),
      updatedAt: n.updatedAt.toISOString(),
    }));
  }

  async createNote(bookingId: string, userId: string, data: WorkspaceNoteInput) {
    const ctx = await assertWorkspaceAccess(bookingId, userId, WORKSPACE_PERMISSIONS.MANAGE_NOTES);
    const note = await prisma.workspaceNote.create({
      data: {
        workspaceId: ctx.workspaceId,
        authorId: userId,
        content: data.content,
        mentions: data.mentions ?? undefined,
      },
      include: { author: true },
    });

    await logWorkspaceActivity(
      ctx.workspaceId,
      userId,
      `${formatActorName(note.author)} added a shared note`,
      'NOTES',
      { noteId: note.id },
    );

    await this.notifyWorkspaceMembers(
      bookingId,
      userId,
      'WORKSPACE_NOTE',
      'New shared note',
      `${formatActorName(note.author)} left a note for the team.`,
    );

    return {
      id: note.id,
      content: note.content,
      mentions: note.mentions,
      authorName: formatActorName(note.author),
      authorId: note.authorId,
      createdAt: note.createdAt.toISOString(),
      updatedAt: note.updatedAt.toISOString(),
    };
  }

  async listDocuments(bookingId: string, userId: string) {
    const ctx = await assertWorkspaceAccess(bookingId, userId, WORKSPACE_PERMISSIONS.VIEW_DOCUMENTS);
    const docs = await prisma.workspaceDocument.findMany({
      where: { workspaceId: ctx.workspaceId },
      orderBy: { createdAt: 'desc' },
      include: { uploadedBy: true },
    });
    return docs.map((d) => ({
      id: d.id,
      fileName: d.fileName,
      fileUrl: d.fileUrl,
      mimeType: d.mimeType,
      fileSize: d.fileSize,
      category: d.category,
      uploadedByName: formatActorName(d.uploadedBy),
      uploadedById: d.uploadedById,
      createdAt: d.createdAt.toISOString(),
    }));
  }

  async uploadDocument(bookingId: string, userId: string, data: UploadDocumentInput) {
    const ctx = await assertWorkspaceAccess(bookingId, userId, WORKSPACE_PERMISSIONS.UPLOAD_DOCUMENTS);
    const doc = await prisma.workspaceDocument.create({
      data: {
        workspaceId: ctx.workspaceId,
        uploadedById: userId,
        fileName: data.fileName,
        fileUrl: data.fileUrl,
        mimeType: data.mimeType,
        fileSize: data.fileSize,
        category: data.category,
      },
      include: { uploadedBy: true },
    });

    await logWorkspaceActivity(
      ctx.workspaceId,
      userId,
      `${formatActorName(doc.uploadedBy)} uploaded ${data.fileName}`,
      'DOCUMENTS',
      { documentId: doc.id, category: data.category },
    );

    await this.notifyWorkspaceMembers(
      bookingId,
      userId,
      'WORKSPACE_DOCUMENT',
      'Document uploaded',
      `${formatActorName(doc.uploadedBy)} uploaded ${data.fileName}.`,
    );

    return {
      id: doc.id,
      fileName: doc.fileName,
      fileUrl: doc.fileUrl,
      mimeType: doc.mimeType,
      fileSize: doc.fileSize,
      category: doc.category,
      uploadedByName: formatActorName(doc.uploadedBy),
      createdAt: doc.createdAt.toISOString(),
    };
  }

  async updateSettings(bookingId: string, userId: string, data: WorkspaceSettingsInput) {
    const ctx = await assertWorkspaceAccess(bookingId, userId, WORKSPACE_PERMISSIONS.MANAGE_SETTINGS);
    const workspace = await prisma.eventWorkspace.findUniqueOrThrow({ where: { bookingId } });

    const currentSettings = (workspace.settings as Record<string, unknown>) || {};
    const nextSettings = {
      ...currentSettings,
      ...(data.notificationPreferences
        ? {
            notificationPreferences: {
              ...(currentSettings.notificationPreferences as object),
              ...data.notificationPreferences,
            },
          }
        : {}),
    };

    const updated = await prisma.eventWorkspace.update({
      where: { id: workspace.id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.imageUrl !== undefined && { imageUrl: data.imageUrl }),
        ...(data.privacy !== undefined && { privacy: data.privacy }),
        settings: nextSettings,
      },
    });

    const actor = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    await logWorkspaceActivity(
      ctx.workspaceId,
      userId,
      `${formatActorName(actor)} updated workspace settings`,
      'SETTINGS',
    );

    return {
      id: updated.id,
      name: updated.name,
      imageUrl: updated.imageUrl,
      privacy: updated.privacy,
      settings: updated.settings,
    };
  }

  async getMyPermissions(bookingId: string, userId: string) {
    const ctx = await resolveWorkspaceAccess(bookingId, userId);
    if (!ctx) return null;
    return {
      role: ctx.role,
      permissions: [...ctx.permissions],
      isOwner: ctx.isOwner,
    };
  }

  private async notifyWorkspaceMembers(
    bookingId: string,
    excludeUserId: string,
    type: 'WORKSPACE_NOTE' | 'WORKSPACE_DOCUMENT' | 'WORKSPACE_ACTIVITY',
    title: string,
    message: string,
  ) {
    const workspace = await prisma.eventWorkspace.findUnique({
      where: { bookingId },
      include: { members: { where: { status: 'ACTIVE' }, select: { userId: true } } },
    });
    if (!workspace) return;

    await Promise.all(
      workspace.members
        .filter((m) => m.userId !== excludeUserId)
        .map((m) =>
          notificationService.notify({
            userId: m.userId,
            type,
            title,
            message,
            data: { bookingId, workspaceId: workspace.id },
          }),
        ),
    );
  }
}

export const eventWorkspaceService = new EventWorkspaceService();

export async function bootstrapWorkspaceForBooking(bookingId: string) {
  return ensureWorkspaceForBooking(bookingId);
}
