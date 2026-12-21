import { Router, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { signAuthToken } from '../lib/jwt.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  AUTH_COOKIE_NAME,
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/auth.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(30)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Username can only contain letters, numbers, _ and -'),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  targetRole: z.string().trim().max(100).optional(),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Username or email is required'),
  password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  targetRole: z.string().trim().max(100).nullable().optional(),
  targetCompanies: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
  dailyGoal: z.number().int().min(1).max(50).optional(),
});

function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: env.isProd ? 'none' : 'lax',
    secure: env.isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function serializeUser(user: {
  id: string;
  name: string;
  username: string;
  email: string;
  targetRole: string | null;
  targetCompanies: string[];
  dailyGoal: number;
  createdAt: Date;
}) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    targetRole: user.targetRole,
    targetCompanies: user.targetCompanies,
    dailyGoal: user.dailyGoal,
    createdAt: user.createdAt,
  };
}

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const emailLower = data.email.toLowerCase();
    const usernameLower = data.username.toLowerCase();

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: emailLower }, { username: usernameLower }],
      },
    });

    if (existing) {
      if (existing.email === emailLower) {
        throw new AppError(409, 'An account with this email already exists');
      }
      throw new AppError(409, 'This username is already taken');
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        name: data.name,
        username: usernameLower,
        email: emailLower,
        passwordHash,
        targetRole: data.targetRole || null,
      },
    });

    const token = signAuthToken({ userId: user.id, username: user.username });
    setAuthCookie(res, token);

    res.status(201).json({ user: serializeUser(user), token });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const identifier = data.identifier.toLowerCase();

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier }, { username: identifier }],
      },
    });

    if (!user) {
      throw new AppError(401, 'Invalid credentials');
    }

    const passwordValid = await bcrypt.compare(data.password, user.passwordHash);
    if (!passwordValid) {
      throw new AppError(401, 'Invalid credentials');
    }

    const token = signAuthToken({ userId: user.id, username: user.username });
    setAuthCookie(res, token);

    res.json({ user: serializeUser(user), token });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (_req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: env.isProd ? 'none' : 'lax',
    secure: env.isProd,
    path: '/',
  });
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
    });

    if (!user) {
      throw new AppError(404, 'User not found');
    }

    res.json({ user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
});

router.patch('/profile', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const data = updateProfileSchema.parse(req.body);
    const user = await prisma.user.update({
      where: { id: req.user!.userId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.targetRole !== undefined ? { targetRole: data.targetRole } : {}),
        ...(data.targetCompanies !== undefined ? { targetCompanies: data.targetCompanies } : {}),
        ...(data.dailyGoal !== undefined ? { dailyGoal: data.dailyGoal } : {}),
      },
    });

    res.json({ user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
});

export default router;
