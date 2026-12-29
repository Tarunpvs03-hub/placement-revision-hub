import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { googleTokenVerifier } from '../src/lib/googleAuth.js';
import { ensureCoreSections, prisma } from '../src/lib/prisma.js';

const app = createApp();

const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
const userA = {
  name: 'Alice Student',
  username: `alice_${suffix}`,
  email: `alice_${suffix}@example.com`,
  password: 'password123',
  targetRole: 'SDE Intern',
};
const userB = {
  name: 'Bob Student',
  username: `bob_${suffix}`,
  email: `bob_${suffix}@example.com`,
  password: 'password123',
};

let tokenA = '';
let tokenB = '';
let fixedSqlSectionId = '';
let customSectionIdA = '';
let questionIdA = '';

beforeAll(async () => {
  await ensureCoreSections();
});

const googleEmail = `google_${suffix}@example.com`;
const googleSub = `google_sub_${suffix}`;

afterAll(async () => {
  vi.restoreAllMocks();
  await prisma.user.deleteMany({
    where: {
      OR: [
        { username: { in: [userA.username, userB.username] } },
        { email: googleEmail },
      ],
    },
  });
  await prisma.$disconnect();
});

describe('Placement Revision Hub API', () => {
  it('returns health status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('registers two independent users', async () => {
    const resA = await request(app).post('/api/auth/register').send(userA);
    expect(resA.status).toBe(201);
    expect(resA.body.user.username).toBe(userA.username);
    tokenA = resA.body.token;

    const resB = await request(app).post('/api/auth/register').send(userB);
    expect(resB.status).toBe(201);
    tokenB = resB.body.token;
  });

  it('lists fixed core placement sections and blocks deleting them', async () => {
    const res = await request(app)
      .get('/api/sections')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(res.status).toBe(200);
    const slugs = res.body.sections.map((s: { slug: string }) => s.slug);
    expect(slugs).toEqual(
      expect.arrayContaining(['dsa', 'sql', 'operating-systems', 'computer-networks']),
    );

    const sqlSection = res.body.sections.find(
      (s: { slug: string }) => s.slug === 'sql',
    );
    fixedSqlSectionId = sqlSection.id;

    const deleteFixed = await request(app)
      .delete(`/api/sections/${fixedSqlSectionId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(deleteFixed.status).toBe(403);
  });

  it('allows creating custom sections isolated per user', async () => {
    const createRes = await request(app)
      .post('/api/sections')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'System Design', description: 'HLD & LLD prep' });
    expect(createRes.status).toBe(201);
    customSectionIdA = createRes.body.section.id;
    expect(createRes.body.section.isFixed).toBe(false);

    const listB = await request(app)
      .get('/api/sections')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(listB.status).toBe(200);
    const bIds = listB.body.sections.map((s: { id: string }) => s.id);
    expect(bIds).not.toContain(customSectionIdA);
  });

  it('creates, locks, protects, and unlocks user questions with isolation', async () => {
    const createQ = await request(app)
      .post('/api/questions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sectionId: fixedSqlSectionId,
        title: 'Explain ACID properties in SQL databases',
        answer: 'Atomicity, Consistency, Isolation, Durability.',
        difficulty: 'MEDIUM',
        tags: ['transactions', 'dbms'],
      });
    expect(createQ.status).toBe(201);
    questionIdA = createQ.body.question.id;

    // User B gets starter SQL FAQs, and does NOT see User A's custom question
    const listB = await request(app)
      .get(`/api/questions?sectionId=${fixedSqlSectionId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(listB.status).toBe(200);
    expect(listB.body.questions.length).toBeGreaterThanOrEqual(6);
    const titlesB = listB.body.questions.map((q: { title: string }) => q.title);
    expect(titlesB).not.toContain('Explain ACID properties in SQL databases');

    // Verify restoring FAQs skips duplicates and restores deleted ones
    const faqToDelete = listB.body.questions.find(
      (q: { tags: string[] }) => q.tags.includes('faq'),
    );
    expect(faqToDelete).toBeTruthy();
    await request(app)
      .delete(`/api/questions/${faqToDelete.id}`)
      .set('Authorization', `Bearer ${tokenB}`);

    const restoreRes = await request(app)
      .post('/api/questions/seed-faqs')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ sectionSlug: 'sql' });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.added).toBe(1);

    // Lock the question for revision
    const lockRes = await request(app)
      .patch(`/api/questions/${questionIdA}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ isLocked: true, confidence: 3, markRevised: true });
    expect(lockRes.status).toBe(200);
    expect(lockRes.body.question.isLocked).toBe(true);

    // Editing content while locked should be blocked (409)
    const editWhileLocked = await request(app)
      .patch(`/api/questions/${questionIdA}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Should fail while locked' });
    expect(editWhileLocked.status).toBe(409);

    // Unlock and edit
    const unlockAndEdit = await request(app)
      .patch(`/api/questions/${questionIdA}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ isLocked: false, title: 'Explain ACID properties & isolation levels' });
    expect(unlockAndEdit.status).toBe(200);
    expect(unlockAndEdit.body.question.isLocked).toBe(false);
  });

  it('creates and signs in a Google OAuth user and rejects password login for Google-only accounts', async () => {
    const verifySpy = vi.spyOn(googleTokenVerifier, 'verify').mockResolvedValueOnce({
      sub: googleSub,
      email: googleEmail,
      emailVerified: true,
      name: 'Google Student',
      picture: 'https://example.com/avatar.png',
    });

    const googleRes = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'mock-id-token' });

    expect(verifySpy).toHaveBeenCalledWith('mock-id-token');
    expect(googleRes.status).toBe(200);
    expect(googleRes.body.user.email).toBe(googleEmail);
    expect(googleRes.body.user.hasPassword).toBe(false);
    expect(googleRes.body.token).toBeTruthy();

    const passwordAttempt = await request(app)
      .post('/api/auth/login')
      .send({ identifier: googleEmail, password: 'somepassword' });
    expect(passwordAttempt.status).toBe(401);
  });

  it('links Google OAuth to an existing email/password account', async () => {
    vi.spyOn(googleTokenVerifier, 'verify').mockResolvedValueOnce({
      sub: `linked_sub_${suffix}`,
      email: userA.email,
      emailVerified: true,
      name: userA.name,
      picture: null,
    });

    const linkRes = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'mock-linked-token' });

    expect(linkRes.status).toBe(200);
    expect(linkRes.body.user.username).toBe(userA.username);
    expect(linkRes.body.user.hasPassword).toBe(true);
  });

  it('builds spaced-repetition revision queue and tracks daily progress and streak', async () => {
    const freshQ = await request(app)
      .post('/api/questions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sectionId: fixedSqlSectionId,
        title: 'Explain B-Tree vs Hash Index in SQL',
        answer: 'B-Tree supports range queries; Hash only supports equality.',
        difficulty: 'MEDIUM',
      });
    expect(freshQ.status).toBe(201);

    const queueBefore = await request(app)
      .get('/api/questions/revision-queue?tzOffset=-330&allDue=true')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(queueBefore.status).toBe(200);
    expect(queueBefore.body.summary.dailyGoal).toBe(5);
    expect(queueBefore.body.queue.length).toBeGreaterThanOrEqual(1);

    const targetQuestionId = freshQ.body.question.id as string;
    const queuedIds = queueBefore.body.queue.map((q: { id: string }) => q.id);
    expect(queuedIds).toContain(targetQuestionId);

    const reviseRes = await request(app)
      .post(`/api/questions/${targetQuestionId}/revise`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ confidence: 2 });
    expect(reviseRes.status).toBe(200);
    expect(reviseRes.body.question.confidence).toBe(2);
    expect(reviseRes.body.question.lastRevisedAt).toBeTruthy();

    const statsAfter = await request(app)
      .get('/api/questions/stats?tzOffset=-330')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(statsAfter.status).toBe(200);
    expect(statsAfter.body.stats.revisedToday).toBeGreaterThanOrEqual(1);
    expect(statsAfter.body.stats.currentStreak).toBeGreaterThanOrEqual(1);

    const queueAfter = await request(app)
      .get('/api/questions/revision-queue?tzOffset=-330&allDue=true')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(queueAfter.status).toBe(200);
    const remainingIds = queueAfter.body.queue.map((q: { id: string }) => q.id);
    expect(remainingIds).not.toContain(targetQuestionId);
  });

  it('creates, grades, and submits a mock assignment updating dashboard stats', async () => {
    const createRes = await request(app)
      .post('/api/mock-assignments')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'SQL Quick Drill',
        sectionIds: [fixedSqlSectionId],
        count: 5,
        timeLimitMinutes: 10,
      });
    expect(createRes.status).toBe(201);
    const assignment = createRes.body.assignment;
    expect(assignment.items.length).toBeGreaterThanOrEqual(1);

    const firstItem = assignment.items[0];
    const submitRes = await request(app)
      .post(`/api/mock-assignments/${assignment.id}/submit`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        durationSeconds: 95,
        items: [
          {
            id: firstItem.id,
            userResponse: 'My practice answer',
            isCorrect: false,
          },
        ],
      });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.assignment.status).toBe('COMPLETED');
    expect(submitRes.body.assignment.score).toBe(0);

    const statsRes = await request(app)
      .get('/api/questions/stats?tzOffset=-330')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.stats.mockAssignments).toBeGreaterThanOrEqual(1);
  });

  it('supports mock interview simulator, experience log, and saving a prompt to Revision Hub', async () => {
    const simRes = await request(app)
      .post('/api/mock-interviews')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        mode: 'SIMULATOR',
        company: 'Atlassian',
        roundType: 'Technical',
        durationMinutes: 30,
        count: 3,
      });
    expect(simRes.status).toBe(201);
    expect(simRes.body.interview.prompts.length).toBeGreaterThanOrEqual(1);

    const logRes = await request(app)
      .post('/api/mock-interviews')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        mode: 'LOG',
        company: 'Amazon',
        roundType: 'Round 1',
        rating: 4,
        notes: 'Good DSA, need to review SQL isolation levels.',
        prompts: [
          {
            sectionName: 'SQL',
            promptText: 'Explain phantom reads vs non-repeatable reads',
            answerNotes: 'Phantom reads involve new rows matching a WHERE range.',
            outcome: 'NEEDS_WORK',
          },
        ],
      });
    expect(logRes.status).toBe(201);
    const loggedPrompt = logRes.body.interview.prompts[0];

    const saveRes = await request(app)
      .post(
        `/api/mock-interviews/${logRes.body.interview.id}/prompts/${loggedPrompt.id}/save-question`,
      )
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ sectionId: fixedSqlSectionId, difficulty: 'MEDIUM' });
    expect(saveRes.status).toBe(201);
    expect(saveRes.body.question.title).toBe(
      'Explain phantom reads vs non-repeatable reads',
    );
    expect(saveRes.body.question.confidence).toBe(1);
    expect(saveRes.body.prompt.sourceQuestionId).toBe(saveRes.body.question.id);

    const statsRes = await request(app)
      .get('/api/questions/stats?tzOffset=-330')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.stats.mockInterviews).toBeGreaterThanOrEqual(2);
  });
});
