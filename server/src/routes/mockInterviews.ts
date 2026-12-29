import { Router } from 'express';
import { Difficulty, InterviewMode, MockStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const promptInputSchema = z.object({
  sectionName: z.string().trim().min(1).max(60).default('General'),
  promptText: z.string().trim().min(2, 'Prompt text is required').max(1000),
  answerNotes: z.string().max(10000).default(''),
  outcome: z.enum(['PENDING', 'STRONG', 'NEEDS_WORK']).default('PENDING'),
});

const createInterviewSchema = z.object({
  mode: z.nativeEnum(InterviewMode).default(InterviewMode.SIMULATOR),
  title: z.string().trim().max(120).optional(),
  company: z.string().trim().max(80).nullable().optional(),
  roundType: z.string().trim().min(1).max(60).default('Technical'),
  interviewDate: z.string().datetime().optional(),
  durationMinutes: z.number().int().min(5).max(180).default(30),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  notes: z.string().max(10000).default(''),
  sectionIds: z.array(z.string().min(1)).max(30).optional(),
  count: z.number().int().min(1).max(15).default(5),
  prompts: z.array(promptInputSchema).max(30).optional(),
});

const updateInterviewSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  company: z.string().trim().max(80).nullable().optional(),
  roundType: z.string().trim().min(1).max(60).optional(),
  durationMinutes: z.number().int().min(5).max(180).optional(),
  status: z.nativeEnum(MockStatus).optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  notes: z.string().max(10000).optional(),
});

const updatePromptSchema = z.object({
  promptText: z.string().trim().min(2).max(1000).optional(),
  answerNotes: z.string().max(10000).optional(),
  outcome: z.enum(['PENDING', 'STRONG', 'NEEDS_WORK']).optional(),
});

const savePromptToBankSchema = z.object({
  sectionId: z.string().min(1, 'Target section is required'),
  difficulty: z.nativeEnum(Difficulty).default(Difficulty.MEDIUM),
  answer: z.string().max(10000).optional(),
});

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const interviewInclude = {
  prompts: {
    orderBy: { sortOrder: 'asc' as const },
    include: {
      sourceQuestion: {
        select: {
          id: true,
          title: true,
          answer: true,
          difficulty: true,
          confidence: true,
          sectionId: true,
        },
      },
    },
  },
};

router.use(requireAuth);

router.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const interviews = await prisma.mockInterview.findMany({
      where: { userId },
      include: interviewInclude,
      orderBy: [{ interviewDate: 'desc' }, { createdAt: 'desc' }],
    });

    res.json({ interviews });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const interview = await prisma.mockInterview.findUnique({
      where: { id },
      include: interviewInclude,
    });

    if (!interview) {
      throw new AppError(404, 'Mock interview not found');
    }
    if (interview.userId !== userId) {
      throw new AppError(403, 'Access denied');
    }

    res.json({ interview });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = createInterviewSchema.parse(req.body);
    const userId = req.user!.userId;

    if (data.mode === InterviewMode.SIMULATOR) {
      const sectionIds = data.sectionIds?.filter(Boolean) || [];
      const pool = await prisma.question.findMany({
        where: {
          userId,
          ...(sectionIds.length > 0 ? { sectionId: { in: sectionIds } } : {}),
        },
        include: {
          section: { select: { name: true } },
        },
      });

      if (pool.length === 0) {
        throw new AppError(
          400,
          'Add questions to your sections first to start an interview simulator.',
        );
      }

      const chosen = shuffleArray(pool).slice(0, Math.min(data.count, pool.length));
      const defaultTitle = data.company
        ? `${data.company} ${data.roundType} Mock`
        : `${data.roundType} Interview Simulator`;

      const interview = await prisma.mockInterview.create({
        data: {
          userId,
          mode: InterviewMode.SIMULATOR,
          title: data.title?.trim() || defaultTitle,
          company: data.company || null,
          roundType: data.roundType,
          durationMinutes: data.durationMinutes,
          status: MockStatus.IN_PROGRESS,
          notes: data.notes,
          prompts: {
            create: chosen.map((q, idx) => ({
              sourceQuestionId: q.id,
              sectionName: q.section.name,
              promptText: q.title,
              sortOrder: idx,
            })),
          },
        },
        include: interviewInclude,
      });

      res.status(201).json({ interview });
      return;
    }

    // LOG mode
    const title =
      data.title?.trim() ||
      (data.company ? `${data.company} — ${data.roundType}` : `${data.roundType} Interview Log`);

    const interview = await prisma.mockInterview.create({
      data: {
        userId,
        mode: InterviewMode.LOG,
        title,
        company: data.company || null,
        roundType: data.roundType,
        interviewDate: data.interviewDate ? new Date(data.interviewDate) : new Date(),
        durationMinutes: data.durationMinutes,
        status: MockStatus.COMPLETED,
        rating: data.rating ?? null,
        notes: data.notes,
        prompts: {
          create: (data.prompts || []).map((p, idx) => ({
            sectionName: p.sectionName,
            promptText: p.promptText,
            answerNotes: p.answerNotes,
            outcome: p.outcome,
            sortOrder: idx,
          })),
        },
      },
      include: interviewInclude,
    });

    res.status(201).json({ interview });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = updateInterviewSchema.parse(req.body);
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const existing = await prisma.mockInterview.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
    if (!existing) {
      throw new AppError(404, 'Mock interview not found');
    }
    if (existing.userId !== userId) {
      throw new AppError(403, 'Access denied');
    }

    const updated = await prisma.mockInterview.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.company !== undefined ? { company: data.company } : {}),
        ...(data.roundType !== undefined ? { roundType: data.roundType } : {}),
        ...(data.durationMinutes !== undefined
          ? { durationMinutes: data.durationMinutes }
          : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.rating !== undefined ? { rating: data.rating } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      },
      include: interviewInclude,
    });

    res.json({ interview: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/prompts', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = promptInputSchema.parse(req.body);
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const existing = await prisma.mockInterview.findUnique({
      where: { id },
      include: { prompts: { select: { sortOrder: true } } },
    });
    if (!existing) {
      throw new AppError(404, 'Mock interview not found');
    }
    if (existing.userId !== userId) {
      throw new AppError(403, 'Access denied');
    }

    const maxSort = existing.prompts.reduce(
      (max, p) => Math.max(max, p.sortOrder),
      -1,
    );

    const prompt = await prisma.mockInterviewPrompt.create({
      data: {
        interviewId: id,
        sectionName: data.sectionName,
        promptText: data.promptText,
        answerNotes: data.answerNotes,
        outcome: data.outcome,
        sortOrder: maxSort + 1,
      },
      include: interviewInclude.prompts.include,
    });

    res.status(201).json({ prompt });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/prompts/:promptId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = updatePromptSchema.parse(req.body);
    const userId = req.user!.userId;
    const id = String(req.params.id);
    const promptId = String(req.params.promptId);

    const interview = await prisma.mockInterview.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
    if (!interview) {
      throw new AppError(404, 'Mock interview not found');
    }
    if (interview.userId !== userId) {
      throw new AppError(403, 'Access denied');
    }

    const existingPrompt = await prisma.mockInterviewPrompt.findFirst({
      where: { id: promptId, interviewId: id },
    });
    if (!existingPrompt) {
      throw new AppError(404, 'Interview prompt not found');
    }

    const prompt = await prisma.mockInterviewPrompt.update({
      where: { id: promptId },
      data: {
        ...(data.promptText !== undefined ? { promptText: data.promptText } : {}),
        ...(data.answerNotes !== undefined ? { answerNotes: data.answerNotes } : {}),
        ...(data.outcome !== undefined ? { outcome: data.outcome } : {}),
      },
      include: interviewInclude.prompts.include,
    });

    res.json({ prompt });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/prompts/:promptId/save-question',
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const data = savePromptToBankSchema.parse(req.body);
      const userId = req.user!.userId;
      const id = String(req.params.id);
      const promptId = String(req.params.promptId);

      const interview = await prisma.mockInterview.findUnique({
        where: { id },
        select: { id: true, userId: true, company: true },
      });
      if (!interview) {
        throw new AppError(404, 'Mock interview not found');
      }
      if (interview.userId !== userId) {
        throw new AppError(403, 'Access denied');
      }

      const prompt = await prisma.mockInterviewPrompt.findFirst({
        where: { id: promptId, interviewId: id },
      });
      if (!prompt) {
        throw new AppError(404, 'Interview prompt not found');
      }

      const section = await prisma.section.findFirst({
        where: {
          id: data.sectionId,
          OR: [{ isFixed: true }, { userId }],
        },
      });
      if (!section) {
        throw new AppError(404, 'Target section not found');
      }

      const result = await prisma.$transaction(async (tx) => {
        const question = await tx.question.create({
          data: {
            userId,
            sectionId: section.id,
            title: prompt.promptText,
            answer: data.answer ?? prompt.answerNotes,
            difficulty: data.difficulty,
            confidence: prompt.outcome === 'NEEDS_WORK' ? 1 : 0,
            tags: interview.company
              ? [interview.company.toLowerCase().replace(/[^a-z0-9_-]/g, '')].filter(
                  Boolean,
                )
              : [],
          },
          include: {
            section: {
              select: { id: true, name: true, slug: true, icon: true, isFixed: true },
            },
          },
        });

        const updatedPrompt = await tx.mockInterviewPrompt.update({
          where: { id: prompt.id },
          data: {
            sourceQuestionId: question.id,
            sectionName: section.name,
          },
          include: interviewInclude.prompts.include,
        });

        return { question, prompt: updatedPrompt };
      });

      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const id = String(req.params.id);

    const existing = await prisma.mockInterview.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
    if (!existing) {
      throw new AppError(404, 'Mock interview not found');
    }
    if (existing.userId !== userId) {
      throw new AppError(403, 'Access denied');
    }

    await prisma.mockInterview.delete({ where: { id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
