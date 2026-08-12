import { Router } from 'express';
import { prisma } from '@venue-manager/database';
import { asyncHandler } from '../middleware/error.middleware';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const reviews = await prisma.review.findMany({
      where: { isPublished: true, deletedAt: null, rating: { gte: 4 } },
      include: {
        user: { select: { firstName: true, lastName: true, avatar: true } },
        venue: { select: { name: true, slug: true, city: { select: { name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 12,
    });
    res.json({ success: true, data: reviews });
  }),
);

export default router;
