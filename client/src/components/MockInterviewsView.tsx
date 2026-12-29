import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BookmarkPlus,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Mic,
  Play,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { ApiError, apiRequest } from '../lib/api';
import { SectionIcon } from '../lib/sectionIcon';
import type {
  Difficulty,
  InterviewMode,
  MockInterview,
  MockInterviewPrompt,
  PromptOutcome,
  Section,
} from '../types';

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MockInterviewsView({
  sections,
  onWorkspaceChange,
}: {
  sections: Section[];
  onWorkspaceChange: () => Promise<void>;
}) {
  const [interviews, setInterviews] = useState<MockInterview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createMode, setCreateMode] = useState<InterviewMode | null>(null);

  // Simulator create state
  const [simCompany, setSimCompany] = useState('');
  const [simRoundType, setSimRoundType] = useState('Technical');
  const [simDuration, setSimDuration] = useState(30);
  const [simCount, setSimCount] = useState(5);
  const [simSectionIds, setSimSectionIds] = useState<string[]>([]);

  // Log create state
  const [logCompany, setLogCompany] = useState('');
  const [logRoundType, setLogRoundType] = useState('Technical Round 1');
  const [logRating, setLogRating] = useState(4);
  const [logNotes, setLogNotes] = useState('');
  const [logPrompts, setLogPrompts] = useState<
    Array<{
      sectionName: string;
      promptText: string;
      answerNotes: string;
      outcome: PromptOutcome;
    }>
  >([
    {
      sectionName: 'DSA',
      promptText: '',
      answerNotes: '',
      outcome: 'NEEDS_WORK',
    },
  ]);
  const [creating, setCreating] = useState(false);

  // Active detail / simulator session state
  const [activeInterview, setActiveInterview] = useState<MockInterview | null>(null);
  const [revealedRefIds, setRevealedRefIds] = useState<Set<string>>(new Set());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [saveTargetPrompt, setSaveTargetPrompt] = useState<MockInterviewPrompt | null>(
    null,
  );
  const [saveSectionId, setSaveSectionId] = useState('');
  const [saveDifficulty, setSaveDifficulty] = useState<Difficulty>('MEDIUM');
  const [savingToBank, setSavingToBank] = useState(false);

  const loadInterviews = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ interviews: MockInterview[] }>(
        '/api/mock-interviews',
      );
      setInterviews(data.interviews);
      setActiveInterview((prev) =>
        prev ? data.interviews.find((i) => i.id === prev.id) || null : null,
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load mock interviews',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInterviews();
  }, [loadInterviews]);

  useEffect(() => {
    if (!activeInterview || activeInterview.status !== 'IN_PROGRESS') {
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeInterview]);

  const handleStartSimulator = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      const data = await apiRequest<{ interview: MockInterview }>(
        '/api/mock-interviews',
        {
          method: 'POST',
          body: JSON.stringify({
            mode: 'SIMULATOR',
            company: simCompany.trim() || null,
            roundType: simRoundType,
            durationMinutes: simDuration,
            count: simCount,
            sectionIds: simSectionIds,
          }),
        },
      );
      setCreateMode(null);
      setSimCompany('');
      setSimSectionIds([]);
      setElapsedSeconds(0);
      setRevealedRefIds(new Set());
      setActiveInterview(data.interview);
      await Promise.all([loadInterviews(), onWorkspaceChange()]);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to start simulator',
      );
    } finally {
      setCreating(false);
    }
  };

  const handleCreateLog = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      const cleanPrompts = logPrompts.filter((p) => p.promptText.trim().length >= 2);
      const data = await apiRequest<{ interview: MockInterview }>(
        '/api/mock-interviews',
        {
          method: 'POST',
          body: JSON.stringify({
            mode: 'LOG',
            company: logCompany.trim() || null,
            roundType: logRoundType,
            rating: logRating,
            notes: logNotes,
            prompts: cleanPrompts,
          }),
        },
      );
      setCreateMode(null);
      setLogCompany('');
      setLogNotes('');
      setLogPrompts([
        {
          sectionName: 'DSA',
          promptText: '',
          answerNotes: '',
          outcome: 'NEEDS_WORK',
        },
      ]);
      setActiveInterview(data.interview);
      await Promise.all([loadInterviews(), onWorkspaceChange()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save log');
    } finally {
      setCreating(false);
    }
  };

  const handleUpdatePrompt = async (
    promptId: string,
    patch: { answerNotes?: string; outcome?: PromptOutcome },
  ) => {
    if (!activeInterview) return;
    try {
      const data = await apiRequest<{ prompt: MockInterviewPrompt }>(
        `/api/mock-interviews/${activeInterview.id}/prompts/${promptId}`,
        {
          method: 'PATCH',
          body: JSON.stringify(patch),
        },
      );
      setActiveInterview((prev) =>
        prev
          ? {
              ...prev,
              prompts: prev.prompts.map((p) =>
                p.id === promptId ? data.prompt : p,
              ),
            }
          : null,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update prompt');
    }
  };

  const handleCompleteInterview = async (rating: number, notes: string) => {
    if (!activeInterview) return;
    try {
      const data = await apiRequest<{ interview: MockInterview }>(
        `/api/mock-interviews/${activeInterview.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: 'COMPLETED',
            rating,
            notes,
          }),
        },
      );
      setActiveInterview(data.interview);
      await Promise.all([loadInterviews(), onWorkspaceChange()]);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to complete interview',
      );
    }
  };

  const handleSavePromptToBank = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeInterview || !saveTargetPrompt || !saveSectionId) return;
    setSavingToBank(true);
    setError('');
    try {
      const data = await apiRequest<{ prompt: MockInterviewPrompt }>(
        `/api/mock-interviews/${activeInterview.id}/prompts/${saveTargetPrompt.id}/save-question`,
        {
          method: 'POST',
          body: JSON.stringify({
            sectionId: saveSectionId,
            difficulty: saveDifficulty,
            answer: saveTargetPrompt.answerNotes,
          }),
        },
      );
      setActiveInterview((prev) =>
        prev
          ? {
              ...prev,
              prompts: prev.prompts.map((p) =>
                p.id === data.prompt.id ? data.prompt : p,
              ),
            }
          : null,
      );
      setSaveTargetPrompt(null);
      await onWorkspaceChange();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to save to Revision Hub',
      );
    } finally {
      setSavingToBank(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/mock-interviews/${id}`, { method: 'DELETE' });
      if (activeInterview?.id === id) setActiveInterview(null);
      await Promise.all([loadInterviews(), onWorkspaceChange()]);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete interview',
      );
    }
  };

  if (activeInterview) {
    const isInProgress = activeInterview.status === 'IN_PROGRESS';
    const remainingSecs = Math.max(
      0,
      activeInterview.durationMinutes * 60 - elapsedSeconds,
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
          <div>
            <button
              type="button"
              onClick={() => setActiveInterview(null)}
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              ← Back to Mock Interviews
            </button>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                {activeInterview.title}
              </h1>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  activeInterview.mode === 'SIMULATOR'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-blue-50 text-blue-700'
                }`}
              >
                {activeInterview.mode === 'SIMULATOR'
                  ? 'Simulator'
                  : 'Interview Log'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {activeInterview.company ? `${activeInterview.company} · ` : ''}
              {activeInterview.roundType} · {activeInterview.durationMinutes} min
              {activeInterview.rating ? ` · Rating: ${activeInterview.rating}/5` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isInProgress && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                <Clock className="h-4 w-4 text-emerald-600" />
                Left: {formatTimer(remainingSecs)}
              </div>
            )}
            {isInProgress && (
              <button
                type="button"
                onClick={() =>
                  void handleCompleteInterview(
                    activeInterview.rating || 4,
                    activeInterview.notes,
                  )
                }
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Finish &amp; Save
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* Prompts List */}
        <div className="space-y-4">
          {activeInterview.prompts.map((prompt, idx) => {
            const isRevealed = revealedRefIds.has(prompt.id);
            return (
              <div
                key={prompt.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        Prompt {idx + 1}
                      </span>
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700">
                        {prompt.sectionName}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {prompt.promptText}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {prompt.sourceQuestion?.answer && (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedRefIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(prompt.id)) next.delete(prompt.id);
                            else next.add(prompt.id);
                            return next;
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {isRevealed ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            Hide Notes
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            Reveal Notes
                          </>
                        )}
                      </button>
                    )}

                    {prompt.sourceQuestionId ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        In Revision Hub
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSaveTargetPrompt(prompt);
                          setSaveSectionId(sections[0]?.id || '');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                        Save to Revision Hub
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3">
                  <textarea
                    rows={2}
                    defaultValue={prompt.answerNotes}
                    onBlur={(e) => {
                      if (e.target.value !== prompt.answerNotes) {
                        void handleUpdatePrompt(prompt.id, {
                          answerNotes: e.target.value,
                        });
                      }
                    }}
                    placeholder="Talking points, follow-up questions, or mistakes made..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                {isRevealed && prompt.sourceQuestion?.answer && (
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm whitespace-pre-wrap text-slate-700">
                    {prompt.sourceQuestion.answer}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-500">How did it go?</span>
                  <div className="flex gap-1.5">
                    {(
                      [
                        { key: 'STRONG', label: 'Strong', active: 'bg-emerald-600 text-white border-emerald-600' },
                        { key: 'NEEDS_WORK', label: 'Needs Work', active: 'bg-amber-500 text-white border-amber-500' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() =>
                          void handleUpdatePrompt(prompt.id, { outcome: opt.key })
                        }
                        className={`rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                          prompt.outcome === opt.key
                            ? opt.active
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Reflection & Overall Rating */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Overall Feedback &amp; Reflection
          </h3>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Self-Rating:</span>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() =>
                  void handleCompleteInterview(star, activeInterview.notes)
                }
                className={`rounded-lg p-1 ${
                  (activeInterview.rating || 0) >= star
                    ? 'text-amber-500'
                    : 'text-slate-300 hover:text-amber-400'
                }`}
              >
                <Star className="h-5 w-5 fill-current" />
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            defaultValue={activeInterview.notes}
            onBlur={(e) => {
              if (e.target.value !== activeInterview.notes) {
                void handleCompleteInterview(
                  activeInterview.rating || 4,
                  e.target.value,
                );
              }
            }}
            placeholder="Summarize strengths, weak areas, and action items..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />
        </div>

        {/* Save Prompt to Revision Hub Modal */}
        {saveTargetPrompt && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
            <form
              onSubmit={handleSavePromptToBank}
              className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
            >
              <h3 className="text-lg font-semibold text-slate-900">
                Save Question to Revision Hub
              </h3>
              <p className="text-xs text-slate-500">
                {saveTargetPrompt.promptText}
              </p>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Target Section
                </label>
                <select
                  value={saveSectionId}
                  onChange={(e) => setSaveSectionId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Difficulty
                </label>
                <select
                  value={saveDifficulty}
                  onChange={(e) => setSaveDifficulty(e.target.value as Difficulty)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSaveTargetPrompt(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingToBank}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingToBank ? 'Saving...' : 'Save Question'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Mic className="h-5 w-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-900">Mock Interviews</h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Run timed interview simulations from your hub or log real interviews
            and convert missed questions into revision cards.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              setCreateMode((m) => (m === 'SIMULATOR' ? null : 'SIMULATOR'))
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
          >
            <Play className="h-4 w-4" />
            Start Simulator
          </button>
          <button
            type="button"
            onClick={() => setCreateMode((m) => (m === 'LOG' ? null : 'LOG'))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" />
            Log Interview
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {createMode === 'SIMULATOR' && (
        <form
          onSubmit={handleStartSimulator}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Configure Timed Interview Simulator
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Target Company (optional)
              </label>
              <input
                type="text"
                value={simCompany}
                onChange={(e) => setSimCompany(e.target.value)}
                placeholder="e.g. Microsoft"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Round Focus
              </label>
              <select
                value={simRoundType}
                onChange={(e) => setSimRoundType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Technical">Technical</option>
                <option value="DSA + Core CS">DSA + Core CS</option>
                <option value="ML / AI Deep Dive">ML / AI Deep Dive</option>
                <option value="HR / Behavioral">HR / Behavioral</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Duration
                </label>
                <select
                  value={simDuration}
                  onChange={(e) => setSimDuration(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value={15}>15 min</option>
                  <option value={30}>30 min</option>
                  <option value={45}>45 min</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Prompts
                </label>
                <select
                  value={simCount}
                  onChange={(e) => setSimCount(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value={3}>3</option>
                  <option value={5}>5</option>
                  <option value={8}>8</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              Sections to pull from (leave empty for mixed)
            </label>
            <div className="flex flex-wrap gap-2">
              {sections.map((sec) => {
                const selected = simSectionIds.includes(sec.id);
                return (
                  <button
                    key={sec.id}
                    type="button"
                    disabled={sec.questionCount === 0}
                    onClick={() =>
                      setSimSectionIds((prev) =>
                        prev.includes(sec.id)
                          ? prev.filter((id) => id !== sec.id)
                          : [...prev, sec.id],
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      selected
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <SectionIcon icon={sec.icon} className="h-3.5 w-3.5" />
                    {sec.name} ({sec.questionCount})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateMode(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {creating ? 'Starting...' : 'Begin Mock Interview'}
            </button>
          </div>
        </form>
      )}

      {createMode === 'LOG' && (
        <form
          onSubmit={handleCreateLog}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Log Interview Experience
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Company / Peer
              </label>
              <input
                type="text"
                required
                value={logCompany}
                onChange={(e) => setLogCompany(e.target.value)}
                placeholder="e.g. Amazon"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Round
              </label>
              <input
                type="text"
                required
                value={logRoundType}
                onChange={(e) => setLogRoundType(e.target.value)}
                placeholder="e.g. Technical Round 1"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Self-Rating (1–5)
              </label>
              <select
                value={logRating}
                onChange={(e) => setLogRating(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {r} / 5
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-600">
                Questions Asked
              </label>
              <button
                type="button"
                onClick={() =>
                  setLogPrompts((prev) => [
                    ...prev,
                    {
                      sectionName: 'SQL',
                      promptText: '',
                      answerNotes: '',
                      outcome: 'NEEDS_WORK',
                    },
                  ])
                }
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                + Add Question
              </button>
            </div>
            {logPrompts.map((p, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-12"
              >
                <input
                  type="text"
                  value={p.sectionName}
                  onChange={(e) =>
                    setLogPrompts((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, sectionName: e.target.value } : row,
                      ),
                    )
                  }
                  placeholder="Topic"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
                />
                <input
                  type="text"
                  value={p.promptText}
                  onChange={(e) =>
                    setLogPrompts((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, promptText: e.target.value } : row,
                      ),
                    )
                  }
                  placeholder="Question asked..."
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-5"
                />
                <input
                  type="text"
                  value={p.answerNotes}
                  onChange={(e) =>
                    setLogPrompts((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, answerNotes: e.target.value } : row,
                      ),
                    )
                  }
                  placeholder="Key takeaway / answer..."
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-3"
                />
                <select
                  value={p.outcome}
                  onChange={(e) =>
                    setLogPrompts((prev) =>
                      prev.map((row, i) =>
                        i === idx
                          ? { ...row, outcome: e.target.value as PromptOutcome }
                          : row,
                      ),
                    )
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs sm:col-span-2"
                >
                  <option value="STRONG">Strong</option>
                  <option value="NEEDS_WORK">Needs Work</option>
                </select>
              </div>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Overall Notes &amp; Feedback
            </label>
            <textarea
              rows={2}
              value={logNotes}
              onChange={(e) => setLogNotes(e.target.value)}
              placeholder="Interviewer feedback, areas to revise..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateMode(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {creating ? 'Saving...' : 'Save Interview Log'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading mock interviews...
        </div>
      ) : interviews.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-xs">
          <Mic className="mx-auto h-10 w-10 text-emerald-600" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">
            No Mock Interviews yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Launch a timed simulator session or log a real interview to save missed
            questions back into your Revision Hub.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {interviews.map((interview) => (
            <div
              key={interview.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-slate-900">
                    {interview.title}
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      interview.mode === 'SIMULATOR'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-blue-50 text-blue-700'
                    }`}
                  >
                    {interview.mode === 'SIMULATOR' ? 'Simulator' : 'Log'}
                  </span>
                  {interview.company && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                      <Building2 className="h-3 w-3" />
                      {interview.company}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {interview.roundType} · {interview.prompts.length} prompts ·{' '}
                  {new Date(interview.interviewDate).toLocaleDateString()}
                  {interview.rating ? ` · Rating ${interview.rating}/5` : ''}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setElapsedSeconds(0);
                    setRevealedRefIds(new Set());
                    setActiveInterview(interview);
                  }}
                  className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  {interview.status === 'IN_PROGRESS' ? 'Resume' : 'Open'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(interview.id)}
                  className="rounded-xl border border-slate-200 p-2 text-rose-600 hover:bg-rose-50"
                  title="Delete interview"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
