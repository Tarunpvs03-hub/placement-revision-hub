const MS_PER_DAY = 86_400_000;

export const CONFIDENCE_INTERVAL_DAYS: Record<number, number> = {
  0: 0, // New -> due immediately
  1: 1, // Needs Review -> 1 day
  2: 3, // Familiar -> 3 days
  3: 7, // Mastered -> 7 days
};

export interface SchedulableQuestion {
  id: string;
  title: string;
  answer: string;
  difficulty: string;
  tags: string[];
  isLocked: boolean;
  confidence: number;
  lastRevisedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  sectionId: string;
  section: {
    id: string;
    name: string;
    slug: string;
    icon: string;
    isFixed: boolean;
  };
}

export interface RevisionLogRecord {
  questionId: string;
  revisedAt: Date;
}

export interface QueuedQuestion extends SchedulableQuestion {
  dueAt: string;
  dueReason: string;
  intervalDays: number;
}

export function normalizeTzOffset(raw: unknown): number {
  const num = typeof raw === 'string' ? Number(raw) : typeof raw === 'number' ? raw : 0;
  if (!Number.isFinite(num)) return 0;
  const rounded = Math.trunc(num);
  return Math.max(-840, Math.min(840, rounded));
}

export function toLocalDateKey(date: Date, tzOffsetMinutes: number): string {
  const localMs = date.getTime() - tzOffsetMinutes * 60_000;
  return new Date(localMs).toISOString().slice(0, 10);
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d + deltaDays);
  return new Date(utc).toISOString().slice(0, 10);
}

function dateKeyDiffDays(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  const utcA = Date.UTC(ay, am - 1, ad);
  const utcB = Date.UTC(by, bm - 1, bd);
  return Math.round((utcA - utcB) / MS_PER_DAY);
}

export function computeRevisionActivity(
  logs: RevisionLogRecord[],
  tzOffsetMinutes: number,
  now: Date = new Date(),
) {
  const todayKey = toLocalDateKey(now, tzOffsetMinutes);
  const yesterdayKey = shiftDateKey(todayKey, -1);

  const activeDays = new Set<string>();
  const revisedTodayIds = new Set<string>();

  for (const log of logs) {
    const key = toLocalDateKey(log.revisedAt, tzOffsetMinutes);
    activeDays.add(key);
    if (key === todayKey) {
      revisedTodayIds.add(log.questionId);
    }
  }

  let currentStreak = 0;
  let cursor = activeDays.has(todayKey)
    ? todayKey
    : activeDays.has(yesterdayKey)
      ? yesterdayKey
      : null;

  while (cursor && activeDays.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  const sortedDays = Array.from(activeDays).sort();
  let bestStreak = 0;
  let running = 0;
  let prevDay: string | null = null;

  for (const day of sortedDays) {
    if (prevDay && dateKeyDiffDays(day, prevDay) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prevDay = day;
  }

  return {
    todayKey,
    revisedTodayIds,
    revisedTodayCount: revisedTodayIds.size,
    currentStreak,
    bestStreak,
  };
}

export function buildRevisionQueue(
  questions: SchedulableQuestion[],
  revisedTodayIds: Set<string>,
  tzOffsetMinutes: number,
  now: Date = new Date(),
): QueuedQuestion[] {
  const todayKey = toLocalDateKey(now, tzOffsetMinutes);
  const candidates: Array<{
    item: QueuedQuestion;
    tier: number;
    dueTime: number;
  }> = [];

  for (const q of questions) {
    if (revisedTodayIds.has(q.id)) continue;

    const intervalDays = CONFIDENCE_INTERVAL_DAYS[q.confidence] ?? 0;
    const dueDate = q.lastRevisedAt
      ? new Date(q.lastRevisedAt.getTime() + intervalDays * MS_PER_DAY)
      : q.createdAt;
    const dueDateKey = toLocalDateKey(dueDate, tzOffsetMinutes);

    const isLowConfidence = q.confidence <= 1;
    const isIntervalDue = dueDate.getTime() <= now.getTime() || dueDateKey <= todayKey;

    if (!isLowConfidence && !isIntervalDue) {
      continue;
    }

    let tier = 3;
    if (q.isLocked && q.confidence <= 1) tier = 0;
    else if (q.confidence === 0 || q.confidence === 1) tier = 1;
    else if (q.confidence === 2) tier = 2;

    let dueReason = 'Due today';
    if (q.confidence === 0) {
      dueReason = q.isLocked ? 'Locked · New' : 'New question';
    } else if (q.confidence === 1) {
      dueReason = q.isLocked ? 'Locked · Needs review' : 'Needs review';
    } else {
      const overdueDays = Math.max(0, dateKeyDiffDays(todayKey, dueDateKey));
      dueReason = overdueDays >= 1 ? `Overdue by ${overdueDays}d` : 'Due for refresh';
    }

    candidates.push({
      tier,
      dueTime: dueDate.getTime(),
      item: {
        ...q,
        dueAt: dueDate.toISOString(),
        dueReason,
        intervalDays,
      },
    });
  }

  candidates.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.item.confidence !== b.item.confidence) {
      return a.item.confidence - b.item.confidence;
    }
    if (a.item.isLocked !== b.item.isLocked) {
      return a.item.isLocked ? -1 : 1;
    }
    return a.dueTime - b.dueTime;
  });

  return candidates.map((c) => c.item);
}
