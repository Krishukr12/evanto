import { prisma } from '@venue-manager/database';
import { sideToOwnerType, WORKSPACE_PERMISSIONS } from '@venue-manager/validation';
import { AppError } from '../lib/errors';
import { notificationService } from './notification.service';
import {
  assertWorkspaceAccess,
  formatActorName,
  logWorkspaceActivity,
} from './workspace-access.service';
import type { CreateGuestInput, GuestListQuery, UpdateGuestInput } from '@venue-manager/validation';

export const INVITATION_TEMPLATES = [
  {
    id: 'classic-gold',
    name: 'Classic Gold',
    description: 'Elegant serif typography with warm gold accents',
    accent: '#B8956B',
    style: 'formal',
    supportsPhoto: true,
    previewTagline: 'Together with their families',
  },
  {
    id: 'modern-minimal',
    name: 'Modern Minimal',
    description: 'Clean layout with generous whitespace',
    accent: '#2C2C2C',
    style: 'minimal',
    supportsPhoto: true,
    previewTagline: 'Request the pleasure of your company',
  },
  {
    id: 'floral-heritage',
    name: 'Floral Heritage',
    description: 'Traditional motifs with rich maroon palette',
    accent: '#8B2942',
    style: 'traditional',
    supportsPhoto: true,
    previewTagline: 'Bless us with your gracious presence',
  },
  {
    id: 'contemporary-blush',
    name: 'Contemporary Blush',
    description: 'Soft blush tones with modern sans-serif',
    accent: '#D4A5A5',
    style: 'contemporary',
    supportsPhoto: true,
    previewTagline: 'Celebrate love with us',
  },
] as const;

const CSV_HEADERS = [
  'fullName',
  'phone',
  'email',
  'side',
  'category',
  'familyMembers',
  'mealPreference',
  'parkingRequired',
  'roomRequired',
  'notes',
] as const;

async function assertBookingAccess(bookingId: string, userId: string, permission = WORKSPACE_PERMISSIONS.MANAGE_GUESTS) {
  return assertWorkspaceAccess(bookingId, userId, permission);
}

function mapGuest(g: {
  id: string;
  bookingId: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  side: string;
  category: string;
  guestOwnerType: string;
  familyGroup: string | null;
  relationship: string | null;
  addedById: string | null;
  familyMembers: number;
  mealPreference: string;
  parkingRequired: boolean;
  roomRequired: boolean;
  notes: string | null;
  rsvpStatus: string;
  invitationStatus: string;
  invitationTemplateId: string | null;
  qrToken: string;
  checkedIn: boolean;
  checkedInAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  addedBy?: { firstName: string; lastName: string } | null;
}) {
  return {
    id: g.id,
    bookingId: g.bookingId,
    fullName: g.fullName,
    phone: g.phone,
    email: g.email,
    side: g.side,
    category: g.category,
    guestOwnerType: g.guestOwnerType,
    familyGroup: g.familyGroup,
    relationship: g.relationship,
    addedById: g.addedById,
    addedByName: g.addedBy ? formatActorName(g.addedBy) : null,
    familyMembers: g.familyMembers,
    mealPreference: g.mealPreference,
    parkingRequired: g.parkingRequired,
    roomRequired: g.roomRequired,
    notes: g.notes,
    rsvpStatus: g.rsvpStatus,
    invitationStatus: g.invitationStatus,
    invitationTemplateId: g.invitationTemplateId,
    qrToken: g.qrToken,
    checkedIn: g.checkedIn,
    checkedInAt: g.checkedInAt,
    isVip: g.category === 'VIP',
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
  };
}

function parseBool(val: string | undefined) {
  if (!val) return false;
  const v = val.trim().toLowerCase();
  return v === 'true' || v === 'yes' || v === '1' || v === 'y';
}

function parseCsvRows(content: string): string[][] {
  const rows: string[][] = [];
  let current = '';
  let row: string[] = [];
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    const next = content[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === ',' && !inQuotes) {
      row.push(current.trim());
      current = '';
      continue;
    }

    if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') i++;
      row.push(current.trim());
      current = '';
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      continue;
    }

    current += char;
  }

  if (current.length || row.length) {
    row.push(current.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }

  return rows;
}

function rowToGuestInput(headers: string[], values: string[], rowNum: number) {
  const errors: string[] = [];
  const record: Record<string, string> = {};
  headers.forEach((h, i) => {
    record[h.trim()] = values[i]?.trim() ?? '';
  });

  const fullName = record.fullName || record.name || record['Full Name'];
  if (!fullName || fullName.length < 2) errors.push(`Row ${rowNum}: Full name is required`);

  const side = (record.side || 'BRIDE').toUpperCase();
  if (!['BRIDE', 'GROOM', 'BOTH', 'OTHER'].includes(side)) {
    errors.push(`Row ${rowNum}: Invalid side "${record.side}"`);
  }

  const category = (record.category || 'FRIENDS').toUpperCase();
  if (!['FAMILY', 'FRIENDS', 'VIP', 'KIDS', 'VENDOR', 'OTHERS'].includes(category)) {
    errors.push(`Row ${rowNum}: Invalid category "${record.category}"`);
  }

  const meal = (record.mealPreference || record.meal || 'VEG').toUpperCase().replace('-', '_');
  const mealMap: Record<string, string> = {
    VEG: 'VEG',
    NON_VEG: 'NON_VEG',
    NONVEG: 'NON_VEG',
    VEGAN: 'VEGAN',
    JAIN: 'JAIN',
    KIDS: 'KIDS_MEAL',
    KIDS_MEAL: 'KIDS_MEAL',
    NONE: 'NONE',
  };
  const mealPreference = mealMap[meal] || 'VEG';
  if (!mealMap[meal] && record.mealPreference) {
    errors.push(`Row ${rowNum}: Invalid meal preference "${record.mealPreference}"`);
  }

  const familyMembers = Number(record.familyMembers || record.family || 1);
  if (!Number.isFinite(familyMembers) || familyMembers < 1 || familyMembers > 20) {
    errors.push(`Row ${rowNum}: familyMembers must be 1–20`);
  }

  if (record.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email)) {
    errors.push(`Row ${rowNum}: Invalid email`);
  }

  const input: CreateGuestInput = {
    fullName: fullName || '',
    phone: record.phone || undefined,
    email: record.email || undefined,
    side: side as CreateGuestInput['side'],
    category: category as CreateGuestInput['category'],
    familyMembers,
    mealPreference: mealPreference as CreateGuestInput['mealPreference'],
    parkingRequired: parseBool(record.parkingRequired || record.parking),
    roomRequired: parseBool(record.roomRequired || record.room),
    notes: record.notes || undefined,
  };

  return { input, errors, rowNum };
}

export class GuestManagementService {
  async getAnalytics(bookingId: string, customerId: string) {
    await assertBookingAccess(bookingId, customerId);

    const guests = await prisma.eventGuest.findMany({
      where: { bookingId, deletedAt: null },
    });

    const total = guests.length;
    const confirmed = guests.filter((g) => g.rsvpStatus === 'ACCEPTED').length;
    const pending = guests.filter((g) => g.rsvpStatus === 'PENDING').length;
    const declined = guests.filter((g) => g.rsvpStatus === 'DECLINED').length;
    const maybe = guests.filter((g) => g.rsvpStatus === 'MAYBE').length;
    const checkedIn = guests.filter((g) => g.checkedIn).length;
    const vip = guests.filter((g) => g.category === 'VIP').length;
    const invitationsSent = guests.filter((g) => g.invitationStatus !== 'NOT_SENT').length;
    const parkingRequests = guests.filter((g) => g.parkingRequired).length;
    const roomRequests = guests.filter((g) => g.roomRequired).length;

    const mealCounts = guests.reduce(
      (acc, g) => {
        acc[g.mealPreference] = (acc[g.mealPreference] || 0) + g.familyMembers;
        return acc;
      },
      {} as Record<string, number>,
    );

    const attendanceForecast = guests
      .filter((g) => g.rsvpStatus === 'ACCEPTED' || g.rsvpStatus === 'MAYBE')
      .reduce((sum, g) => sum + g.familyMembers, 0);

    const rsvpRate = total > 0 ? Math.round(((confirmed + declined + maybe) / total) * 100) : 0;

    return {
      summary: {
        totalGuests: total,
        confirmed,
        pending,
        declined,
        checkedIn,
        vipGuests: vip,
        maybe,
      },
      analytics: {
        totalInvitations: invitationsSent,
        rsvpRate,
        attendanceForecast,
        vipCount: vip,
        mealCounts,
        parkingRequests,
        roomRequests,
        rsvpBreakdown: { accepted: confirmed, declined, pending, maybe },
        sideBreakdown: {
          brideGuests: guests
            .filter((g) => g.guestOwnerType === 'BRIDE_SIDE' || g.side === 'BRIDE')
            .reduce((s, g) => s + g.familyMembers, 0),
          groomGuests: guests
            .filter((g) => g.guestOwnerType === 'GROOM_SIDE' || g.side === 'GROOM')
            .reduce((s, g) => s + g.familyMembers, 0),
          combinedGuests: guests
            .filter((g) => g.guestOwnerType === 'BOTH_FAMILIES' || g.side === 'BOTH')
            .reduce((s, g) => s + g.familyMembers, 0),
          vipGuests: guests.filter((g) => g.guestOwnerType === 'VIP' || g.category === 'VIP').length,
          vendorGuests: guests.filter((g) => g.guestOwnerType === 'VENDOR').length,
        },
      },
    };
  }

  async listGuests(bookingId: string, customerId: string, query: GuestListQuery) {
    await assertBookingAccess(bookingId, customerId);

    const where: Record<string, unknown> = { bookingId, deletedAt: null };

    if (query.search) {
      where.OR = [
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search } },
      ];
    }
    if (query.side) where.side = query.side;
    if (query.category) where.category = query.category;
    if (query.rsvpStatus) where.rsvpStatus = query.rsvpStatus;
    if (query.invitationStatus) where.invitationStatus = query.invitationStatus;
    if (query.guestOwnerType) where.guestOwnerType = query.guestOwnerType;

    const [total, guests] = await Promise.all([
      prisma.eventGuest.count({ where }),
      prisma.eventGuest.findMany({
        where,
        orderBy: { [query.sortBy]: query.sortOrder },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: { addedBy: { select: { firstName: true, lastName: true } } },
      }),
    ]);

    return {
      data: guests.map(mapGuest),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit),
        hasNext: query.page * query.limit < total,
        hasPrev: query.page > 1,
      },
    };
  }

  async getGuest(bookingId: string, customerId: string, guestId: string) {
    await assertBookingAccess(bookingId, customerId);

    const guest = await prisma.eventGuest.findFirst({
      where: { id: guestId, bookingId, deletedAt: null },
    });
    if (!guest) throw AppError.notFound('Guest not found');

    return {
      ...mapGuest(guest),
      qrPayload: {
        guestId: guest.id,
        guestName: guest.fullName,
        eventId: bookingId,
        token: guest.qrToken,
      },
    };
  }

  async createGuest(bookingId: string, customerId: string, data: CreateGuestInput) {
    const ctx = await assertBookingAccess(bookingId, customerId);
    const guestOwnerType =
      data.guestOwnerType ??
      (data.category === 'VIP' ? 'VIP' : data.category === 'VENDOR' ? 'VENDOR' : sideToOwnerType(data.side ?? 'BRIDE'));

    const guest = await prisma.eventGuest.create({
      data: {
        bookingId,
        fullName: data.fullName,
        phone: data.phone || null,
        email: data.email || null,
        side: data.side,
        category: data.category,
        guestOwnerType,
        familyGroup: data.familyGroup || null,
        relationship: data.relationship || null,
        addedById: customerId,
        familyMembers: data.familyMembers,
        mealPreference: data.mealPreference,
        parkingRequired: data.parkingRequired,
        roomRequired: data.roomRequired,
        notes: data.notes || null,
      },
      include: { addedBy: { select: { firstName: true, lastName: true } } },
    });

    const actor = await prisma.user.findUniqueOrThrow({ where: { id: customerId } });
    await logWorkspaceActivity(
      ctx.workspaceId,
      customerId,
      `${formatActorName(actor)} added guest ${guest.fullName}`,
      'GUESTS',
      { guestId: guest.id, guestOwnerType },
    );

    await notificationService.notify({
      userId: customerId,
      type: 'GUEST_ADDED',
      title: 'Guest added',
      message: `${guest.fullName} was added to the guest list.`,
      data: { bookingId, guestId: guest.id },
    });

    return mapGuest(guest);
  }

  async updateGuest(bookingId: string, customerId: string, guestId: string, data: UpdateGuestInput) {
    await assertBookingAccess(bookingId, customerId);

    const existing = await prisma.eventGuest.findFirst({
      where: { id: guestId, bookingId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Guest not found');

    const guest = await prisma.eventGuest.update({
      where: { id: guestId },
      data: {
        ...(data.fullName !== undefined && { fullName: data.fullName }),
        ...(data.phone !== undefined && { phone: data.phone || null }),
        ...(data.email !== undefined && { email: data.email || null }),
        ...(data.side !== undefined && {
          side: data.side,
          ...(data.guestOwnerType === undefined && {
            guestOwnerType: sideToOwnerType(data.side),
          }),
        }),
        ...(data.category !== undefined && { category: data.category }),
        ...(data.guestOwnerType !== undefined && { guestOwnerType: data.guestOwnerType }),
        ...(data.familyGroup !== undefined && { familyGroup: data.familyGroup || null }),
        ...(data.relationship !== undefined && { relationship: data.relationship || null }),
        ...(data.familyMembers !== undefined && { familyMembers: data.familyMembers }),
        ...(data.mealPreference !== undefined && { mealPreference: data.mealPreference }),
        ...(data.parkingRequired !== undefined && { parkingRequired: data.parkingRequired }),
        ...(data.roomRequired !== undefined && { roomRequired: data.roomRequired }),
        ...(data.notes !== undefined && { notes: data.notes || null }),
        ...(data.rsvpStatus !== undefined && { rsvpStatus: data.rsvpStatus }),
        ...(data.invitationStatus !== undefined && { invitationStatus: data.invitationStatus }),
        ...(data.checkedIn !== undefined && {
          checkedIn: data.checkedIn,
          checkedInAt: data.checkedIn ? new Date() : null,
        }),
      },
    });

    if (data.rsvpStatus && data.rsvpStatus !== existing.rsvpStatus) {
      await notificationService.notify({
        userId: customerId,
        type: 'RSVP_RECEIVED',
        title: 'RSVP updated',
        message: `${guest.fullName} RSVP: ${data.rsvpStatus.replace(/_/g, ' ').toLowerCase()}.`,
        data: { bookingId, guestId: guest.id },
      });
    } else {
      await notificationService.notify({
        userId: customerId,
        type: 'GUEST_UPDATED',
        title: 'Guest updated',
        message: `${guest.fullName}'s details were updated.`,
        data: { bookingId, guestId: guest.id },
      });
    }

    return mapGuest(guest);
  }

  async deleteGuest(bookingId: string, customerId: string, guestId: string) {
    const ctx = await assertBookingAccess(bookingId, customerId, WORKSPACE_PERMISSIONS.DELETE_GUESTS);

    const existing = await prisma.eventGuest.findFirst({
      where: { id: guestId, bookingId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Guest not found');

    await prisma.eventGuest.update({
      where: { id: guestId },
      data: { deletedAt: new Date() },
    });

    const actor = await prisma.user.findUniqueOrThrow({ where: { id: customerId } });
    await logWorkspaceActivity(
      ctx.workspaceId,
      customerId,
      `${formatActorName(actor)} removed guest ${existing.fullName}`,
      'GUESTS',
      { guestId },
    );

    return { success: true };
  }

  validateBulkImport(content: string, filename: string) {
    const rows = parseCsvRows(content);
    if (rows.length < 2) {
      return { valid: false, errors: ['File must contain a header row and at least one data row'], preview: [] };
    }

    const headerRow = rows[0]!.map((h) => h.trim());
    const normalizedHeaders = headerRow.map((h) => {
      const lower = h.toLowerCase().replace(/\s+/g, '');
      const map: Record<string, string> = {
        fullname: 'fullName',
        name: 'fullName',
        phonenumber: 'phone',
        phone: 'phone',
        email: 'email',
        side: 'side',
        category: 'category',
        familymembers: 'familyMembers',
        family: 'familyMembers',
        mealpreference: 'mealPreference',
        meal: 'mealPreference',
        parkingrequired: 'parkingRequired',
        parking: 'parkingRequired',
        roomrequired: 'roomRequired',
        room: 'roomRequired',
        notes: 'notes',
      };
      return map[lower] || h;
    });

    const missing = CSV_HEADERS.filter((h) => h !== 'notes' && h !== 'email' && h !== 'phone' && !normalizedHeaders.includes(h));
    const errors: string[] = [];
    if (!normalizedHeaders.includes('fullName') && !normalizedHeaders.some((h) => h === 'name')) {
      errors.push('Missing required column: fullName (or name)');
    }
    if (missing.length > 0 && errors.length === 0) {
      // lenient — only fullName required
    }

    const preview: Array<{ row: number; input: CreateGuestInput; errors: string[] }> = [];

    for (let i = 1; i < rows.length; i++) {
      const { input, errors: rowErrors } = rowToGuestInput(normalizedHeaders, rows[i]!, i + 1);
      if (rowErrors.length) errors.push(...rowErrors);
      preview.push({ row: i + 1, input, errors: rowErrors });
    }

    return {
      valid: errors.length === 0,
      errors,
      preview: preview.slice(0, 10),
      totalRows: rows.length - 1,
    };
  }

  async importGuests(bookingId: string, customerId: string, content: string) {
    const validation = this.validateBulkImport(content, 'import.csv');
    if (!validation.valid) {
      throw AppError.badRequest(`Validation failed: ${validation.errors.slice(0, 5).join('; ')}`);
    }

    await assertBookingAccess(bookingId, customerId);

    const rows = parseCsvRows(content);
    const headerRow = rows[0]!.map((h) => h.trim());
    const normalizedHeaders = headerRow.map((h) => {
      const lower = h.toLowerCase().replace(/\s+/g, '');
      const map: Record<string, string> = {
        fullname: 'fullName', name: 'fullName', phone: 'phone', phonenumber: 'phone',
        email: 'email', side: 'side', category: 'category', familymembers: 'familyMembers',
        family: 'familyMembers', mealpreference: 'mealPreference', meal: 'mealPreference',
        parkingrequired: 'parkingRequired', parking: 'parkingRequired',
        roomrequired: 'roomRequired', room: 'roomRequired', notes: 'notes',
      };
      return map[lower] || h;
    });

    const created = [];
    for (let i = 1; i < rows.length; i++) {
      const { input, errors } = rowToGuestInput(normalizedHeaders, rows[i]!, i + 1);
      if (errors.length) continue;
      const guest = await prisma.eventGuest.create({
        data: {
          bookingId,
          fullName: input.fullName,
          phone: input.phone || null,
          email: input.email || null,
          side: input.side,
          category: input.category,
          familyMembers: input.familyMembers,
          mealPreference: input.mealPreference,
          parkingRequired: input.parkingRequired,
          roomRequired: input.roomRequired,
          notes: input.notes || null,
        },
      });
      created.push(mapGuest(guest));
    }

    if (created.length > 0) {
      await notificationService.notify({
        userId: customerId,
        type: 'GUEST_ADDED',
        title: 'Bulk import complete',
        message: `${created.length} guests imported successfully.`,
        data: { bookingId, count: created.length },
      });
    }

    return { imported: created.length, guests: created };
  }

  getInvitationTemplates() {
    return INVITATION_TEMPLATES;
  }

  async sendInvitations(
    bookingId: string,
    customerId: string,
    params: { guestIds: string[]; templateId: string; channel: string; personalMessage?: string },
  ) {
    await assertBookingAccess(bookingId, customerId);

    const template = INVITATION_TEMPLATES.find((t) => t.id === params.templateId);
    if (!template) throw AppError.badRequest('Invalid invitation template');

    const guests = await prisma.eventGuest.findMany({
      where: { id: { in: params.guestIds }, bookingId, deletedAt: null },
    });

    if (guests.length === 0) throw AppError.badRequest('No valid guests selected');

    const updated = await prisma.$transaction(
      guests.map((g) =>
        prisma.eventGuest.update({
          where: { id: g.id },
          data: {
            invitationStatus: 'SENT',
            invitationTemplateId: params.templateId,
          },
        }),
      ),
    );

    await notificationService.notify({
      userId: customerId,
      type: 'INVITATION_SENT',
      title: 'Invitations sent',
      message: `${updated.length} invitation(s) queued via ${params.channel} (placeholder).`,
      data: { bookingId, templateId: params.templateId, channel: params.channel },
    });

    return {
      sent: updated.length,
      channel: params.channel,
      template,
      message: 'Invitations queued — WhatsApp, Email, and SMS integration coming soon.',
      guests: updated.map(mapGuest),
    };
  }
}

export const guestManagementService = new GuestManagementService();
