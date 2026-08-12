import { Router } from 'express';
import { prisma } from '@venue-manager/database';
import { asyncHandler } from '../middleware/error.middleware';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const cities = await prisma.city.findMany({
      orderBy: [{ isPopular: 'desc' }, { name: 'asc' }],
      include: {
        _count: { select: { venues: { where: { status: 'APPROVED', deletedAt: null } } } },
      },
    });
    res.json({ success: true, data: cities });
  }),
);

router.get(
  '/popular',
  asyncHandler(async (_req, res) => {
    const cities = await prisma.city.findMany({
      where: { isPopular: true },
      include: {
        _count: { select: { venues: { where: { status: 'APPROVED', deletedAt: null } } } },
      },
      take: 6,
    });
    res.json({ success: true, data: cities });
  }),
);

export default router;
