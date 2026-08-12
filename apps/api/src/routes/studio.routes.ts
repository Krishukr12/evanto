import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/error.middleware';
import { weddingStudioService } from '../services/wedding-studio.service';

const router = Router({ mergeParams: true });

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const data = await weddingStudioService.getDashboard(req.params.bookingId, req.user!.id);
    res.json({ success: true, data });
  }),
);

router.get(
  '/themes',
  asyncHandler(async (req, res) => {
    const data = await weddingStudioService.listThemes(req.params.bookingId, req.user!.id, req.query as Record<string, string>);
    res.json({ success: true, data });
  }),
);

router.get(
  '/themes/:themeId',
  asyncHandler(async (req, res) => {
    const data = await weddingStudioService.getTheme(req.params.bookingId, req.user!.id, req.params.themeId);
    res.json({ success: true, data });
  }),
);

router.post(
  '/themes/:themeId/select',
  asyncHandler(async (req, res) => {
    const data = await weddingStudioService.selectTheme(req.params.bookingId, req.user!.id, req.params.themeId);
    res.json({ success: true, data });
  }),
);

router.get(
  '/palettes',
  asyncHandler(async (req, res) => {
    const data = await weddingStudioService.listPalettes(req.params.bookingId, req.user!.id);
    res.json({ success: true, data });
  }),
);

router.get(
  '/inspirations',
  asyncHandler(async (req, res) => {
    const data = await weddingStudioService.listInspirations(req.params.bookingId, req.user!.id, req.query as Record<string, string>);
    res.json({ success: true, data });
  }),
);

router.post(
  '/favorites/toggle',
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        refType: z.enum(['THEME', 'INSPIRATION', 'PALETTE', 'MOOD_BOARD', 'DECORATION']),
        refId: z.string(),
      })
      .parse(req.body);
    const data = await weddingStudioService.toggleFavorite(req.params.bookingId, req.user!.id, body);
    res.json({ success: true, data });
  }),
);

router.get(
  '/favorites',
  asyncHandler(async (req, res) => {
    const data = await weddingStudioService.listFavorites(req.params.bookingId, req.user!.id);
    res.json({ success: true, data });
  }),
);

router.get(
  '/mood-boards',
  asyncHandler(async (req, res) => {
    const data = await weddingStudioService.listMoodBoards(req.params.bookingId, req.user!.id);
    res.json({ success: true, data });
  }),
);

router.post(
  '/mood-boards',
  asyncHandler(async (req, res) => {
    const { name } = z.object({ name: z.string().min(1).max(80) }).parse(req.body);
    const data = await weddingStudioService.createMoodBoard(req.params.bookingId, req.user!.id, name);
    res.status(201).json({ success: true, data });
  }),
);

router.patch(
  '/mood-boards/:boardId',
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        name: z.string().min(1).max(80).optional(),
        items: z.array(z.object({ imageUrl: z.string(), caption: z.string().optional() })).optional(),
      })
      .parse(req.body);
    const data = await weddingStudioService.updateMoodBoard(
      req.params.bookingId,
      req.user!.id,
      req.params.boardId,
      body,
    );
    res.json({ success: true, data });
  }),
);

router.delete(
  '/mood-boards/:boardId',
  asyncHandler(async (req, res) => {
    const data = await weddingStudioService.deleteMoodBoard(req.params.bookingId, req.user!.id, req.params.boardId);
    res.json({ success: true, data });
  }),
);

router.get(
  '/decorations',
  asyncHandler(async (req, res) => {
    const data = await weddingStudioService.listDecorations(
      req.params.bookingId,
      req.user!.id,
      req.query.section as string | undefined,
    );
    res.json({ success: true, data });
  }),
);

router.post(
  '/decorations/toggle',
  asyncHandler(async (req, res) => {
    const { sectionId, conceptId } = z.object({ sectionId: z.string(), conceptId: z.string() }).parse(req.body);
    const data = await weddingStudioService.toggleDecoration(req.params.bookingId, req.user!.id, sectionId, conceptId);
    res.json({ success: true, data });
  }),
);

router.get(
  '/checklist',
  asyncHandler(async (req, res) => {
    const data = await weddingStudioService.getChecklist(req.params.bookingId, req.user!.id);
    res.json({ success: true, data });
  }),
);

router.post(
  '/checklist/:taskKey/toggle',
  asyncHandler(async (req, res) => {
    const data = await weddingStudioService.toggleChecklist(req.params.bookingId, req.user!.id, req.params.taskKey);
    res.json({ success: true, data });
  }),
);

router.post(
  '/inspirations/:inspirationId/note',
  asyncHandler(async (req, res) => {
    const { note } = z.object({ note: z.string().max(2000) }).parse(req.body);
    const data = await weddingStudioService.saveInspirationNote(
      req.params.bookingId,
      req.user!.id,
      req.params.inspirationId,
      note,
    );
    res.json({ success: true, data });
  }),
);

router.get(
  '/budget',
  asyncHandler(async (req, res) => {
    const data = await weddingStudioService.getBudget(req.params.bookingId, req.user!.id);
    res.json({ success: true, data });
  }),
);

router.post(
  '/ai-recommend',
  asyncHandler(async (req, res) => {
    const data = await weddingStudioService.aiRecommend(req.params.bookingId, req.user!.id, req.body);
    res.json({ success: true, data });
  }),
);

export default router;
