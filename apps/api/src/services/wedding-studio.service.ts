import { prisma } from '@venue-manager/database';
import {
  CHECKLIST_TEMPLATES,
  DECORATION_CONCEPTS,
  STUDIO_INSPIRATIONS,
  STUDIO_PALETTES,
  STUDIO_THEMES,
  computeBudgetEstimate,
  filterInspirations,
  filterThemes,
  getThemeById,
} from '@venue-manager/validation';
import { WORKSPACE_PERMISSIONS } from '@venue-manager/validation';
import { AppError } from '../lib/errors';
import { assertWorkspaceAccess } from './workspace-access.service';

async function ensureStudio(bookingId: string, userId: string) {
  await assertWorkspaceAccess(bookingId, userId, WORKSPACE_PERMISSIONS.VIEW_EVENT);
  let studio = await prisma.eventStudio.findUnique({ where: { bookingId } });
  if (!studio) {
    studio = await prisma.eventStudio.create({
      data: {
        bookingId,
        checklistItems: {
          create: CHECKLIST_TEMPLATES.map((t) => ({ taskKey: t.id })),
        },
      },
    });
  }
  return studio;
}

function mapFavorites(favs: { refType: string; refId: string; metadata: unknown }[]) {
  const set = (type: string) => new Set(favs.filter((f) => f.refType === type).map((f) => f.refId));
  return {
    themes: set('THEME'),
    inspirations: set('INSPIRATION'),
    palettes: set('PALETTE'),
    moodBoards: set('MOOD_BOARD'),
    decorations: set('DECORATION'),
  };
}

export class WeddingStudioService {
  async getDashboard(bookingId: string, userId: string) {
    const studio = await ensureStudio(bookingId, userId);
    const favorites = await prisma.studioFavorite.findMany({ where: { studioId: studio.id } });
    const favSets = mapFavorites(favorites);
    const checklist = await prisma.studioChecklistItem.findMany({ where: { studioId: studio.id } });
    const completed = checklist.filter((c) => c.completed).length;
    const selectedTheme = studio.selectedThemeId ? getThemeById(studio.selectedThemeId) : null;
    const recentViewed = (studio.recentViewed as string[] | null) ?? [];
    const recentThemes = recentViewed
      .map((id) => getThemeById(id))
      .filter(Boolean)
      .slice(0, 4);

    const savedInspirations = STUDIO_INSPIRATIONS.filter((i) => favSets.inspirations.has(i.id));
    const budget = computeBudgetEstimate([
      ...savedInspirations,
      ...DECORATION_CONCEPTS.filter((d) => favSets.decorations.has(d.id)),
      ...(selectedTheme ? [{ budgetImpact: (selectedTheme.budgetMin + selectedTheme.budgetMax) / 2 }] : []),
    ]);

    return {
      progress: {
        checklistCompleted: completed,
        checklistTotal: CHECKLIST_TEMPLATES.length,
        favoritesCount: favorites.length,
        moodBoardsCount: await prisma.studioMoodBoard.count({ where: { studioId: studio.id } }),
      },
      selectedTheme,
      recentThemes,
      savedInspirations: savedInspirations.slice(0, 6),
      budget,
      favorites: favSets,
    };
  }

  async listThemes(bookingId: string, userId: string, query: Record<string, string | undefined>) {
    await ensureStudio(bookingId, userId);
    const themes = filterThemes({
      search: query.search,
      style: query.style,
      venueType: query.venueType,
      season: query.season,
      color: query.color,
      budgetMax: query.budgetMax ? Number(query.budgetMax) : undefined,
    });
    const studio = await prisma.eventStudio.findUniqueOrThrow({ where: { bookingId } });
    const favs = await prisma.studioFavorite.findMany({
      where: { studioId: studio.id, userId, refType: 'THEME' },
    });
    const favIds = new Set(favs.map((f) => f.refId));
    return themes.map((t) => ({ ...t, isFavorite: favIds.has(t.id) }));
  }

  async getTheme(bookingId: string, userId: string, themeId: string) {
    const studio = await ensureStudio(bookingId, userId);
    const theme = getThemeById(themeId);
    if (!theme) throw AppError.notFound('Theme not found');

    const recent = ((studio.recentViewed as string[]) ?? []).filter((id) => id !== themeId);
    recent.unshift(themeId);
    await prisma.eventStudio.update({
      where: { id: studio.id },
      data: { recentViewed: recent.slice(0, 12) },
    });

    const isFavorite = await prisma.studioFavorite.findFirst({
      where: { studioId: studio.id, userId, refType: 'THEME', refId: themeId },
    });

    return { ...theme, isFavorite: !!isFavorite };
  }

  async selectTheme(bookingId: string, userId: string, themeId: string) {
    const studio = await ensureStudio(bookingId, userId);
    if (!getThemeById(themeId)) throw AppError.notFound('Theme not found');
    await prisma.eventStudio.update({
      where: { id: studio.id },
      data: { selectedThemeId: themeId },
    });
    return { selectedThemeId: themeId };
  }

  async listPalettes(bookingId: string, userId: string) {
    const studio = await ensureStudio(bookingId, userId);
    const favs = await prisma.studioFavorite.findMany({
      where: { studioId: studio.id, userId, refType: 'PALETTE' },
    });
    const favIds = new Set(favs.map((f) => f.refId));
    return STUDIO_PALETTES.map((p) => ({ ...p, isFavorite: favIds.has(p.id) }));
  }

  async listInspirations(bookingId: string, userId: string, query: Record<string, string | undefined>) {
    const studio = await ensureStudio(bookingId, userId);
    const items = filterInspirations({
      search: query.search,
      collection: query.collection,
      style: query.style,
      themeId: query.themeId,
    });
    const favs = await prisma.studioFavorite.findMany({
      where: { studioId: studio.id, userId, refType: 'INSPIRATION' },
    });
    const favIds = new Set(favs.map((f) => f.refId));
    const notes = await prisma.studioInspirationNote.findMany({ where: { studioId: studio.id } });
    const noteMap = new Map(notes.map((n) => [n.inspirationId, n.note]));
    return items.map((i) => ({
      ...i,
      isFavorite: favIds.has(i.id),
      note: noteMap.get(i.id) ?? null,
    }));
  }

  async toggleFavorite(
    bookingId: string,
    userId: string,
    data: { refType: 'THEME' | 'INSPIRATION' | 'PALETTE' | 'MOOD_BOARD' | 'DECORATION'; refId: string },
  ) {
    const studio = await ensureStudio(bookingId, userId);
    const existing = await prisma.studioFavorite.findFirst({
      where: { studioId: studio.id, userId, refType: data.refType, refId: data.refId },
    });
    if (existing) {
      await prisma.studioFavorite.delete({ where: { id: existing.id } });
      return { favorited: false };
    }
    await prisma.studioFavorite.create({
      data: { studioId: studio.id, userId, refType: data.refType, refId: data.refId },
    });
    return { favorited: true };
  }

  async listFavorites(bookingId: string, userId: string) {
    const studio = await ensureStudio(bookingId, userId);
    const favs = await prisma.studioFavorite.findMany({
      where: { studioId: studio.id, userId },
      orderBy: { createdAt: 'desc' },
    });
    return {
      themes: STUDIO_THEMES.filter((t) => favs.some((f) => f.refType === 'THEME' && f.refId === t.id)),
      inspirations: STUDIO_INSPIRATIONS.filter((i) => favs.some((f) => f.refType === 'INSPIRATION' && f.refId === i.id)),
      palettes: STUDIO_PALETTES.filter((p) => favs.some((f) => f.refType === 'PALETTE' && f.refId === p.id)),
      decorations: DECORATION_CONCEPTS.filter((d) => favs.some((f) => f.refType === 'DECORATION' && f.refId === d.id)),
      moodBoardIds: favs.filter((f) => f.refType === 'MOOD_BOARD').map((f) => f.refId),
    };
  }

  async listMoodBoards(bookingId: string, userId: string) {
    const studio = await ensureStudio(bookingId, userId);
    return prisma.studioMoodBoard.findMany({
      where: { studioId: studio.id },
      include: { items: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async createMoodBoard(bookingId: string, userId: string, name: string) {
    const studio = await ensureStudio(bookingId, userId);
    const count = await prisma.studioMoodBoard.count({ where: { studioId: studio.id } });
    return prisma.studioMoodBoard.create({
      data: { studioId: studio.id, name, createdById: userId, sortOrder: count },
      include: { items: true },
    });
  }

  async updateMoodBoard(
    bookingId: string,
    userId: string,
    boardId: string,
    data: { name?: string; items?: { imageUrl: string; caption?: string }[] },
  ) {
    const studio = await ensureStudio(bookingId, userId);
    const board = await prisma.studioMoodBoard.findFirst({
      where: { id: boardId, studioId: studio.id },
    });
    if (!board) throw AppError.notFound('Mood board not found');

    if (data.name) {
      await prisma.studioMoodBoard.update({ where: { id: boardId }, data: { name: data.name } });
    }
    if (data.items) {
      await prisma.studioMoodBoardItem.deleteMany({ where: { moodBoardId: boardId } });
      await prisma.studioMoodBoardItem.createMany({
        data: data.items.map((item, i) => ({
          moodBoardId: boardId,
          imageUrl: item.imageUrl,
          caption: item.caption,
          sortOrder: i,
        })),
      });
    }
    return prisma.studioMoodBoard.findUniqueOrThrow({
      where: { id: boardId },
      include: { items: { orderBy: { sortOrder: 'asc' } } },
    });
  }

  async deleteMoodBoard(bookingId: string, userId: string, boardId: string) {
    const studio = await ensureStudio(bookingId, userId);
    await prisma.studioMoodBoard.deleteMany({ where: { id: boardId, studioId: studio.id } });
    return { success: true };
  }

  async listDecorations(bookingId: string, userId: string, sectionId?: string) {
    const studio = await ensureStudio(bookingId, userId);
    const selections = await prisma.studioDecorationSelection.findMany({ where: { studioId: studio.id } });
    const selectedIds = new Set(selections.map((s) => s.conceptId));
    let concepts = DECORATION_CONCEPTS;
    if (sectionId) concepts = concepts.filter((c) => c.sectionId === sectionId);
    return concepts.map((c) => ({ ...c, isSelected: selectedIds.has(c.id) }));
  }

  async toggleDecoration(bookingId: string, userId: string, sectionId: string, conceptId: string) {
    const studio = await ensureStudio(bookingId, userId);
    const existing = await prisma.studioDecorationSelection.findFirst({
      where: { studioId: studio.id, sectionId, conceptId },
    });
    if (existing) {
      await prisma.studioDecorationSelection.delete({ where: { id: existing.id } });
      return { selected: false };
    }
    await prisma.studioDecorationSelection.create({
      data: { studioId: studio.id, sectionId, conceptId, savedById: userId },
    });
    return { selected: true };
  }

  async getChecklist(bookingId: string, userId: string) {
    const studio = await ensureStudio(bookingId, userId);
    const items = await prisma.studioChecklistItem.findMany({ where: { studioId: studio.id } });
    return CHECKLIST_TEMPLATES.map((t) => {
      const item = items.find((i) => i.taskKey === t.id);
      return {
        ...t,
        completed: item?.completed ?? false,
        completedAt: item?.completedAt?.toISOString() ?? null,
      };
    });
  }

  async toggleChecklist(bookingId: string, userId: string, taskKey: string) {
    const studio = await ensureStudio(bookingId, userId);
    const item = await prisma.studioChecklistItem.findUnique({
      where: { studioId_taskKey: { studioId: studio.id, taskKey } },
    });
    if (!item) throw AppError.notFound('Checklist item not found');
    const completed = !item.completed;
    await prisma.studioChecklistItem.update({
      where: { id: item.id },
      data: { completed, completedAt: completed ? new Date() : null, completedBy: completed ? userId : null },
    });
    return { taskKey, completed };
  }

  async saveInspirationNote(bookingId: string, userId: string, inspirationId: string, note: string) {
    const studio = await ensureStudio(bookingId, userId);
    const existing = await prisma.studioInspirationNote.findFirst({
      where: { studioId: studio.id, inspirationId, userId },
    });
    if (existing) {
      return prisma.studioInspirationNote.update({
        where: { id: existing.id },
        data: { note },
      });
    }
    return prisma.studioInspirationNote.create({
      data: { studioId: studio.id, inspirationId, userId, note },
    });
  }

  async getBudget(bookingId: string, userId: string) {
    const studio = await ensureStudio(bookingId, userId);
    const favs = await prisma.studioFavorite.findMany({ where: { studioId: studio.id } });
    const deco = await prisma.studioDecorationSelection.findMany({ where: { studioId: studio.id } });
    const theme = studio.selectedThemeId ? getThemeById(studio.selectedThemeId) : null;

    const items = [
      ...STUDIO_INSPIRATIONS.filter((i) => favs.some((f) => f.refType === 'INSPIRATION' && f.refId === i.id)),
      ...DECORATION_CONCEPTS.filter((d) => deco.some((s) => s.conceptId === d.id)),
    ];
    if (theme) items.push({ budgetImpact: (theme.budgetMin + theme.budgetMax) / 2 });
    return computeBudgetEstimate(items);
  }

  async aiRecommend(bookingId: string, userId: string, answers: Record<string, unknown>) {
    const studio = await ensureStudio(bookingId, userId);
    await prisma.eventStudio.update({
      where: { id: studio.id },
      data: { aiAnswers: answers },
    });

    const budget = Number(answers.budget) || 500000;
    const style = String(answers.style || 'traditional');
    const venueType = String(answers.venueType || 'indoor');

    const scored = STUDIO_THEMES.map((t) => {
      let score = 0;
      if (t.budgetMin <= budget && t.budgetMax >= budget * 0.5) score += 3;
      if (t.style === style || t.tags.includes(style)) score += 2;
      if (t.venueType === venueType || t.venueType === 'both') score += 2;
      return { theme: t, score };
    })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    const result = {
      recommendedThemes: scored.map((s) => s.theme),
      message: 'AI integration coming soon — these matches are based on your questionnaire answers.',
      confidence: 0.72,
    };

    await prisma.eventStudio.update({
      where: { id: studio.id },
      data: { aiResult: result },
    });

    return result;
  }
}

export const weddingStudioService = new WeddingStudioService();
