import { Router } from 'express';
import { Difficulty, MockStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const createAssignmentSchema = z.object({
  title: z.string().trim().max(120).optional(),
  sectionIds: z.array(z.string().min(1)).max(30).optional(),
  difficulty: z.nativeEnum(Difficulty).nullable().optional(),
  count: z.number().int().min(1).max(50).default(10),
  timeLimitMinutes: z.number().int().min(0).max(180).default(20),
  prioritizeWeak: z.boolean().default(true),
});

const updateItemSchema = z.object({
  userResponse: z.string().max(10000).optional(),
  isCorrect: z.boolean().nullable().optional(),
});

const submitAssignmentSchema = z.object({
  durationSeconds: z.number().int().min(0).max(86400).default(0),
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        userResponse: z.string().max(10000).optional(),
        isCorrect: z.boolean().nullable().optional(),
      }),
    )
    .optional(),
});

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const assignmentInclude = {
  items: {
    orderBy: { sortOrder: 'asc' as const },
    include: {
      question: {
        include: {
          section: {
            select: { id: true, name: true, slug: true, icon: true, isFixed: true },
          },
        },
      },
    },
  },
};

router.use(requireAuth);

router.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const assignments = await prisma.mockAssignment.findMany({
      where: { userId },
      include: assignmentInclude,
      orderBy: { createdAt: 'desc' },
    });

    res.json({ assignments });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const assignment = await prisma.mockAssignment.findUnique({
      where: { id },
      include: assignmentInclude,
    });

    if (!assignment) {
      throw new AppError(404, 'Mock assignment not found');
    }
    if (assignment.userId !== userId) {
      throw new AppError(403, 'Access denied');
    }

    res.json({ assignment });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = createAssignmentSchema.parse(req.body);
    const userId = req.user!.userId;
    const sectionIds = data.sectionIds?.filter(Boolean) || [];

    const pool = await prisma.question.findMany({
      where: {
        userId,
        ...(sectionIds.length > 0 ? { sectionId: { in: sectionIds } } : {}),
        ...(data.difficulty ? { difficulty: data.difficulty } : {}),
      },
      include: {
        section: {
          select: { id: true, name: true },
        },
      },
    });

    if (pool.length === 0) {
      throw new AppError(
        400,
        'No questions match those filters. Add questions to your sections first.',
      );
    }

    let orderedPool = shuffleArray(pool);
    if (data.prioritizeWeak) {
      orderedPool.sort((a, b) => a.confidence - b.confidence);
    }
    const chosen = orderedPool.slice(0, Math.min(data.count, orderedPool.length));

    const sectionNames = Array.from(new Set(chosen.map((q) => q.section.name)));
    const defaultTitle =
      sectionNames.length <= 2
        ? `${sectionNames.join(' & ')} Practice (${chosen.length} Qs)`
        : `Mixed Placement Practice (${chosen.length} Qs)`;

    const assignment = await prisma.mockAssignment.create({
      data: {
        userId,
        title: data.title?.trim() || defaultTitle,
        sectionIds,
        difficulty: data.difficulty ?? null,
        timeLimitMinutes: data.timeLimitMinutes,
        totalQuestions: chosen.length,
        items: {
          create: chosen.map((q, idx) => ({
            questionId: q.id,
            sortOrder: idx,
          })),
        },
      },
      include: assignmentInclude,
    });

    res.status(201).json({ assignment });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/items/:itemId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = updateItemSchema.parse(req.body);
    const userId = req.user!.userId;
    const id = String(req.params.id);
    const itemId = String(req.params.itemId);

    const assignment = await prisma.mockAssignment.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
    if (!assignment) {
      throw new AppError(404, 'Mock assignment not found');
    }
    if (assignment.userId !== userId) {
      throw new AppError(403, 'Access denied');
    }

    const existingItem = await prisma.mockAssignmentItem.findFirst({
      where: { id: itemId, assignmentId: id },
    });
    if (!existingItem) {
      throw new AppError(404, 'Assignment item not found');
    }

    const updatedItem = await prisma.mockAssignmentItem.update({
      where: { id: itemId },
      data: {
        ...(data.userResponse !== undefined ? { userResponse: data.userResponse } : {}),
        ...(data.isCorrect !== undefined
          ? { isCorrect: data.isCorrect, answeredAt: new Date() }
          : {}),
      },
      include: assignmentInclude.items.include,
    });

    res.json({ item: updatedItem });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/submit', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = submitAssignmentSchema.parse(req.body);
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const existing = await prisma.mockAssignment.findUnique({
      where: { id },
      include: {
        items: {
          include: { question: { select: { id: true, confidence: true } } },
        },
      },
    });

    if (!existing) {
      throw new AppError(404, 'Mock assignment not found');
    }
    if (existing.userId !== userId) {
      throw new AppError(403, 'Access denied');
    }

    const now = new Date();
    const submittedMap = new Map(
      (data.items || []).map((item) => [item.id, item]),
    );

    const updatedAssignment = await prisma.$transaction(async (tx) => {
      let score = 0;

      for (const item of existing.items) {
        const patch = submittedMap.get(item.id);
        const finalResponse =
          patch?.userResponse !== undefined ? patch.userResponse : item.userResponse;
        const finalCorrect =
          patch?.isCorrect !== undefined ? patch.isCorrect : item.isCorrect;

        if (patch) {
          await tx.mockAssignmentItem.update({
            where: { id: item.id },
            data: {
              userResponse: finalResponse,
              isCorrect: finalCorrect,
              answeredAt: finalCorrect !== null ? now : item.answeredAt,
            },
          });
        }

        if (finalCorrect === true) {
          score += 1;
          const nextConfidence =
            item.question.confidence < 2 ? 2 : item.question.confidence;
          await tx.question.update({
            where: { id: item.questionId },
            data: {
              confidence: nextConfidence,
              lastRevisedAt: now,
            },
          });
          await tx.revisionLog.create({
            data: {
              userId,
              questionId: item.questionId,
              confidence: nextConfidence,
              revisedAt: now,
            },
          });
        } else if (finalCorrect === false) {
          await tx.question.update({
            where: { id: item.questionId },
            data: {
              confidence: 1,
              lastRevisedAt: now,
            },
          });
          await tx.revisionLog.create({
            data: {
              userId,
              questionId: item.questionId,
              confidence: 1,
              revisedAt: now,
            },
          });
        }
      }

      return tx.mockAssignment.update({
        where: { id },
        data: {
          status: MockStatus.COMPLETED,
          score,
          durationSeconds: data.durationSeconds,
          completedAt: now,
        },
        include: assignmentInclude,
      });
    });

    res.json({ assignment: updatedAssignment });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const existing = await prisma.mockAssignment.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });

    if (!existing) {
      throw new AppError(404, 'Mock assignment not found');
    }
    if (existing.userId !== userId) {
      throw new AppError(403, 'Access denied');
    }

    await prisma.mockAssignment.delete({ where: { id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
