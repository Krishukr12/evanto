import { BusinessStatus, LeadSource, Prisma, prisma } from '@venue-manager/database';
import { generateConciergeLeadNumber, generateLeadNumber } from '@venue-manager/utils';
import { AppError, handlePrismaError } from '../../lib/errors';
import { asJson, serializeSaas } from '../../lib/saas';
import { notificationService } from '../notification.service';
import { entitlementService } from './entitlement.service';
import { meteringService } from './metering.service';
import {
  rankCandidates,
  pickWinner,
  type AllocationCandidate,
  type AllocationRuleConfig,
} from './lead-allocation-ranking';

const DEFAULT_RULE_KEY = 'default';

function generateEnquiryNumber() {
  const now = new Date();
  const y = now.getUTCFullYear().toString().slice(-2);
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = Math.floor(Math.random() * 9000) + 1000;
  return `ENQ-${y}${m}${d}-${rand}`;
}

function parseRuleConfig(rule: {
  strategies: unknown;
  planPriority: unknown;
  budgetTolerancePercent: number;
  requireCrmModule: boolean;
  requireLeadQuota: boolean;
  excludeLegacyUnlimited: boolean;
}): AllocationRuleConfig {
  const strategies = Array.isArray(rule.strategies)
    ? rule.strategies.map(String)
    : ['CITY', 'PLAN_PRIORITY', 'ROUND_ROBIN'];
  const planPriority =
    rule.planPriority && typeof rule.planPriority === 'object' && !Array.isArray(rule.planPriority)
      ? (rule.planPriority as Record<string, number>)
      : {};
  return {
    strategies,
    planPriority,
    budgetTolerancePercent: rule.budgetTolerancePercent,
    requireCrmModule: rule.requireCrmModule,
    requireLeadQuota: rule.requireLeadQuota,
    excludeLegacyUnlimited: rule.excludeLegacyUnlimited,
  };
}

export class LeadAllocationService {
  async getActiveRule() {
    const rule = await prisma.leadAllocationRule.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
    });
    if (rule) return rule;
    return this.ensureDefaultRule();
  }

  async ensureDefaultRule() {
    return prisma.leadAllocationRule.upsert({
      where: { key: DEFAULT_RULE_KEY },
      create: {
        key: DEFAULT_RULE_KEY,
        name: 'Default allocation',
        isActive: true,
        strategies: ['CITY', 'BUDGET_BAND', 'PLAN_PRIORITY', 'ROUND_ROBIN'],
        planPriority: {
          enterprise: 100,
          professional: 80,
          starter: 50,
          legacy_unlimited: 10,
        },
        budgetTolerancePercent: 25,
        requireCrmModule: true,
        requireLeadQuota: true,
        excludeLegacyUnlimited: true,
      },
      update: {},
    });
  }

  async updateRule(
    key: string,
    data: {
      name?: string;
      isActive?: boolean;
      strategies?: string[];
      planPriority?: Record<string, number>;
      budgetTolerancePercent?: number;
      requireCrmModule?: boolean;
      requireLeadQuota?: boolean;
      excludeLegacyUnlimited?: boolean;
      metadata?: Record<string, unknown>;
    },
    actorId?: string,
  ) {
    try {
      const existing = await prisma.leadAllocationRule.findUnique({ where: { key } });
      if (!existing) throw AppError.notFound('Allocation rule not found');

      const updated = await prisma.leadAllocationRule.update({
        where: { key },
        data: {
          name: data.name,
          isActive: data.isActive,
          strategies: data.strategies !== undefined ? asJson(data.strategies) : undefined,
          planPriority: data.planPriority !== undefined ? asJson(data.planPriority) : undefined,
          budgetTolerancePercent: data.budgetTolerancePercent,
          requireCrmModule: data.requireCrmModule,
          requireLeadQuota: data.requireLeadQuota,
          excludeLegacyUnlimited: data.excludeLegacyUnlimited,
          metadata: data.metadata !== undefined ? asJson(data.metadata) : undefined,
        },
      });

      await prisma.saasAuditLog.create({
        data: {
          actorId,
          action: 'ALLOCATION_RULE_UPDATED',
          entity: 'LeadAllocationRule',
          entityId: updated.id,
          oldData: asJson(existing),
          newData: asJson(updated),
        },
      });

      return serializeSaas(updated);
    } catch (e) {
      if (e instanceof AppError) throw e;
      throw handlePrismaError(e);
    }
  }

  async listEnquiries(opts: {
    page: number;
    limit: number;
    status?: string;
    q?: string;
  }) {
    const where: Prisma.PlatformEnquiryWhereInput = {
      deletedAt: null,
      ...(opts.status
        ? {
            status: opts.status as
              | 'PENDING'
              | 'ALLOCATED'
              | 'UNALLOCATED'
              | 'MANUALLY_ASSIGNED'
              | 'CANCELLED',
          }
        : {}),
      ...(opts.q
        ? {
            OR: [
              { enquiryNumber: { contains: opts.q, mode: 'insensitive' } },
              { firstName: { contains: opts.q, mode: 'insensitive' } },
              { phone: { contains: opts.q } },
              { city: { contains: opts.q, mode: 'insensitive' } },
              { email: { contains: opts.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, data] = await Promise.all([
      prisma.platformEnquiry.count({ where }),
      prisma.platformEnquiry.findMany({
        where,
        include: {
          allocatedLead: { select: { id: true, leadNumber: true, status: true } },
          events: { orderBy: { createdAt: 'desc' }, take: 8 },
        },
        orderBy: { createdAt: 'desc' },
        skip: (opts.page - 1) * opts.limit,
        take: opts.limit,
      }),
    ]);

    return serializeSaas({
      data,
      meta: {
        total,
        page: opts.page,
        limit: opts.limit,
        totalPages: Math.max(1, Math.ceil(total / opts.limit)),
      },
    });
  }

  async createEnquiry(
    data: {
      firstName: string;
      lastName?: string;
      email?: string;
      phone: string;
      city: string;
      area?: string;
      eventType?: string;
      eventDate?: string;
      guestCount?: number;
      budget?: number;
      notes?: string;
      customerId?: string;
      autoAllocate?: boolean;
    },
    actorId?: string,
  ) {
    const enquiry = await prisma.platformEnquiry.create({
      data: {
        enquiryNumber: generateEnquiryNumber(),
        firstName: data.firstName.trim(),
        lastName: data.lastName?.trim(),
        email: data.email?.trim().toLowerCase(),
        phone: data.phone.trim(),
        city: data.city.trim(),
        area: data.area?.trim(),
        eventType: data.eventType as never,
        eventDate: data.eventDate ? new Date(data.eventDate) : undefined,
        guestCount: data.guestCount,
        budget: data.budget,
        notes: data.notes,
        customerId: data.customerId,
        status: 'PENDING',
      },
    });

    await prisma.leadAllocationEvent.create({
      data: {
        enquiryId: enquiry.id,
        strategy: 'INTAKE',
        outcome: 'CREATED',
        reason: 'Platform enquiry created',
        actorId,
      },
    });

    if (data.autoAllocate !== false) {
      return this.allocateEnquiry(enquiry.id, actorId);
    }

    return serializeSaas(
      await prisma.platformEnquiry.findUniqueOrThrow({
        where: { id: enquiry.id },
        include: { events: { orderBy: { createdAt: 'desc' }, take: 10 } },
      }),
    );
  }

  async allocateEnquiry(enquiryId: string, actorId?: string) {
    const enquiry = await prisma.platformEnquiry.findFirst({
      where: { id: enquiryId, deletedAt: null },
    });
    if (!enquiry) throw AppError.notFound('Enquiry not found');
    if (
      enquiry.status === 'ALLOCATED' ||
      enquiry.status === 'MANUALLY_ASSIGNED' ||
      enquiry.status === 'CANCELLED'
    ) {
      throw AppError.conflict(`Enquiry is already ${enquiry.status}`);
    }

    const rule = await this.getActiveRule();
    const config = parseRuleConfig(rule);
    const candidates = await this.buildCandidates(enquiry.city);
    const ranked = rankCandidates({
      candidates,
      rule: config,
      enquiry: {
        city: enquiry.city,
        budget: enquiry.budget != null ? Number(enquiry.budget) : null,
        guestCount: enquiry.guestCount,
      },
    });
    const winner = pickWinner(ranked);

    await prisma.leadAllocationEvent.create({
      data: {
        enquiryId: enquiry.id,
        ruleId: rule.id,
        strategy: (config.strategies || []).join('+') || 'DEFAULT',
        outcome: winner ? 'CANDIDATES_RANKED' : 'NO_ELIGIBLE_CANDIDATE',
        reason: winner
          ? `Top candidate ${winner.businessName} (score ${winner.score})`
          : 'No eligible venues after filters',
        details: asJson({
          candidateCount: candidates.length,
          eligibleCount: ranked.length,
          top: ranked.slice(0, 5).map((c) => ({
            businessId: c.businessId,
            organizationId: c.organizationId,
            planCode: c.planCode,
            score: c.score,
          })),
        }),
        actorId,
      },
    });

    if (!winner || !winner.ownerId) {
      const updated = await prisma.platformEnquiry.update({
        where: { id: enquiry.id },
        data: {
          status: 'UNALLOCATED',
          allocationReason: 'No eligible subscribed venue matched the allocation rules',
        },
        include: { events: { orderBy: { createdAt: 'desc' }, take: 12 } },
      });
      return serializeSaas(updated);
    }

    return this.assignToBusiness(enquiry.id, winner.businessId, {
      actorId,
      strategy: 'AUTO',
      reason: `Auto-allocated via ${config.strategies.join(' → ')} (plan=${winner.planCode}, score=${winner.score})`,
      ruleId: rule.id,
      score: winner.score,
    });
  }

  async manualAssign(
    enquiryId: string,
    businessId: string,
    actorId?: string,
    reason?: string,
  ) {
    return this.assignToBusiness(enquiryId, businessId, {
      actorId,
      strategy: 'MANUAL_OVERRIDE',
      reason: reason || 'Manual override by admin',
      manual: true,
    });
  }

  private async assignToBusiness(
    enquiryId: string,
    businessId: string,
    opts: {
      actorId?: string;
      strategy: string;
      reason: string;
      ruleId?: string;
      score?: number;
      manual?: boolean;
    },
  ) {
    const enquiry = await prisma.platformEnquiry.findFirst({
      where: { id: enquiryId, deletedAt: null },
    });
    if (!enquiry) throw AppError.notFound('Enquiry not found');
    if (enquiry.status === 'ALLOCATED' || enquiry.status === 'MANUALLY_ASSIGNED') {
      throw AppError.conflict('Enquiry already allocated');
    }

    const business = await prisma.business.findFirst({
      where: {
        id: businessId,
        status: BusinessStatus.APPROVED,
        deletedAt: null,
        organizationId: { not: null },
        ownerId: { not: null },
      },
      include: {
        organization: true,
        venue: { select: { id: true } },
      },
    });
    if (!business?.organizationId || !business.ownerId) {
      throw AppError.badRequest('Business is not eligible for allocation');
    }

    // Assert lead quota for target org before creating the lead
    await meteringService.assertQuota({
      organizationId: business.organizationId,
      featureKey: 'leads.monthly',
      amount: 1n,
      requireOrganization: true,
    });

    const lead = await prisma.$transaction(async (tx) => {
      const master = await tx.conciergeLead.create({
        data: {
          leadNumber: generateConciergeLeadNumber(),
          customerName: [enquiry.firstName, enquiry.lastName].filter(Boolean).join(' ').trim(),
          phone: enquiry.phone,
          email: enquiry.email ?? undefined,
          customerId: enquiry.customerId ?? undefined,
          eventType: enquiry.eventType ?? undefined,
          preferredDate: enquiry.eventDate ?? undefined,
          guestCount: enquiry.guestCount ?? undefined,
          budget: enquiry.budget ?? undefined,
          preferredCity: enquiry.city,
          preferredLocality: enquiry.area ?? undefined,
          specialRequirements: [
            enquiry.notes,
            `Allocated from ${enquiry.enquiryNumber}`,
          ]
            .filter(Boolean)
            .join('\n'),
          source: 'CONTACT_VENUE',
          status: 'VENUE_SHORTLISTED',
        },
      });

      await tx.conciergeLeadStatusHistory.create({
        data: {
          leadId: master.id,
          fromStatus: null,
          toStatus: 'VENUE_SHORTLISTED',
          changedById: opts.actorId,
          reason: opts.reason,
        },
      });

      await tx.conciergeLeadTimeline.create({
        data: {
          leadId: master.id,
          actorId: opts.actorId,
          eventType: 'LEAD_CREATED',
          title: 'Enquiry allocated to venue',
          body: opts.reason,
        },
      });

      await tx.enquiryAssignment.create({
        data: {
          enquiryId: master.id,
          businessId: business.id,
          venueId: business.venue?.id,
          role: 'ALLOCATED',
          assignedById: opts.actorId,
          notes: opts.reason,
        },
      });

      // Keep legacy CRM Lead row as bridge for metering / old FKs, linked to MasterEnquiry
      const created = await tx.lead.create({
        data: {
          leadNumber: generateLeadNumber(),
          assigneeId: business.ownerId!,
          businessId: business.id,
          venueId: business.venue?.id,
          customerId: enquiry.customerId ?? undefined,
          firstName: enquiry.firstName,
          lastName: enquiry.lastName ?? undefined,
          email: enquiry.email ?? undefined,
          phone: enquiry.phone,
          source: LeadSource.MARKETPLACE,
          eventType: enquiry.eventType ?? undefined,
          eventDate: enquiry.eventDate ?? undefined,
          guestCount: enquiry.guestCount ?? undefined,
          budget: enquiry.budget ?? undefined,
          masterEnquiryId: master.id,
          notes: [
            enquiry.notes,
            `Allocated from ${enquiry.enquiryNumber}`,
            enquiry.city ? `City: ${enquiry.city}` : null,
            enquiry.area ? `Area: ${enquiry.area}` : null,
            `MasterEnquiry: ${master.leadNumber}`,
          ]
            .filter(Boolean)
            .join('\n'),
        },
      });

      await tx.platformEnquiry.update({
        where: { id: enquiry.id },
        data: {
          status: opts.manual ? 'MANUALLY_ASSIGNED' : 'ALLOCATED',
          allocatedLeadId: created.id,
          allocatedEnquiryId: master.id,
          allocatedBusinessId: business.id,
          allocatedOrganizationId: business.organizationId,
          allocationReason: opts.reason,
        },
      });

      await tx.organization.update({
        where: { id: business.organizationId! },
        data: { lastLeadAllocatedAt: new Date() },
      });

      await tx.leadAllocationEvent.create({
        data: {
          enquiryId: enquiry.id,
          ruleId: opts.ruleId,
          strategy: opts.strategy,
          outcome: opts.manual ? 'MANUALLY_ASSIGNED' : 'ALLOCATED',
          organizationId: business.organizationId,
          businessId: business.id,
          score: opts.score,
          reason: opts.reason,
          actorId: opts.actorId,
          details: asJson({
            leadId: created.id,
            leadNumber: created.leadNumber,
            masterEnquiryId: master.id,
            masterLeadNumber: master.leadNumber,
          }),
        },
      });

      return created;
    });

    await meteringService.recordQuota({
      organizationId: business.organizationId,
      featureKey: 'leads.monthly',
      amount: 1n,
      actorId: opts.actorId,
    });

    // All venue OWNER/ADMIN operators get the lead in their inbox + leads list.
    await notificationService.notifyBusinessOperators(business.id, {
      type: 'NEW_LEAD',
      title: 'New lead',
      message: `${lead.firstName}${lead.lastName ? ` ${lead.lastName}` : ''} · ${enquiry.city} · ${lead.leadNumber}`,
      data: {
        leadId: lead.id,
        enquiryId: enquiry.id,
        businessId: business.id,
      },
      excludeUserId: opts.actorId,
    });

    return serializeSaas(
      await prisma.platformEnquiry.findUniqueOrThrow({
        where: { id: enquiry.id },
        include: {
          allocatedLead: true,
          events: { orderBy: { createdAt: 'desc' }, take: 12 },
        },
      }),
    );
  }

  private async buildCandidates(city: string): Promise<AllocationCandidate[]> {
    const businesses = await prisma.business.findMany({
      where: {
        status: BusinessStatus.APPROVED,
        deletedAt: null,
        organizationId: { not: null },
        ownerId: { not: null },
        city: { equals: city.trim(), mode: 'insensitive' },
      },
      select: {
        id: true,
        businessName: true,
        organizationId: true,
        ownerId: true,
        city: true,
        basePrice: true,
        capacityMin: true,
        capacityMax: true,
        organization: {
          select: {
            id: true,
            lastLeadAllocatedAt: true,
            status: true,
          },
        },
      },
      take: 200,
    });

    const out: AllocationCandidate[] = [];

    for (const b of businesses) {
      if (!b.organizationId || !b.organization) continue;

      const ents = await entitlementService.getEntitlements(b.organizationId);
      if (!ents.subscriptionId || !ents.status) continue;

      const planCode = (ents.planCode || '').toLowerCase();
      const crm = ents.entitlements.find((e) => e.featureKey === 'module.crm');
      const leads = ents.entitlements.find((e) => e.featureKey === 'leads.monthly');

      let leadsRemaining: number | null = null;
      if (leads?.enabled) {
        if (leads.limitValue == null) {
          leadsRemaining = null; // unlimited
        } else {
          const check = await entitlementService.checkLimit(
            b.organizationId,
            'leads.monthly',
            1n,
          );
          leadsRemaining = check.remaining == null ? null : Number(check.remaining);
        }
      } else {
        leadsRemaining = 0;
      }

      out.push({
        businessId: b.id,
        businessName: b.businessName,
        organizationId: b.organizationId,
        ownerId: b.ownerId,
        city: b.city,
        basePrice: b.basePrice != null ? Number(b.basePrice) : null,
        capacityMin: b.capacityMin,
        capacityMax: b.capacityMax,
        planCode,
        isLegacy: planCode === 'legacy_unlimited',
        lastLeadAllocatedAt: b.organization.lastLeadAllocatedAt,
        leadsRemaining,
        crmEnabled: Boolean(crm?.enabled),
      });
    }

    return out;
  }

  async previewCandidates(enquiryId: string) {
    const enquiry = await prisma.platformEnquiry.findFirst({
      where: { id: enquiryId, deletedAt: null },
    });
    if (!enquiry) throw AppError.notFound('Enquiry not found');
    const rule = await this.getActiveRule();
    const config = parseRuleConfig(rule);
    const candidates = await this.buildCandidates(enquiry.city);
    const ranked = rankCandidates({
      candidates,
      rule: config,
      enquiry: {
        city: enquiry.city,
        budget: enquiry.budget != null ? Number(enquiry.budget) : null,
        guestCount: enquiry.guestCount,
      },
    });
    const eligibleIds = new Set(ranked.map((r) => r.businessId));
    return serializeSaas({
      enquiryId,
      rule: { key: rule.key, strategies: config.strategies, planPriority: config.planPriority },
      eligible: ranked,
      rejectedSample: candidates
        .filter((c) => !eligibleIds.has(c.businessId))
        .slice(0, 20)
        .map((c) => ({
          businessId: c.businessId,
          businessName: c.businessName,
          planCode: c.planCode,
          isLegacy: c.isLegacy,
          crmEnabled: c.crmEnabled,
          leadsRemaining: c.leadsRemaining,
        })),
    });
  }
}

export const leadAllocationService = new LeadAllocationService();
