import { prisma } from '@venue-manager/database';
import { AppError, handlePrismaError } from '../../lib/errors';
import { asJson } from '../../lib/saas';

export class FeatureService {
  async list(opts?: { activeOnly?: boolean; category?: string }) {
    return prisma.feature.findMany({
      where: {
        ...(opts?.activeOnly ? { isActive: true } : {}),
        ...(opts?.category ? { category: opts.category } : {}),
      },
      orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }, { key: 'asc' }],
    });
  }

  async getById(id: string) {
    const feature = await prisma.feature.findUnique({ where: { id } });
    if (!feature) throw AppError.notFound('Feature not found');
    return feature;
  }

  async getByKey(key: string) {
    const feature = await prisma.feature.findUnique({ where: { key } });
    if (!feature) throw AppError.notFound(`Feature not found: ${key}`);
    return feature;
  }

  async create(
    data: {
      key: string;
      name: string;
      description?: string;
      type: 'BOOLEAN' | 'LIMIT' | 'QUOTA';
      unit?: string;
      resetPeriod?: 'NEVER' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
      category?: string;
      sortOrder?: number;
      isActive?: boolean;
      metadata?: Record<string, unknown>;
    },
    actorId?: string,
  ) {
    try {
      const feature = await prisma.feature.create({
        data: {
          key: data.key,
          name: data.name,
          description: data.description,
          type: data.type,
          unit: data.unit,
          resetPeriod: data.resetPeriod ?? 'NEVER',
          category: data.category ?? 'general',
          sortOrder: data.sortOrder ?? 0,
          isActive: data.isActive ?? true,
          metadata: asJson(data.metadata),
        },
      });

      await prisma.saasAuditLog.create({
        data: {
          actorId,
          action: 'FEATURE_CREATED',
          entity: 'Feature',
          entityId: feature.id,
          newData: asJson({ key: feature.key, type: feature.type }),
        },
      });

      return feature;
    } catch (err) {
      throw handlePrismaError(err);
    }
  }

  async update(
    id: string,
    data: Partial<{
      name: string;
      description: string;
      type: 'BOOLEAN' | 'LIMIT' | 'QUOTA';
      unit: string;
      resetPeriod: 'NEVER' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
      category: string;
      sortOrder: number;
      isActive: boolean;
      metadata: Record<string, unknown>;
    }>,
    actorId?: string,
  ) {
    await this.getById(id);
    try {
      const { metadata, ...rest } = data;
      const feature = await prisma.feature.update({
        where: { id },
        data: {
          ...rest,
          ...(metadata !== undefined ? { metadata: asJson(metadata) } : {}),
        },
      });

      await prisma.saasAuditLog.create({
        data: {
          actorId,
          action: 'FEATURE_UPDATED',
          entity: 'Feature',
          entityId: feature.id,
          newData: asJson(data as Record<string, unknown>),
        },
      });

      return feature;
    } catch (err) {
      throw handlePrismaError(err);
    }
  }
}

export const featureService = new FeatureService();
