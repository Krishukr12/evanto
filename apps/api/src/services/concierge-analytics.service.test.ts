import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@venue-manager/database', () => {
  const ConciergeLeadStatus = {
    NEW: 'NEW',
    ASSIGNED: 'ASSIGNED',
    CONTACTED: 'CONTACTED',
    CUSTOMER_INTERESTED: 'CUSTOMER_INTERESTED',
    VENUE_SHORTLISTED: 'VENUE_SHORTLISTED',
    NEGOTIATION: 'NEGOTIATION',
    WAITING_FOR_CUSTOMER: 'WAITING_FOR_CUSTOMER',
    WAITING_FOR_VENUE: 'WAITING_FOR_VENUE',
    BOOKING_CONFIRMED: 'BOOKING_CONFIRMED',
    LOST: 'LOST',
    CANCELLED: 'CANCELLED',
    SPAM: 'SPAM',
  };
  const ConciergeNegotiationEntryType = {
    OFFER: 'OFFER',
    COUNTER: 'COUNTER',
    CONCESSION: 'CONCESSION',
    PRICE_UPDATE: 'PRICE_UPDATE',
    NOTE: 'NOTE',
  };
  return {
    ConciergeLeadStatus,
    ConciergeFollowUpStatus: {},
    ConciergeSiteVisitStatus: {},
    ConciergeNegotiationEntryType,
    UserRole: { LEAD_EXECUTIVE: 'LEAD_EXECUTIVE' },
    Prisma: {},
    prisma: {
      conciergeLead: {
        count: vi.fn().mockResolvedValue(0),
        groupBy: vi.fn().mockResolvedValue([]),
        findMany: vi.fn().mockResolvedValue([]),
      },
      conciergeLeadFollowUp: {
        count: vi.fn().mockResolvedValue(0),
        groupBy: vi.fn().mockResolvedValue([]),
      },
      conciergeLeadSiteVisit: {
        groupBy: vi.fn().mockResolvedValue([]),
        findMany: vi.fn().mockResolvedValue([]),
      },
      conciergeLeadNegotiationLog: {
        groupBy: vi.fn().mockResolvedValue([]),
        findMany: vi.fn().mockResolvedValue([]),
      },
      user: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    },
  };
});

import { conciergeAnalyticsService } from './concierge-analytics.service';

describe('conciergeAnalyticsService.getAnalytics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns a stable empty summary shape and clamps days', async () => {
    const data = await conciergeAnalyticsService.getAnalytics({ days: 9999 });
    expect(data.period.days).toBe(365);
    expect(data.summary).toMatchObject({
      totalCreated: 0,
      open: 0,
      won: 0,
      lost: 0,
      conversionRate: 0,
      revenueConfirmed: 0,
      followUpCompliance: 100,
      siteVisitsScheduled: 0,
      siteVisitsCompleted: 0,
      negotiationLogs: 0,
      leadsInNegotiation: 0,
    });
    expect(data.siteVisits).toMatchObject({
      scheduled: 0,
      completed: 0,
      cancelled: 0,
      noShow: 0,
      total: 0,
    });
    expect(data.negotiations.byEntryType).toHaveLength(5);
    expect(data.followUpReasons).toEqual([]);
    expect(data.lostReasons).toEqual([]);
    expect(data.funnel).toHaveLength(12);
    expect(data.executives).toEqual([]);
    expect(Array.isArray(data.series)).toBe(true);
  });

  it('clamps days to a minimum of 7', async () => {
    const data = await conciergeAnalyticsService.getAnalytics({ days: 1 });
    expect(data.period.days).toBe(7);
  });
});
