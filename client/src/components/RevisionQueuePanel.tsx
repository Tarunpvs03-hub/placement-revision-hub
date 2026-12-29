import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Layers,
  Lock,
  Sparkles,
  Target,
} from 'lucide-react';
import { SectionIcon } from '../lib/sectionIcon';
import type {
  Difficulty,
  QueuedQuestion,
  RevisionQueueSummary,
} from '../types';

const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  EASY: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  MEDIUM: 'bg-amber-50 text-amber-700 border-amber-200',
  HARD: 'bg-rose-50 text-rose-700 border-rose-200',
};

const RATING_OPTIONS = [
  { level: 1, label: 'Needs Review', hint: '1d', style: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100' },
  { level: 2, label: 'Familiar', hint: '3d', style: 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100' },
  { level: 3, label: 'Mastered', hint: '7d', style: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100' },
];

interface RevisionQueuePanelProps {
  summary: RevisionQueueSummary;
  queue: QueuedQuestion[];
  totalQuestions: number;
  targetCompanies: string[];
  showAllDue: boolean;
  onToggleShowAllDue: (next: boolean) => void;
  onRevise: (questionId: string, confidence: number) => Promise<void>;
  onStartFlashcards?: () => void;
  onOpenSection: (sectionId: string) => void;
  onEditGoal: () => void;
}

export function RevisionQueuePanel({
  summary,
  queue,
  totalQuestions,
  targetCompanies,
  showAllDue,
  onToggleShowAllDue,
  onRevise,
  onStartFlashcards,
  onOpenSection,
  onEditGoal,
}: RevisionQueuePanelProps) {
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const progressPercent = Math.min(
    100,
    Math.round((summary.revisedToday / Math.max(summary.dailyGoal, 1)) * 100),
  );

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleRate = async (questionId: string, level: number) => {
    setSubmittingId(questionId);
    try {
      await onRevise(questionId, level);
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Daily Progress & Streak Banner */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Target className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Today&apos;s Revision Goal
                </h2>
                <p className="text-xs text-slate-500">
                  {summary.revisedToday} / {summary.dailyGoal} revised today
                  {summary.totalDueCount > 0
                    ? ` · ${summary.totalDueCount} due in queue`
                    : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  summary.goalCompleted
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-blue-50 text-blue-700'
                }`}
              >
                {summary.goalCompleted ? 'Goal reached!' : `${progressPercent}%`}
              </span>
              <button
                type="button"
                onClick={onEditGoal}
                className="text-xs font-medium text-slate-500 underline-offset-2 hover:text-blue-600 hover:underline"
              >
                Edit goal
              </button>
            </div>
          </div>

          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                summary.goalCompleted
                  ? 'bg-emerald-500'
                  : 'bg-gradient-to-r from-blue-600 to-indigo-600'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {targetCompanies.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-400">
                Target Companies:
              </span>
              {targetCompanies.map((company) => (
                <span
                  key={company}
                  className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  {company}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Revision Streak Card */}
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Flame className="h-4 w-4 text-orange-500" />
              Revision Streak
            </div>
            <p className="mt-1.5 text-3xl font-bold text-slate-900">
              {summary.currentStreak}{' '}
              <span className="text-base font-medium text-slate-500">
                {summary.currentStreak === 1 ? 'day' : 'days'}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Best streak: {summary.bestStreak}{' '}
              {summary.bestStreak === 1 ? 'day' : 'days'}
            </p>
          </div>
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
              summary.currentStreak > 0
                ? 'bg-orange-50 text-orange-500'
                : 'bg-slate-100 text-slate-400'
            }`}
          >
            <Flame className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* Spaced-Repetition Queue */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Sparkles className="h-4 w-4 text-blue-600" />
              Today&apos;s Spaced-Repetition Queue
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Prioritizes New, Needs Review, Locked, and overdue cards based on your{' '}
              {summary.dailyGoal}-question daily goal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {queue.length > 0 && onStartFlashcards && (
              <button
                type="button"
                onClick={onStartFlashcards}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <Layers className="h-3.5 w-3.5" />
                Flashcard Mode
              </button>
            )}

            {summary.totalDueCount > 0 && summary.goalCompleted && (
              <button
                type="button"
                onClick={() => onToggleShowAllDue(!showAllDue)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {showAllDue
                  ? 'Hide extra queue'
                  : `Keep revising (${summary.totalDueCount} more due)`}
              </button>
            )}
          </div>
        </div>

        <div className="mt-4">
          {totalQuestions === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-500">
              Add questions in any core or custom section below to build your
              personalized daily study queue.
            </div>
          ) : queue.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50/60 p-6 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              <p className="mt-2 text-sm font-semibold text-slate-900">
                {summary.goalCompleted
                  ? `Daily goal complete! You revised ${summary.revisedToday} / ${summary.dailyGoal} questions today.`
                  : 'All caught up! No questions are due right now.'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {summary.totalDueCount > 0
                  ? `${summary.totalDueCount} additional due question(s) are waiting whenever you want extra practice.`
                  : 'New cards or cards whose review interval arrives will appear here automatically.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {queue.map((q) => {
                const isRevealed = revealedIds.has(q.id);
                const isBusy = submittingId === q.id;
                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-blue-200"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenSection(q.section.id)}
                            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200 hover:text-blue-600"
                          >
                            <SectionIcon
                              icon={q.section.icon}
                              className="h-3 w-3"
                            />
                            {q.section.name}
                          </button>

                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                              DIFFICULTY_STYLES[q.difficulty]
                            }`}
                          >
                            {q.difficulty}
                          </span>

                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                            <Clock className="h-3 w-3" />
                            {q.dueReason}
                          </span>

                          {q.isLocked && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                              <Lock className="h-3 w-3" />
                              Locked
                            </span>
                          )}
                        </div>

                        <h3 className="text-sm font-semibold text-slate-900">
                          {q.title}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleReveal(q.id)}
                        className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {isRevealed ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            Hide Answer
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            Reveal Answer
                          </>
                        )}
                      </button>
                    </div>

                    {isRevealed && (
                      <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3.5 text-sm whitespace-pre-wrap text-slate-700">
                        {q.answer ? (
                          q.answer
                        ) : (
                          <span className="italic text-slate-400">
                            No answer notes saved yet. Open the section to add
                            your notes.
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3">
                      <span className="text-[11px] font-medium text-slate-500">
                        Rate recall to log today&apos;s revision:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {RATING_OPTIONS.map((opt) => (
                          <button
                            key={opt.level}
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleRate(q.id, opt.level)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition disabled:opacity-50 ${opt.style}`}
                          >
                            {opt.label}{' '}
                            <span className="opacity-70">({opt.hint})</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
