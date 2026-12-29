import { Router } from 'express';
import { z } from 'zod';
import { ensureCoreSections, prisma } from '../lib/prisma.js';
import { ensureStarterFaqsForUser } from '../lib/starterFaqSeeder.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const createSectionSchema = z.object({
  name: z.string().trim().min(2, 'Section name must be at least 2 characters').max(50),
  description: z.string().trim().max(200).optional(),
  icon: z.string().trim().min(1).max(30).optional(),
});

const updateSectionSchema = z.object({
  name: z.string().trim().min(2).max(50).optional(),
  description: z.string().trim().max(200).optional(),
  icon: z.string().trim().min(1).max(30).optional(),
});

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

router.use(requireAuth);

router.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    await ensureCoreSections();
    const userId = req.user!.userId;
    await ensureStarterFaqsForUser(userId);

    const sections = await prisma.section.findMany({
      where: {
        OR: [{ isFixed: true }, { userId }],
      },
      orderBy: [{ isFixed: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const userQuestions = await prisma.question.findMany({
      where: { userId },
      select: { sectionId: true, isLocked: true, confidence: true },
    });

    const countsBySection = new Map<
      string,
      { total: number; locked: number; mastered: number }
    >();

    for (const q of userQuestions) {
      const entry = countsBySection.get(q.sectionId) || {
        total: 0,
        locked: 0,
        mastered: 0,
      };
      entry.total += 1;
      if (q.isLocked) entry.locked += 1;
      if (q.confidence >= 3) entry.mastered += 1;
      countsBySection.set(q.sectionId, entry);
    }

    const enriched = sections.map((section) => {
      const stats = countsBySection.get(section.id) || {
        total: 0,
        locked: 0,
        mastered: 0,
      };
      return {
        ...section,
        questionCount: stats.total,
        lockedCount: stats.locked,
        masteredCount: stats.mastered,
      };
    });

    res.json({ sections: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    await ensureCoreSections();
    const data = createSectionSchema.parse(req.body);
    const userId = req.user!.userId;
    const slug = slugify(data.name);

    if (!slug) {
      throw new AppError(400, 'Section name must include alphanumeric characters');
    }

    const conflict = await prisma.section.findFirst({
      where: {
        slug,
        OR: [{ ownerKey: 'SYSTEM' }, { ownerKey: userId }],
      },
    });

    if (conflict) {
      throw new AppError(409, `A section named "${conflict.name}" already exists`);
    }

    const section = await prisma.section.create({
      data: {
        name: data.name,
        slug,
        description: data.description || `Custom revision notes for ${data.name}`,
        icon: data.icon || 'folder-kanban',
        isFixed: false,
        sortOrder: 100,
        ownerKey: userId,
        userId,
      },
    });

    res.status(201).json({
      section: {
        ...section,
        questionCount: 0,
        lockedCount: 0,
        masteredCount: 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = updateSectionSchema.parse(req.body);
    const userId = req.user!.userId;

    const id = String(req.params.id);

    const existing = await prisma.section.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new AppError(404, 'Section not found');
    }

    if (existing.isFixed) {
      throw new AppError(403, 'Fixed core placement sections cannot be modified');
    }

    if (existing.userId !== userId) {
      throw new AppError(403, 'You can only edit your own custom sections');
    }

    let nextSlug = existing.slug;
    if (data.name && data.name !== existing.name) {
      nextSlug = slugify(data.name);
      if (!nextSlug) {
        throw new AppError(400, 'Section name must include alphanumeric characters');
      }

      const conflict = await prisma.section.findFirst({
        where: {
          id: { not: existing.id },
          slug: nextSlug,
          OR: [{ ownerKey: 'SYSTEM' }, { ownerKey: userId }],
        },
      });
      if (conflict) {
        throw new AppError(409, `A section named "${conflict.name}" already exists`);
      }
    }

    const updated = await prisma.section.update({
      where: { id: existing.id },
      data: {
        ...(data.name !== undefined ? { name: data.name, slug: nextSlug } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.icon !== undefined ? { icon: data.icon } : {}),
      },
    });

    res.json({ section: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const existing = await prisma.section.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new AppError(404, 'Section not found');
    }

    if (existing.isFixed) {
      throw new AppError(403, 'Fixed core placement sections cannot be deleted');
    }

    if (existing.userId !== userId) {
      throw new AppError(403, 'You can only delete your own custom sections');
    }

    await prisma.section.delete({ where: { id: existing.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
