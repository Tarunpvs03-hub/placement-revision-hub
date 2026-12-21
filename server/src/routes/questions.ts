import { Router } from 'express';
import { Difficulty } from '@prisma/client';
import { z } from 'zod';
import { ensureCoreSections, prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const createQuestionSchema = z.object({
  sectionId: z.string().min(1, 'Section is required'),
  title: z.string().trim().min(3, 'Question must be at least 3 characters').max(500),
  answer: z.string().trim().max(10000).optional(),
  difficulty: z.nativeEnum(Difficulty).optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
  confidence: z.number().int().min(0).max(3).optional(),
});

const updateQuestionSchema = z.object({
  title: z.string().trim().min(3).max(500).optional(),
  answer: z.string().trim().max(10000).optional(),
  difficulty: z.nativeEnum(Difficulty).optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
  isLocked: z.boolean().optional(),
  confidence: z.number().int().min(0).max(3).optional(),
  markRevised: z.boolean().optional(),
});

router.use(requireAuth);

router.get('/stats', async (req: AuthenticatedRequest, res, next) => {
  try {
    await ensureCoreSections();
    const userId = req.user!.userId;

    const [totalQuestions, lockedQuestions, masteredQuestions, customSectionsCount] =
      await Promise.all([
        prisma.question.count({ where: { userId } }),
        prisma.question.count({ where: { userId, isLocked: true } }),
        prisma.question.count({ where: { userId, confidence: 3 } }),
        prisma.section.count({ where: { userId, isFixed: false } }),
      ]);

    res.json({
      stats: {
        totalQuestions,
        lockedQuestions,
        masteredQuestions,
        customSectionsCount,
        mockAssignments: 0,
        mockInterviews: 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const sectionId =
      typeof req.query.sectionId === 'string' ? req.query.sectionId : undefined;
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : undefined;
    const lockedParam =
      typeof req.query.locked === 'string' ? req.query.locked : undefined;
    const difficultyParam =
      typeof req.query.difficulty === 'string' ? req.query.difficulty : undefined;

    const questions = await prisma.question.findMany({
      where: {
        userId,
        ...(sectionId ? { sectionId } : {}),
        ...(lockedParam === 'true'
          ? { isLocked: true }
          : lockedParam === 'false'
            ? { isLocked: false }
            : {}),
        ...(difficultyParam && difficultyParam in Difficulty
          ? { difficulty: difficultyParam as Difficulty }
          : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: 'insensitive' } },
                { answer: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        section: {
          select: { id: true, name: true, slug: true, isFixed: true },
        },
      },
      orderBy: [{ isLocked: 'desc' }, { updatedAt: 'desc' }],
    });

    res.json({ questions });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    await ensureCoreSections();
    const data = createQuestionSchema.parse(req.body);
    const userId = req.user!.userId;

    const section = await prisma.section.findFirst({
      where: {
        id: data.sectionId,
        OR: [{ isFixed: true }, { userId }],
      },
    });

    if (!section) {
      throw new AppError(404, 'Section not found or access denied');
    }

    const question = await prisma.question.create({
      data: {
        userId,
        sectionId: section.id,
        title: data.title,
        answer: data.answer || '',
        difficulty: data.difficulty || Difficulty.MEDIUM,
        tags: data.tags || [],
        confidence: data.confidence ?? 0,
      },
      include: {
        section: {
          select: { id: true, name: true, slug: true, isFixed: true },
        },
      },
    });

    res.status(201).json({ question });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = updateQuestionSchema.parse(req.body);
    const userId = req.user!.userId;

    const id = String(req.params.id);

    const existing = await prisma.question.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new AppError(404, 'Question not found');
    }

    if (existing.userId !== userId) {
      throw new AppError(403, 'You can only modify your own questions');
    }

    const editingContent =
      data.title !== undefined ||
      data.answer !== undefined ||
      data.difficulty !== undefined ||
      data.tags !== undefined;

    if (existing.isLocked && editingContent && data.isLocked !== false) {
      throw new AppError(
        409,
        'This question is locked for revision. Unlock it before editing content.',
      );
    }

    const updated = await prisma.question.update({
      where: { id: existing.id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.answer !== undefined ? { answer: data.answer } : {}),
        ...(data.difficulty !== undefined ? { difficulty: data.difficulty } : {}),
        ...(data.tags !== undefined ? { tags: data.tags } : {}),
        ...(data.isLocked !== undefined ? { isLocked: data.isLocked } : {}),
        ...(data.confidence !== undefined ? { confidence: data.confidence } : {}),
        ...(data.markRevised ? { lastRevisedAt: new Date() } : {}),
      },
      include: {
        section: {
          select: { id: true, name: true, slug: true, isFixed: true },
        },
      },
    });

    res.json({ question: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const existing = await prisma.question.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new AppError(404, 'Question not found');
    }

    if (existing.userId !== userId) {
      throw new AppError(403, 'You can only delete your own questions');
    }

    if (existing.isLocked) {
      throw new AppError(
        409,
        'This question is locked for revision. Unlock it before deleting.',
      );
    }

    await prisma.question.delete({ where: { id: existing.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
