import { prisma, LeadStatus, LeadSource, TaskStatus, TaskPriority, StaffStatus } from '@venue-manager/database';
import { generateLeadNumber } from '@venue-manager/utils';
import { AppError } from '../lib/errors';
import { businessScopeForUser, getAccessibleBusinessIds } from './owner-access';
import { notificationService } from './notification.service';

async function assertBusinessOwned(ownerId: string, businessId: string) {
  const ids = await getAccessibleBusinessIds(ownerId);
  if (!ids.includes(businessId)) throw AppError.notFound('Business not found');
  const business = await prisma.business.findFirst({
    where: { id: businessId, deletedAt: null },
  });
  if (!business) throw AppError.notFound('Business not found');
  return business;
}

export class OwnerCrmService {
  // ─── Leads (MasterEnquiry via EnquiryAssignment — shared SSOT with Lead Exec) ─
  async listLeads(ownerId: string, opts: { status?: string; q?: string; businessId?: string } = {}) {
    const { masterEnquiryService } = await import('./master-enquiry.service');
    return masterEnquiryService.listOwnerEnquiries(ownerId, opts);
  }

  async createLead(
    ownerId: string,
    data: {
      firstName: string;
      lastName?: string;
      phone: string;
      email?: string;
      source?: string;
      eventType?: string;
      eventDate?: string;
      guestCount?: number;
      budget?: number;
      notes?: string;
      businessId?: string;
      venueId?: string;
    },
  ) {
    const { masterEnquiryService } = await import('./master-enquiry.service');
    return masterEnquiryService.createOwnerWalkIn(ownerId, data);
  }

  async updateLead(
    ownerId: string,
    id: string,
    data: Partial<{
      status: string;
      notes: string;
      quotationAmount: number;
      followUpAt: string;
      lostReason: string;
      guestCount: number;
      budget: number;
    }>,
  ) {
    const { masterEnquiryService } = await import('./master-enquiry.service');
    return masterEnquiryService.updateOwnerEnquiry(ownerId, id, data);
  }

  async getLead(ownerId: string, id: string) {
    const { masterEnquiryService } = await import('./master-enquiry.service');
    return masterEnquiryService.getOwnerEnquiry(id, ownerId);
  }

  async convertLead(
    ownerId: string,
    id: string,
    data: {
      businessId?: string;
      venueId?: string;
      eventType?: string;
      eventDate: string;
      eventStartTime?: string;
      eventEndTime?: string;
      guestCount?: number;
      quotedAmount?: number;
      specialRequests?: string;
      internalNotes?: string;
    },
  ) {
    const { masterEnquiryService } = await import('./master-enquiry.service');
    return masterEnquiryService.convertOwnerEnquiry(ownerId, id, data);
  }

  // ─── Customers (from bookings) ──────────────────────────────────────────
  async listCustomers(ownerId: string, opts: { q?: string; businessId?: string } = {}) {
    const q = opts.q;
    const bookings = await prisma.booking.findMany({
      where: {
        deletedAt: null,
        ...(opts.businessId
          ? { businessId: opts.businessId, business: { ownerId } }
          : { business: { ownerId } }),
        ...(q
          ? {
              customer: {
                OR: [
                  { firstName: { contains: q, mode: 'insensitive' as const } },
                  { lastName: { contains: q, mode: 'insensitive' as const } },
                  { email: { contains: q, mode: 'insensitive' as const } },
                  { phone: { contains: q } },
                ],
              },
            }
          : {}),
      },
      include: {
        customer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            status: true,
            createdAt: true,
          },
        },
        payments: { where: { status: 'COMPLETED', deletedAt: null }, select: { amount: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const map = new Map<
      string,
      {
        id: string;
        firstName: string;
        lastName: string;
        email: string;
        phone: string | null;
        status: string;
        bookingCount: number;
        totalSpent: number;
        lastEventDate: string | null;
      }
    >();

    for (const b of bookings) {
      if (!b.customer) continue;
      const existing = map.get(b.customer.id);
      const spent = b.payments.reduce((s, p) => s + Number(p.amount), 0);
      if (!existing) {
        map.set(b.customer.id, {
          ...b.customer,
          bookingCount: 1,
          totalSpent: spent,
          lastEventDate: b.eventDate?.toISOString() ?? null,
        });
      } else {
        existing.bookingCount += 1;
        existing.totalSpent += spent;
        const prev = existing.lastEventDate ? new Date(existing.lastEventDate).getTime() : 0;
        const next = b.eventDate?.getTime() ?? 0;
        if (next > prev) existing.lastEventDate = b.eventDate?.toISOString() ?? null;
      }
    }

    return Array.from(map.values()).sort((a, b) => b.bookingCount - a.bookingCount);
  }

  // ─── Calendar ───────────────────────────────────────────────────────────
  async getCalendar(ownerId: string, from: string, to: string, businessId?: string) {
    const fromDate = new Date(from);
    const toDate = new Date(to);
    const businessFilter = businessId
      ? { id: businessId, ownerId, deletedAt: null }
      : { ownerId, deletedAt: null };

    const businesses = await prisma.business.findMany({
      where: businessFilter,
      select: { id: true, businessName: true },
    });
    const ids = businesses.map((b) => b.id);

    const [bookings, availability] = await Promise.all([
      prisma.booking.findMany({
        where: {
          deletedAt: null,
          businessId: { in: ids },
          eventDate: { gte: fromDate, lte: toDate },
        },
        include: {
          customer: { select: { firstName: true, lastName: true } },
          business: { select: { businessName: true } },
        },
        orderBy: { eventDate: 'asc' },
      }),
      prisma.businessAvailability.findMany({
        where: {
          businessId: { in: ids },
          date: { gte: fromDate, lte: toDate },
        },
        orderBy: { date: 'asc' },
      }),
    ]);

    return { businesses, bookings, availability };
  }

  // ─── Invoices ───────────────────────────────────────────────────────────
  async listInvoices(ownerId: string, opts: { status?: string; businessId?: string } = {}) {
    return prisma.invoice.findMany({
      where: {
        deletedAt: null,
        booking: {
          deletedAt: null,
          business: { ownerId, ...(opts.businessId ? { id: opts.businessId } : {}) },
        },
        ...(opts.status ? { status: opts.status as never } : {}),
      },
      include: {
        booking: {
          select: {
            bookingNumber: true,
            eventDate: true,
            customer: { select: { firstName: true, lastName: true, email: true } },
            business: { select: { businessName: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  // ─── Payments ───────────────────────────────────────────────────────────
  async listPayments(ownerId: string, opts: { status?: string; businessId?: string } = {}) {
    return prisma.payment.findMany({
      where: {
        deletedAt: null,
        booking: {
          deletedAt: null,
          business: { ownerId, ...(opts.businessId ? { id: opts.businessId } : {}) },
        },
        ...(opts.status ? { status: opts.status as never } : {}),
      },
      include: {
        booking: {
          select: {
            bookingNumber: true,
            business: { select: { businessName: true } },
          },
        },
        user: { select: { firstName: true, lastName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  // ─── Tasks ──────────────────────────────────────────────────────────────
  async listTasks(ownerId: string, opts: { status?: string; businessId?: string } = {}) {
    const scope = opts.businessId
      ? { businessId: opts.businessId, business: { ownerId } }
      : { business: { ownerId } };

    return prisma.task.findMany({
      where: {
        deletedAt: null,
        AND: [
          scope,
          ...(opts.status ? [{ status: opts.status as TaskStatus }] : []),
        ],
      },
      include: {
        business: { select: { businessName: true } },
        lead: { select: { leadNumber: true, firstName: true, lastName: true } },
      },
      orderBy: [{ status: 'asc' }, { dueAt: 'asc' }],
      take: 100,
    });
  }

  async createTask(
    ownerId: string,
    data: {
      title: string;
      description?: string;
      priority?: string;
      dueAt?: string;
      businessId?: string;
      leadId?: string;
    },
  ) {
    if (data.businessId) await assertBusinessOwned(ownerId, data.businessId);
    return prisma.task.create({
      data: {
        title: data.title,
        description: data.description,
        priority: (data.priority as TaskPriority) || TaskPriority.MEDIUM,
        dueAt: data.dueAt ? new Date(data.dueAt) : undefined,
        businessId: data.businessId,
        leadId: data.leadId,
        assigneeId: ownerId,
      },
    });
  }

  async updateTask(
    ownerId: string,
    id: string,
    data: Partial<{ status: string; priority: string; title: string; dueAt: string }>,
  ) {
    const task = await prisma.task.findFirst({
      where: {
        id,
        deletedAt: null,
        OR: [{ assigneeId: ownerId }, { business: { ownerId } }],
      },
    });
    if (!task) throw AppError.notFound('Task not found');

    const status = data.status as TaskStatus | undefined;
    return prisma.task.update({
      where: { id },
      data: {
        title: data.title,
        status,
        priority: data.priority as TaskPriority | undefined,
        dueAt: data.dueAt ? new Date(data.dueAt) : undefined,
        completedAt: status === TaskStatus.COMPLETED ? new Date() : undefined,
      },
    });
  }

  // ─── Staff ──────────────────────────────────────────────────────────────
  async listStaff(ownerId: string, businessId?: string) {
    return prisma.businessStaff.findMany({
      where: {
        deletedAt: null,
        business: { ownerId, deletedAt: null },
        ...(businessId ? { businessId } : {}),
      },
      include: { business: { select: { businessName: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createStaff(
    ownerId: string,
    data: {
      businessId: string;
      name: string;
      email?: string;
      phone?: string;
      role?: string;
      notes?: string;
    },
  ) {
    await assertBusinessOwned(ownerId, data.businessId);
    return prisma.businessStaff.create({
      data: {
        businessId: data.businessId,
        name: data.name,
        email: data.email,
        phone: data.phone,
        role: data.role || 'STAFF',
        notes: data.notes,
      },
      include: { business: { select: { businessName: true } } },
    });
  }

  async updateStaff(
    ownerId: string,
    id: string,
    data: Partial<{ name: string; role: string; status: string; phone: string; email: string }>,
  ) {
    const row = await prisma.businessStaff.findFirst({
      where: { id, deletedAt: null, business: { ownerId } },
    });
    if (!row) throw AppError.notFound('Staff member not found');
    return prisma.businessStaff.update({
      where: { id },
      data: {
        name: data.name,
        role: data.role,
        phone: data.phone,
        email: data.email,
        status: data.status as StaffStatus | undefined,
      },
    });
  }

  // ─── Inventory ──────────────────────────────────────────────────────────
  async listInventory(ownerId: string, businessId?: string) {
    return prisma.inventoryItem.findMany({
      where: {
        deletedAt: null,
        business: { ownerId, deletedAt: null },
        ...(businessId ? { businessId } : {}),
      },
      include: { business: { select: { businessName: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async createInventory(
    ownerId: string,
    data: {
      businessId: string;
      name: string;
      sku?: string;
      category?: string;
      quantity?: number;
      unit?: string;
      reorderLevel?: number;
      unitCost?: number;
      notes?: string;
    },
  ) {
    await assertBusinessOwned(ownerId, data.businessId);
    return prisma.inventoryItem.create({
      data: {
        businessId: data.businessId,
        name: data.name,
        sku: data.sku,
        category: data.category || 'General',
        quantity: data.quantity ?? 0,
        unit: data.unit || 'pcs',
        reorderLevel: data.reorderLevel,
        unitCost: data.unitCost,
        notes: data.notes,
      },
    });
  }

  async updateInventory(
    ownerId: string,
    id: string,
    data: Partial<{ quantity: number; reorderLevel: number; name: string; category: string; notes: string }>,
  ) {
    const row = await prisma.inventoryItem.findFirst({
      where: { id, deletedAt: null, business: { ownerId } },
    });
    if (!row) throw AppError.notFound('Inventory item not found');
    return prisma.inventoryItem.update({ where: { id }, data });
  }

  // ─── Reports ────────────────────────────────────────────────────────────
  async getReports(ownerId: string, days = 30, businessId?: string) {
    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    const businessScope = await businessScopeForUser(ownerId, businessId);
    const bookingScope = { business: businessScope };

    const [payments, bookings, leads] = await Promise.all([
      prisma.payment.findMany({
        where: {
          status: 'COMPLETED',
          deletedAt: null,
          paidAt: { gte: since },
          booking: bookingScope,
        },
        select: {
          amount: true,
          paidAt: true,
          booking: { select: { businessId: true, business: { select: { businessName: true } } } },
        },
      }),
      prisma.booking.findMany({
        where: {
          deletedAt: null,
          createdAt: { gte: since },
          ...bookingScope,
        },
        select: { id: true, status: true, businessId: true, eventDate: true },
      }),
      prisma.lead.count({
        where: {
          deletedAt: null,
          createdAt: { gte: since },
          business: businessScope,
        },
      }),
    ]);

    const gmv = payments.reduce((s, p) => s + Number(p.amount), 0);
    const byDay = new Map<string, number>();
    for (let i = 0; i < days; i++) {
      const d = new Date(since);
      d.setDate(since.getDate() + i);
      byDay.set(d.toISOString().slice(0, 10), 0);
    }
    for (const p of payments) {
      if (!p.paidAt) continue;
      const key = p.paidAt.toISOString().slice(0, 10);
      byDay.set(key, (byDay.get(key) || 0) + Number(p.amount));
    }

    const byBusiness = new Map<string, { name: string; revenue: number; bookings: number }>();
    for (const p of payments) {
      const id = p.booking.businessId;
      if (!id) continue;
      const name = p.booking.business?.businessName || 'Business';
      const cur = byBusiness.get(id) || { name, revenue: 0, bookings: 0 };
      cur.revenue += Number(p.amount);
      byBusiness.set(id, cur);
    }
    for (const b of bookings) {
      if (!b.businessId) continue;
      const cur = byBusiness.get(b.businessId) || { name: 'Business', revenue: 0, bookings: 0 };
      cur.bookings += 1;
      byBusiness.set(b.businessId, cur);
    }

    const confirmed = bookings.filter((b) =>
      ['CONFIRMED', 'PARTIALLY_PAID', 'FULLY_PAID', 'COMPLETED'].includes(b.status),
    ).length;

    return {
      days,
      kpis: {
        gmv,
        bookingCount: bookings.length,
        confirmedBookings: confirmed,
        leadCount: leads,
        conversionRate: leads > 0 ? Math.round((confirmed / leads) * 1000) / 10 : 0,
      },
      revenueSeries: Array.from(byDay.entries()).map(([date, value]) => ({ date, value })),
      byBusiness: Array.from(byBusiness.values()).sort((a, b) => b.revenue - a.revenue),
    };
  }

  // ─── Settings (owner businesses profile) ────────────────────────────────
  async listSettingsBusinesses(ownerId: string) {
    return prisma.business.findMany({
      where: { ownerId, deletedAt: null },
      orderBy: { businessName: 'asc' },
      select: {
        id: true,
        businessName: true,
        status: true,
        ownerName: true,
        ownerEmail: true,
        ownerPhone: true,
        primaryContactName: true,
        primaryContactPhone: true,
        gstNumber: true,
        panNumber: true,
        bankAccountName: true,
        bankAccountNumber: true,
        bankIfsc: true,
        cancellationPolicy: true,
        terms: true,
        operatingHours: true,
        address: true,
        city: true,
        state: true,
        pincode: true,
      },
    });
  }
}

export const ownerCrmService = new OwnerCrmService();
