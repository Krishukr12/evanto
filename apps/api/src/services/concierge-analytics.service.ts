import {
  ConciergeLeadStatus,
  ConciergeNegotiationEntryType,
  ConciergeSiteVisitStatus,
  Prisma,
  UserRole,
  prisma,
} from '@venue-manager/database';

const OPEN_STATUSES: ConciergeLeadStatus[] = [
  'NEW',
  'ASSIGNED',
  'CONTACTED',
  'CUSTOMER_INTERESTED',
  'VENUE_SHORTLISTED',
  'NEGOTIATION',
  'WAITING_FOR_CUSTOMER',
  'WAITING_FOR_VENUE',
];

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function daysAgo(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return startOfDay(d);
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

function personName(u: { firstName: string; lastName: string }) {
  return `${u.firstName} ${u.lastName}`.trim();
}

function csvEscape(value: string) {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function revenueFromLead(row: {
  budget?: unknown;
  convertedBooking?: { totalAmount?: unknown } | null;
}) {
  if (row.convertedBooking?.totalAmount != null) {
    return Number(row.convertedBooking.totalAmount);
  }
  return row.budget != null ? Number(row.budget) : 0;
}

export class ConciergeAnalyticsService {
  async getAnalytics(opts: { days?: number; executiveId?: string } = {}) {
    const days = Math.min(Math.max(opts.days ?? 30, 7), 365);
    const since = daysAgo(days);
    const now = new Date();

    const baseWhere: Prisma.ConciergeLeadWhereInput = {
      deletedAt: null,
      ...(opts.executiveId ? { currentAssigneeId: opts.executiveId } : {}),
    };

    const createdWhere: Prisma.ConciergeLeadWhereInput = {
      ...baseWhere,
      createdAt: { gte: since },
    };

    const visitWhere: Prisma.ConciergeLeadSiteVisitWhereInput = {
      createdAt: { gte: since },
      lead: {
        deletedAt: null,
        ...(opts.executiveId ? { currentAssigneeId: opts.executiveId } : {}),
      },
    };

    const negotiationWhere: Prisma.ConciergeLeadNegotiationLogWhereInput = {
      createdAt: { gte: since },
      lead: {
        deletedAt: null,
        ...(opts.executiveId ? { currentAssigneeId: opts.executiveId } : {}),
      },
    };

    const followUpBase = {
      ...(opts.executiveId ? { assigneeId: opts.executiveId } : {}),
      lead: { deletedAt: null },
    };

    const [
      totalCreated,
      open,
      won,
      lost,
      byStatus,
      confirmedLeads,
      pendingFollowUps,
      completedFollowUps,
      missedFollowUps,
      overduePending,
      executives,
      createdRows,
      confirmedRows,
      lostRows,
      siteVisitsByStatus,
      negotiationByType,
      leadsInNegotiation,
      followUpsByReason,
      lostReasonRows,
    ] = await Promise.all([
      prisma.conciergeLead.count({ where: createdWhere }),
      prisma.conciergeLead.count({
        where: { ...baseWhere, status: { in: OPEN_STATUSES } },
      }),
      prisma.conciergeLead.count({
        where: {
          ...baseWhere,
          status: 'BOOKING_CONFIRMED',
          updatedAt: { gte: since },
        },
      }),
      prisma.conciergeLead.count({
        where: {
          ...baseWhere,
          status: { in: ['LOST', 'CANCELLED', 'SPAM'] },
          updatedAt: { gte: since },
        },
      }),
      prisma.conciergeLead.groupBy({
        by: ['status'],
        where: baseWhere,
        _count: { _all: true },
      }),
      prisma.conciergeLead.findMany({
        where: {
          ...baseWhere,
          status: 'BOOKING_CONFIRMED',
          updatedAt: { gte: since },
        },
        select: {
          id: true,
          budget: true,
          currentAssigneeId: true,
          convertedBooking: { select: { totalAmount: true } },
        },
      }),
      prisma.conciergeLeadFollowUp.count({
        where: { status: 'PENDING', ...followUpBase },
      }),
      prisma.conciergeLeadFollowUp.count({
        where: {
          status: 'COMPLETED',
          completedAt: { gte: since },
          ...followUpBase,
        },
      }),
      prisma.conciergeLeadFollowUp.count({
        where: {
          status: 'MISSED',
          updatedAt: { gte: since },
          ...followUpBase,
        },
      }),
      prisma.conciergeLeadFollowUp.count({
        where: {
          status: 'PENDING',
          dueAt: { lt: now },
          ...followUpBase,
        },
      }),
      opts.executiveId
        ? Promise.resolve([])
        : prisma.user.findMany({
            where: {
              role: UserRole.LEAD_EXECUTIVE,
              deletedAt: null,
            },
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              status: true,
              leadExecutiveProfile: {
                select: { city: true, status: true },
              },
              employee: {
                select: { employeeCode: true },
              },
            },
            orderBy: { firstName: 'asc' },
          }),
      prisma.conciergeLead.findMany({
        where: createdWhere,
        select: { createdAt: true },
      }),
      prisma.conciergeLead.findMany({
        where: {
          ...baseWhere,
          status: 'BOOKING_CONFIRMED',
          updatedAt: { gte: since },
        },
        select: { updatedAt: true },
      }),
      prisma.conciergeLead.findMany({
        where: {
          ...baseWhere,
          status: { in: ['LOST', 'CANCELLED', 'SPAM'] },
          updatedAt: { gte: since },
        },
        select: { updatedAt: true },
      }),
      prisma.conciergeLeadSiteVisit.groupBy({
        by: ['status'],
        where: visitWhere,
        _count: { _all: true },
      }),
      prisma.conciergeLeadNegotiationLog.groupBy({
        by: ['entryType'],
        where: negotiationWhere,
        _count: { _all: true },
      }),
      prisma.conciergeLead.count({
        where: { ...baseWhere, status: 'NEGOTIATION' },
      }),
      prisma.conciergeLeadFollowUp.groupBy({
        by: ['reason'],
        where: {
          createdAt: { gte: since },
          reason: { not: null },
          ...followUpBase,
        },
        _count: { _all: true },
      }),
      prisma.conciergeLead.findMany({
        where: {
          ...baseWhere,
          status: { in: ['LOST', 'CANCELLED'] },
          updatedAt: { gte: since },
          lostReason: { not: null },
        },
        select: { lostReason: true },
        take: 500,
      }),
    ]);

    const revenueConfirmed = confirmedLeads.reduce(
      (sum, row) => sum + revenueFromLead(row),
      0,
    );

    const closed = won + lost;
    const conversionRate = closed > 0 ? round1((won / closed) * 100) : 0;
    const followUpDenom = completedFollowUps + missedFollowUps;
    const followUpCompliance =
      followUpDenom > 0 ? round1((completedFollowUps / followUpDenom) * 100) : 100;

    const funnel = Object.values(ConciergeLeadStatus).map((status) => ({
      status,
      count: byStatus.find((r) => r.status === status)?._count._all ?? 0,
    }));

    const visitCount = (status: ConciergeSiteVisitStatus) =>
      siteVisitsByStatus.find((r) => r.status === status)?._count._all ?? 0;

    const siteVisits = {
      scheduled: visitCount('SCHEDULED'),
      completed: visitCount('COMPLETED'),
      cancelled: visitCount('CANCELLED'),
      noShow: visitCount('NO_SHOW'),
      total: siteVisitsByStatus.reduce((sum, r) => sum + r._count._all, 0),
    };

    const negotiations = {
      totalLogs: negotiationByType.reduce((sum, r) => sum + r._count._all, 0),
      leadsInNegotiation,
      byEntryType: Object.values(ConciergeNegotiationEntryType).map((entryType) => ({
        entryType,
        count:
          negotiationByType.find((r) => r.entryType === entryType)?._count._all ?? 0,
      })),
    };

    const followUpReasons = followUpsByReason
      .filter((r) => r.reason)
      .map((r) => ({
        reason: r.reason as string,
        count: r._count._all,
      }))
      .sort((a, b) => b.count - a.count);

    const lostReasonMap = new Map<string, number>();
    for (const row of lostReasonRows) {
      const key = (row.lostReason || '').trim() || 'Unspecified';
      lostReasonMap.set(key, (lostReasonMap.get(key) || 0) + 1);
    }
    const lostReasons = [...lostReasonMap.entries()]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const byAssigneeWon = new Map<string, number>();
    const byAssigneeRevenue = new Map<string, number>();
    for (const row of confirmedLeads) {
      if (!row.currentAssigneeId) continue;
      byAssigneeWon.set(
        row.currentAssigneeId,
        (byAssigneeWon.get(row.currentAssigneeId) || 0) + 1,
      );
      byAssigneeRevenue.set(
        row.currentAssigneeId,
        (byAssigneeRevenue.get(row.currentAssigneeId) || 0) + revenueFromLead(row),
      );
    }

    let executiveRows: Array<{
      id: string;
      name: string;
      email: string;
      employeeId: string | null;
      city: string | null;
      status: string;
      assignedOpen: number;
      won: number;
      lost: number;
      conversionRate: number;
      revenue: number;
    }> = [];

    if (!opts.executiveId && executives.length > 0) {
      const execIds = executives.map((e) => e.id);
      const [openByExec, lostByExec] = await Promise.all([
        prisma.conciergeLead.groupBy({
          by: ['currentAssigneeId'],
          where: {
            deletedAt: null,
            currentAssigneeId: { in: execIds },
            status: { in: OPEN_STATUSES },
          },
          _count: { _all: true },
        }),
        prisma.conciergeLead.groupBy({
          by: ['currentAssigneeId'],
          where: {
            deletedAt: null,
            currentAssigneeId: { in: execIds },
            status: { in: ['LOST', 'CANCELLED', 'SPAM'] },
            updatedAt: { gte: since },
          },
          _count: { _all: true },
        }),
      ]);

      executiveRows = executives.map((e) => {
        const openCount =
          openByExec.find((r) => r.currentAssigneeId === e.id)?._count._all ?? 0;
        const wonCount = byAssigneeWon.get(e.id) || 0;
        const lostCount =
          lostByExec.find((r) => r.currentAssigneeId === e.id)?._count._all ?? 0;
        const closedCount = wonCount + lostCount;
        return {
          id: e.id,
          name: personName(e),
          email: e.email,
          employeeId: e.employee?.employeeCode ?? null,
          city: e.leadExecutiveProfile?.city ?? null,
          status: e.status,
          assignedOpen: openCount,
          won: wonCount,
          lost: lostCount,
          conversionRate:
            closedCount > 0 ? round1((wonCount / closedCount) * 100) : 0,
          revenue: byAssigneeRevenue.get(e.id) || 0,
        };
      });

      executiveRows.sort((a, b) => b.revenue - a.revenue || b.won - a.won);
    }

    const seriesMap = new Map<
      string,
      { date: string; created: number; confirmed: number; lost: number }
    >();
    const bump = (key: string, field: 'created' | 'confirmed' | 'lost') => {
      const day = startOfDay(new Date(key)).toISOString().slice(0, 10);
      const row = seriesMap.get(day) || {
        date: day,
        created: 0,
        confirmed: 0,
        lost: 0,
      };
      row[field] += 1;
      seriesMap.set(day, row);
    };
    for (const r of createdRows) bump(r.createdAt.toISOString(), 'created');
    for (const r of confirmedRows) bump(r.updatedAt.toISOString(), 'confirmed');
    for (const r of lostRows) bump(r.updatedAt.toISOString(), 'lost');

    const series = [...seriesMap.values()].sort((a, b) => a.date.localeCompare(b.date));

    return {
      period: { days, since: since.toISOString(), until: now.toISOString() },
      summary: {
        totalCreated,
        open,
        won,
        lost,
        conversionRate,
        revenueConfirmed,
        pendingFollowUps,
        completedFollowUps,
        missedFollowUps,
        overduePendingFollowUps: overduePending,
        followUpCompliance,
        siteVisitsScheduled: siteVisits.scheduled,
        siteVisitsCompleted: siteVisits.completed,
        negotiationLogs: negotiations.totalLogs,
        leadsInNegotiation,
      },
      siteVisits,
      negotiations,
      followUpReasons,
      lostReasons,
      funnel,
      executives: executiveRows,
      series,
    };
  }

  /** Lightweight per-executive cards for staff list (last 30 days). */
  async getExecutivePerformanceSummaries(executiveIds: string[], days = 30) {
    if (executiveIds.length === 0) return {};
    const since = daysAgo(days);

    const [openByExec, wonLeads, lostByExec] = await Promise.all([
      prisma.conciergeLead.groupBy({
        by: ['currentAssigneeId'],
        where: {
          deletedAt: null,
          currentAssigneeId: { in: executiveIds },
          status: { in: OPEN_STATUSES },
        },
        _count: { _all: true },
      }),
      prisma.conciergeLead.findMany({
        where: {
          deletedAt: null,
          currentAssigneeId: { in: executiveIds },
          status: 'BOOKING_CONFIRMED',
          updatedAt: { gte: since },
        },
        select: {
          currentAssigneeId: true,
          budget: true,
          convertedBooking: { select: { totalAmount: true } },
        },
      }),
      prisma.conciergeLead.groupBy({
        by: ['currentAssigneeId'],
        where: {
          deletedAt: null,
          currentAssigneeId: { in: executiveIds },
          status: { in: ['LOST', 'CANCELLED', 'SPAM'] },
          updatedAt: { gte: since },
        },
        _count: { _all: true },
      }),
    ]);

    const result: Record<
      string,
      { open: number; won: number; lost: number; conversionRate: number; revenue: number }
    > = {};

    for (const id of executiveIds) {
      result[id] = { open: 0, won: 0, lost: 0, conversionRate: 0, revenue: 0 };
    }

    for (const row of openByExec) {
      if (!row.currentAssigneeId || !result[row.currentAssigneeId]) continue;
      result[row.currentAssigneeId].open = row._count._all;
    }
    for (const row of lostByExec) {
      if (!row.currentAssigneeId || !result[row.currentAssigneeId]) continue;
      result[row.currentAssigneeId].lost = row._count._all;
    }
    for (const row of wonLeads) {
      if (!row.currentAssigneeId || !result[row.currentAssigneeId]) continue;
      result[row.currentAssigneeId].won += 1;
      result[row.currentAssigneeId].revenue += revenueFromLead(row);
    }
    for (const id of executiveIds) {
      const closed = result[id].won + result[id].lost;
      result[id].conversionRate =
        closed > 0 ? round1((result[id].won / closed) * 100) : 0;
    }

    return result;
  }

  async exportLeadsCsv(opts: { days?: number; executiveId?: string } = {}) {
    const days = Math.min(Math.max(opts.days ?? 90, 7), 365);
    const since = daysAgo(days);

    const rows = await prisma.conciergeLead.findMany({
      where: {
        deletedAt: null,
        createdAt: { gte: since },
        ...(opts.executiveId ? { currentAssigneeId: opts.executiveId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 5000,
      select: {
        leadNumber: true,
        customerName: true,
        phone: true,
        email: true,
        status: true,
        source: true,
        preferredCity: true,
        guestCount: true,
        budget: true,
        eventType: true,
        requirementsCompleteness: true,
        lostReason: true,
        createdAt: true,
        updatedAt: true,
        currentAssignee: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
            employee: { select: { employeeCode: true } },
          },
        },
        convertedBooking: {
          select: { bookingNumber: true, totalAmount: true, status: true },
        },
      },
    });

    const header = [
      'Lead Number',
      'Customer',
      'Phone',
      'Email',
      'Status',
      'Source',
      'City',
      'Guests',
      'Budget',
      'Event Type',
      'Completeness',
      'Assignee',
      'Employee ID',
      'Booking Number',
      'Booking Amount',
      'Lost Reason',
      'Created At',
      'Updated At',
    ].join(',');

    const lines = rows.map((row) =>
      [
        csvEscape(row.leadNumber),
        csvEscape(row.customerName),
        csvEscape(row.phone),
        csvEscape(row.email || ''),
        csvEscape(row.status),
        csvEscape(row.source),
        csvEscape(row.preferredCity || ''),
        csvEscape(row.guestCount != null ? String(row.guestCount) : ''),
        csvEscape(row.budget != null ? String(Number(row.budget)) : ''),
        csvEscape(row.eventType || ''),
        csvEscape(
          row.requirementsCompleteness != null
            ? String(row.requirementsCompleteness)
            : '',
        ),
        csvEscape(
          row.currentAssignee
            ? `${row.currentAssignee.firstName} ${row.currentAssignee.lastName}`
            : '',
        ),
        csvEscape(row.currentAssignee?.employee?.employeeCode || ''),
        csvEscape(row.convertedBooking?.bookingNumber || ''),
        csvEscape(
          row.convertedBooking?.totalAmount != null
            ? String(Number(row.convertedBooking.totalAmount))
            : '',
        ),
        csvEscape(row.lostReason || ''),
        csvEscape(row.createdAt.toISOString()),
        csvEscape(row.updatedAt.toISOString()),
      ].join(','),
    );

    return [header, ...lines].join('\n');
  }

  async exportActivityCsv(opts: { days?: number; executiveId?: string } = {}) {
    const days = Math.min(Math.max(opts.days ?? 90, 7), 365);
    const since = daysAgo(days);
    const leadFilter = {
      deletedAt: null,
      ...(opts.executiveId ? { currentAssigneeId: opts.executiveId } : {}),
    };

    const [visits, negotiations] = await Promise.all([
      prisma.conciergeLeadSiteVisit.findMany({
        where: { createdAt: { gte: since }, lead: leadFilter },
        orderBy: { scheduledAt: 'desc' },
        take: 5000,
        include: {
          lead: { select: { leadNumber: true, customerName: true } },
          business: { select: { businessName: true } },
          createdBy: { select: { firstName: true, lastName: true, email: true } },
        },
      }),
      prisma.conciergeLeadNegotiationLog.findMany({
        where: { createdAt: { gte: since }, lead: leadFilter },
        orderBy: { createdAt: 'desc' },
        take: 5000,
        include: {
          lead: { select: { leadNumber: true, customerName: true } },
          business: { select: { businessName: true } },
          actor: { select: { firstName: true, lastName: true, email: true } },
        },
      }),
    ]);

    const header = [
      'Record Type',
      'Lead Number',
      'Customer',
      'Venue',
      'Status / Entry Type',
      'When',
      'Amount',
      'Summary / Notes',
      'Actor',
      'Created At',
    ].join(',');

    const visitLines = visits.map((v) =>
      [
        csvEscape('SITE_VISIT'),
        csvEscape(v.lead.leadNumber),
        csvEscape(v.lead.customerName),
        csvEscape(v.business?.businessName || ''),
        csvEscape(v.status),
        csvEscape(v.scheduledAt.toISOString()),
        csvEscape(''),
        csvEscape(v.outcomeNotes || v.attendeeNotes || v.locationNotes || ''),
        csvEscape(`${v.createdBy.firstName} ${v.createdBy.lastName}`),
        csvEscape(v.createdAt.toISOString()),
      ].join(','),
    );

    const negoLines = negotiations.map((n) =>
      [
        csvEscape('NEGOTIATION'),
        csvEscape(n.lead.leadNumber),
        csvEscape(n.lead.customerName),
        csvEscape(n.business?.businessName || ''),
        csvEscape(n.entryType),
        csvEscape(n.createdAt.toISOString()),
        csvEscape(n.amount != null ? String(Number(n.amount)) : ''),
        csvEscape(n.summary + (n.details ? ` | ${n.details}` : '')),
        csvEscape(`${n.actor.firstName} ${n.actor.lastName}`),
        csvEscape(n.createdAt.toISOString()),
      ].join(','),
    );

    return [header, ...visitLines, ...negoLines].join('\n');
  }
}

export const conciergeAnalyticsService = new ConciergeAnalyticsService();
