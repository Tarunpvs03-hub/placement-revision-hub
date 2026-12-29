import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Lock,
  RotateCcw,
  Shuffle,
  Unlock,
  X,
} from 'lucide-react';
import { SectionIcon } from '../lib/sectionIcon';
import type { Difficulty, Question } from '../types';

const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  EASY: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  MEDIUM: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  HARD: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

const CONFIDENCE_LEVELS = [
  {
    key: '1',
    level: 0,
    label: 'New',
    hint: '0d',
    buttonClass:
      'border-slate-600 bg-slate-800 text-slate-200 hover:border-slate-400 hover:bg-slate-700',
    activeClass: 'border-slate-300 bg-slate-700 text-white ring-2 ring-slate-400/50',
  },
  {
    key: '2',
    level: 1,
    label: 'Needs Review',
    hint: '1d',
    buttonClass:
      'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20',
    activeClass:
      'border-amber-400 bg-amber-500/25 text-amber-100 ring-2 ring-amber-400/50',
  },
  {
    key: '3',
    level: 2,
    label: 'Familiar',
    hint: '3d',
    buttonClass:
      'border-blue-500/40 bg-blue-500/10 text-blue-200 hover:bg-blue-500/20',
    activeClass:
      'border-blue-400 bg-blue-500/25 text-blue-100 ring-2 ring-blue-400/50',
  },
  {
    key: '4',
    level: 3,
    label: 'Mastered',
    hint: '7d',
    buttonClass:
      'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20',
    activeClass:
      'border-emerald-400 bg-emerald-500/25 text-emerald-100 ring-2 ring-emerald-400/50',
  },
];

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface FlashcardModalProps {
  title: string;
  questions: Question[];
  initialLockedOnly?: boolean;
  allowLockedToggle?: boolean;
  onRate: (questionId: string, confidence: number) => Promise<void>;
  onToggleLock: (question: Question) => Promise<void>;
  onClose: () => void;
}

export function FlashcardModal({
  title,
  questions,
  initialLockedOnly = false,
  allowLockedToggle = false,
  onRate,
  onToggleLock,
  onClose,
}: FlashcardModalProps) {
  const [sourceCards, setSourceCards] = useState<Question[]>(questions);
  const [lockedOnly, setLockedOnly] = useState(initialLockedOnly);
  const [shuffled, setShuffled] = useState(false);
  const [orderSeed, setOrderSeed] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [ratingsMap, setRatingsMap] = useState<Record<string, number>>({});
  const [actionError, setActionError] = useState('');

  const lockedCount = useMemo(
    () => sourceCards.filter((q) => q.isLocked).length,
    [sourceCards],
  );

  const deck = useMemo(() => {
    const filtered = lockedOnly
      ? sourceCards.filter((q) => q.isLocked)
      : sourceCards;
    return shuffled ? shuffleArray(filtered) : filtered;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceCards, lockedOnly, shuffled, orderSeed]);

  const currentCard = deck[currentIndex] || null;
  const reviewedCount = Object.keys(ratingsMap).length;
  const progressPercent =
    deck.length > 0 ? Math.round(((currentIndex + (completed ? 1 : 0)) / deck.length) * 100) : 0;

  const goToIndex = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0 || nextIndex >= deck.length) return;
      setCurrentIndex(nextIndex);
      setRevealed(false);
      setCompleted(false);
      setActionError('');
    },
    [deck.length],
  );

  const handleRate = useCallback(
    async (confidence: number) => {
      if (!currentCard || submitting || completed) return;
      setSubmitting(true);
      setActionError('');
      try {
        await onRate(currentCard.id, confidence);
        setSourceCards((prev) =>
          prev.map((q) =>
            q.id === currentCard.id ? { ...q, confidence } : q,
          ),
        );
        setRatingsMap((prev) => ({ ...prev, [currentCard.id]: confidence }));

        if (currentIndex + 1 < deck.length) {
          setCurrentIndex((idx) => idx + 1);
          setRevealed(false);
        } else {
          setCompleted(true);
        }
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : 'Failed to save rating',
        );
      } finally {
        setSubmitting(false);
      }
    },
    [completed, currentCard, currentIndex, deck.length, onRate, submitting],
  );

  const handleToggleLock = useCallback(async () => {
    if (!currentCard || submitting) return;
    setActionError('');
    const nextLocked = !currentCard.isLocked;
    try {
      await onToggleLock(currentCard);
      setSourceCards((prev) =>
        prev.map((q) =>
          q.id === currentCard.id ? { ...q, isLocked: nextLocked } : q,
        ),
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to toggle lock',
      );
    }
  }, [currentCard, onToggleLock, submitting]);

  const handleRestart = () => {
    setCurrentIndex(0);
    setRevealed(false);
    setCompleted(false);
    setRatingsMap({});
    setActionError('');
    if (shuffled) {
      setOrderSeed((s) => s + 1);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (completed || !currentCard) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setRevealed((r) => !r);
      } else if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        e.preventDefault();
        void handleRate(Number(e.key) - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToIndex(currentIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToIndex(currentIndex - 1);
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        void handleToggleLock();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    completed,
    currentCard,
    currentIndex,
    goToIndex,
    handleRate,
    handleToggleLock,
    onClose,
  ]);

  const ratingSummary = useMemo(() => {
    const counts = [0, 0, 0, 0];
    for (const val of Object.values(ratingsMap)) {
      if (val >= 0 && val <= 3) counts[val] += 1;
    }
    return counts;
  }, [ratingsMap]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100">
      {/* Top Distraction-Free Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/80 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Layers className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-white sm:text-base">
              Active Recall · {title}
            </h2>
            <p className="text-xs text-slate-400">
              {deck.length === 0
                ? '0 cards'
                : completed
                  ? `Session complete (${reviewedCount} rated)`
                  : `Card ${currentIndex + 1} of ${deck.length} · ${reviewedCount} rated`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {allowLockedToggle && (
            <button
              type="button"
              onClick={() => {
                setLockedOnly((v) => !v);
                setCurrentIndex(0);
                setRevealed(false);
                setCompleted(false);
              }}
              disabled={!lockedOnly && lockedCount === 0}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                lockedOnly
                  ? 'border-indigo-400 bg-indigo-500/20 text-indigo-200'
                  : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              Locked Only ({lockedCount})
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setShuffled((s) => !s);
              setOrderSeed((n) => n + 1);
              setCurrentIndex(0);
              setRevealed(false);
              setCompleted(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              shuffled
                ? 'border-blue-400 bg-blue-500/20 text-blue-200'
                : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Shuffle className="h-3.5 w-3.5" />
            Shuffle
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            <X className="h-3.5 w-3.5" />
            Exit
          </button>
        </div>
      </header>

      {/* Progress Strip */}
      <div className="h-1 w-full bg-slate-800">
        <div
          className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Main Card Area */}
      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-6 sm:px-6">
        <div className="w-full max-w-2xl space-y-5">
          {actionError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">
              {actionError}
            </div>
          )}

          {deck.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center">
              <Lock className="mx-auto h-8 w-8 text-slate-500" />
              <h3 className="mt-3 text-lg font-semibold text-white">
                No cards in this deck
              </h3>
              <p className="mt-1 text-sm text-slate-400">
                {lockedOnly
                  ? 'No questions are locked here yet. Turn off Locked Only or lock questions first.'
                  : 'Add questions to start studying in Flashcard Mode.'}
              </p>
              {lockedOnly && sourceCards.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLockedOnly(false)}
                  className="mt-5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Show All Questions ({sourceCards.length})
                </button>
              )}
            </div>
          ) : completed ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center shadow-2xl">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
              <h3 className="mt-3 text-2xl font-bold text-white">
                Recall Session Complete!
              </h3>
              <p className="mt-1 text-sm text-slate-400">
                You reviewed {reviewedCount} of {deck.length} cards in {title}.
              </p>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {CONFIDENCE_LEVELS.map((item) => (
                  <div
                    key={item.level}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                  >
                    <p className="text-xs text-slate-400">{item.label}</p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      {ratingSummary[item.level]}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-100 hover:bg-slate-700"
                >
                  <RotateCcw className="h-4 w-4" />
                  Study Again
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Back to Hub
                </button>
              </div>
            </div>
          ) : (
            currentCard && (
              <>
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl sm:p-8">
                  {/* Card Meta */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-200">
                        <SectionIcon
                          icon={currentCard.section.icon || 'book-open'}
                          className="h-3.5 w-3.5 text-blue-400"
                        />
                        {currentCard.section.name}
                      </span>

                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          DIFFICULTY_STYLES[currentCard.difficulty]
                        }`}
                      >
                        {currentCard.difficulty}
                      </span>

                      <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                        {CONFIDENCE_LEVELS[currentCard.confidence]?.label || 'New'}
                      </span>

                      {currentCard.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[11px] text-blue-300"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleToggleLock()}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        currentCard.isLocked
                          ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-200 hover:bg-indigo-500/30'
                          : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {currentCard.isLocked ? (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          Locked
                        </>
                      ) : (
                        <>
                          <Unlock className="h-3.5 w-3.5" />
                          Lock
                        </>
                      )}
                    </button>
                  </div>

                  {/* Question Prompt */}
                  <div className="mt-6">
                    <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                      Question
                    </p>
                    <h3 className="mt-2 text-xl leading-snug font-semibold text-white sm:text-2xl">
                      {currentCard.title}
                    </h3>
                  </div>

                  {/* Reveal Control */}
                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={() => setRevealed((r) => !r)}
                      className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                    >
                      {revealed ? (
                        <>
                          <EyeOff className="h-4 w-4" />
                          Hide Answer
                        </>
                      ) : (
                        <>
                          <Eye className="h-4 w-4" />
                          Reveal Answer
                        </>
                      )}
                      <kbd className="rounded bg-blue-500/60 px-1.5 py-0.5 text-[11px] font-medium text-blue-50">
                        Space
                      </kbd>
                    </button>
                  </div>

                  {/* Answer Back */}
                  {revealed && (
                    <div className="mt-5 rounded-xl border border-slate-700/80 bg-slate-950/70 p-5 text-sm leading-relaxed whitespace-pre-wrap text-slate-200">
                      {currentCard.answer ? (
                        currentCard.answer
                      ) : (
                        <span className="italic text-slate-500">
                          No answer notes saved yet for this question.
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Confidence Rating (1-4) & Prev/Next Controls */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap gap-2">
                      {CONFIDENCE_LEVELS.map((item) => {
                        const isActive = currentCard.confidence === item.level;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleRate(item.level)}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                              isActive ? item.activeClass : item.buttonClass
                            }`}
                          >
                            <kbd className="rounded bg-black/30 px-1.5 py-0.5 text-[11px]">
                              {item.key}
                            </kbd>
                            <span>{item.label}</span>
                            <span className="opacity-65">({item.hint})</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <button
                        type="button"
                        disabled={currentIndex === 0}
                        onClick={() => goToIndex(currentIndex - 1)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={currentIndex + 1 >= deck.length}
                        onClick={() => goToIndex(currentIndex + 1)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Next
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )
          )}
        </div>
      </div>

      {/* Keyboard Shortcut Footer */}
      <footer className="border-t border-slate-800 bg-slate-900/70 px-4 py-2.5 text-center text-[11px] text-slate-400">
        Shortcuts: <span className="text-slate-200">Space</span> Reveal/Hide ·{' '}
        <span className="text-slate-200">1–4</span> Rate &amp; Next ·{' '}
        <span className="text-slate-200">← / →</span> Navigate ·{' '}
        <span className="text-slate-200">L</span> Lock/Unlock ·{' '}
        <span className="text-slate-200">Esc</span> Exit
      </footer>
    </div>
  );
}
