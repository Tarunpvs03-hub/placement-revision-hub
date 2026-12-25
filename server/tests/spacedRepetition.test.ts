import { describe, expect, it } from 'vitest';
import {
  buildRevisionQueue,
  computeRevisionActivity,
  type SchedulableQuestion,
} from '../src/lib/spacedRepetition.js';

function makeQuestion(
  overrides: Partial<SchedulableQuestion> & { id: string },
): SchedulableQuestion {
  return {
    title: 'Sample question',
    answer: 'Sample answer',
    difficulty: 'MEDIUM',
    tags: [],
    isLocked: false,
    confidence: 0,
    lastRevisedAt: null,
    createdAt: new Date('2026-12-20T08:00:00Z'),
    updatedAt: new Date('2026-12-20T08:00:00Z'),
    sectionId: 'sec_1',
    section: {
      id: 'sec_1',
      name: 'SQL',
      slug: 'sql',
      icon: 'database',
      isFixed: true,
    },
    ...overrides,
  };
}

describe('Spaced repetition helpers', () => {
  it('computes current streak, best streak, and distinct revisedTodayCount in user timezone', () => {
    const now = new Date('2026-12-25T11:00:00Z'); // 16:30 IST (-330)
    const logs = [
      // Past 3-day streak: Dec 10, 11, 12
      { questionId: 'q1', revisedAt: new Date('2026-12-10T10:00:00Z') },
      { questionId: 'q2', revisedAt: new Date('2026-12-11T10:00:00Z') },
      { questionId: 'q3', revisedAt: new Date('2026-12-12T10:00:00Z') },
      // Current 2-day streak: Dec 24 & Dec 25 (with duplicate revision on q1 today)
      { questionId: 'q1', revisedAt: new Date('2026-12-24T12:00:00Z') },
      { questionId: 'q1', revisedAt: new Date('2026-12-25T09:00:00Z') },
      { questionId: 'q1', revisedAt: new Date('2026-12-25T10:00:00Z') },
      { questionId: 'q2', revisedAt: new Date('2026-12-25T10:30:00Z') },
    ];

    const activity = computeRevisionActivity(logs, -330, now);
    expect(activity.todayKey).toBe('2026-12-25');
    expect(activity.revisedTodayCount).toBe(2);
    expect(activity.currentStreak).toBe(2);
    expect(activity.bestStreak).toBe(3);
  });

  it('keeps streak alive before today first revision if yesterday was active', () => {
    const now = new Date('2026-12-25T11:00:00Z');
    const logs = [
      { questionId: 'q1', revisedAt: new Date('2026-12-23T10:00:00Z') },
      { questionId: 'q2', revisedAt: new Date('2026-12-24T10:00:00Z') },
    ];

    const activity = computeRevisionActivity(logs, 0, now);
    expect(activity.revisedTodayCount).toBe(0);
    expect(activity.currentStreak).toBe(2);
    expect(activity.bestStreak).toBe(2);
  });

  it('prioritizes new/needs-review/locked cards and skips already revised today or not-yet-due cards', () => {
    const now = new Date('2026-12-25T12:00:00Z');
    const questions: SchedulableQuestion[] = [
      makeQuestion({
        id: 'mastered_not_due',
        confidence: 3,
        lastRevisedAt: new Date('2026-12-23T10:00:00Z'), // 7d interval -> Dec 30
      }),
      makeQuestion({
        id: 'familiar_due',
        confidence: 2,
        lastRevisedAt: new Date('2026-12-21T10:00:00Z'), // 3d interval -> Dec 24 (overdue 1d)
      }),
      makeQuestion({
        id: 'new_unlocked',
        confidence: 0,
      }),
      makeQuestion({
        id: 'locked_needs_review',
        confidence: 1,
        isLocked: true,
        lastRevisedAt: new Date('2026-12-24T10:00:00Z'),
      }),
      makeQuestion({
        id: 'already_done_today',
        confidence: 0,
      }),
    ];

    const queue = buildRevisionQueue(
      questions,
      new Set(['already_done_today']),
      0,
      now,
    );

    expect(queue.map((q) => q.id)).toEqual([
      'locked_needs_review',
      'new_unlocked',
      'familiar_due',
    ]);
    expect(queue[0].dueReason).toBe('Locked · Needs review');
    expect(queue[2].dueReason).toBe('Overdue by 1d');
  });
});
