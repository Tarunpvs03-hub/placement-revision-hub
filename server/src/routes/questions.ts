import { Router } from 'express';
import { Difficulty } from '@prisma/client';
import { z } from 'zod';
import { ensureCoreSections, prisma } from '../lib/prisma.js';
import { ensureStarterFaqsForUser } from '../lib/starterFaqSeeder.js';
import {
  buildRevisionQueue,
  computeRevisionActivity,
  normalizeTzOffset,
} from '../lib/spacedRepetition.js';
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

const reviseQuestionSchema = z.object({
  confidence: z.number().int().min(0).max(3),
});

router.use(requireAuth);

router.get('/stats', async (req: AuthenticatedRequest, res, next) => {
  try {
    await ensureCoreSections();
    const userId = req.user!.userId;
    await ensureStarterFaqsForUser(userId);
    const tzOffset = normalizeTzOffset(req.query.tzOffset);

    const [
      user,
      totalQuestions,
      lockedQuestions,
      masteredQuestions,
      customSectionsCount,
      mockAssignmentsCount,
      mockInterviewsCount,
      questions,
      revisionLogs,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { dailyGoal: true },
      }),
      prisma.question.count({ where: { userId } }),
      prisma.question.count({ where: { userId, isLocked: true } }),
      prisma.question.count({ where: { userId, confidence: 3 } }),
      prisma.section.count({ where: { userId, isFixed: false } }),
      prisma.mockAssignment.count({ where: { userId } }),
      prisma.mockInterview.count({ where: { userId } }),
      prisma.question.findMany({
        where: { userId },
        include: {
          section: {
            select: { id: true, name: true, slug: true, icon: true, isFixed: true },
          },
        },
      }),
      prisma.revisionLog.findMany({
        where: { userId },
        select: { questionId: true, revisedAt: true },
        orderBy: { revisedAt: 'desc' },
      }),
    ]);

    const activity = computeRevisionActivity(revisionLogs, tzOffset);
    const dueQueue = buildRevisionQueue(
      questions,
      activity.revisedTodayIds,
      tzOffset,
    );

    res.json({
      stats: {
        totalQuestions,
        lockedQuestions,
        masteredQuestions,
        customSectionsCount,
        mockAssignments: mockAssignmentsCount,
        mockInterviews: mockInterviewsCount,
        dailyGoal: user?.dailyGoal ?? 5,
        revisedToday: activity.revisedTodayCount,
        dueTodayCount: dueQueue.length,
        currentStreak: activity.currentStreak,
        bestStreak: activity.bestStreak,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/revision-queue', async (req: AuthenticatedRequest, res, next) => {
  try {
    await ensureCoreSections();
    const userId = req.user!.userId;
    const tzOffset = normalizeTzOffset(req.query.tzOffset);
    const includeAllDue = req.query.allDue === 'true';

    const [user, questions, revisionLogs] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { dailyGoal: true },
      }),
      prisma.question.findMany({
        where: { userId },
        include: {
          section: {
            select: { id: true, name: true, slug: true, icon: true, isFixed: true },
          },
        },
      }),
      prisma.revisionLog.findMany({
        where: { userId },
        select: { questionId: true, revisedAt: true },
        orderBy: { revisedAt: 'desc' },
      }),
    ]);

    const dailyGoal = user?.dailyGoal ?? 5;
    const activity = computeRevisionActivity(revisionLogs, tzOffset);
    const dueItems = buildRevisionQueue(
      questions,
      activity.revisedTodayIds,
      tzOffset,
    );

    const remainingToday = Math.max(dailyGoal - activity.revisedTodayCount, 0);
    const queue = includeAllDue ? dueItems : dueItems.slice(0, remainingToday);

    res.json({
      summary: {
        dailyGoal,
        revisedToday: activity.revisedTodayCount,
        remainingToday,
        totalDueCount: dueItems.length,
        currentStreak: activity.currentStreak,
        bestStreak: activity.bestStreak,
        goalCompleted: activity.revisedTodayCount >= dailyGoal,
      },
      queue,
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
          select: { id: true, name: true, slug: true, icon: true, isFixed: true },
        },
      },
      orderBy: [{ isLocked: 'desc' }, { updatedAt: 'desc' }],
    });

    res.json({ questions });
  } catch (err) {
    next(err);
  }
});

const seedFaqsSchema = z.object({
  sectionSlug: z.string().trim().min(1).optional(),
});

router.post('/seed-faqs', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = seedFaqsSchema.parse(req.body || {});
    const userId = req.user!.userId;
    const added = await ensureStarterFaqsForUser(userId, {
      force: true,
      sectionSlug: data.sectionSlug,
    });
    res.json({ added });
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
          select: { id: true, name: true, slug: true, icon: true, isFixed: true },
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

    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.question.update({
        where: { id: existing.id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.answer !== undefined ? { answer: data.answer } : {}),
          ...(data.difficulty !== undefined ? { difficulty: data.difficulty } : {}),
          ...(data.tags !== undefined ? { tags: data.tags } : {}),
          ...(data.isLocked !== undefined ? { isLocked: data.isLocked } : {}),
          ...(data.confidence !== undefined ? { confidence: data.confidence } : {}),
          ...(data.markRevised ? { lastRevisedAt: now } : {}),
        },
        include: {
          section: {
            select: { id: true, name: true, slug: true, icon: true, isFixed: true },
          },
        },
      });

      if (data.markRevised) {
        await tx.revisionLog.create({
          data: {
            userId,
            questionId: existing.id,
            confidence: saved.confidence,
            revisedAt: now,
          },
        });
      }

      return saved;
    });

    res.json({ question: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/revise', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = reviseQuestionSchema.parse(req.body);
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const existing = await prisma.question.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Question not found');
    }
    if (existing.userId !== userId) {
      throw new AppError(403, 'You can only revise your own questions');
    }

    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.question.update({
        where: { id: existing.id },
        data: {
          confidence: data.confidence,
          lastRevisedAt: now,
        },
        include: {
          section: {
            select: { id: true, name: true, slug: true, icon: true, isFixed: true },
          },
        },
      });

      await tx.revisionLog.create({
        data: {
          userId,
          questionId: existing.id,
          confidence: data.confidence,
          revisedAt: now,
        },
      });

      return saved;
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
