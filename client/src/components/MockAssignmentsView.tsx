import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  EyeOff,
  Play,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ApiError, apiRequest } from '../lib/api';
import { SectionIcon } from '../lib/sectionIcon';
import type { Difficulty, MockAssignment, Section } from '../types';

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MockAssignmentsView({
  sections,
  onWorkspaceChange,
}: {
  sections: Section[];
  onWorkspaceChange: () => Promise<void>;
}) {
  const [assignments, setAssignments] = useState<MockAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create form state
  const [showBuilder, setShowBuilder] = useState(false);
  const [title, setTitle] = useState('');
  const [selectedSectionIds, setSelectedSectionIds] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<'ANY' | Difficulty>('ANY');
  const [count, setCount] = useState(5);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(15);
  const [prioritizeWeak, setPrioritizeWeak] = useState(true);
  const [creating, setCreating] = useState(false);

  // Active runner / review state
  const [activeAssignment, setActiveAssignment] = useState<MockAssignment | null>(null);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [grades, setGrades] = useState<Record<string, boolean | null>>({});
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{ assignments: MockAssignment[] }>(
        '/api/mock-assignments',
      );
      setAssignments(data.assignments);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load mock assignments',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  useEffect(() => {
    if (!activeAssignment || activeAssignment.status !== 'IN_PROGRESS') {
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeAssignment]);

  const openAssignment = (assignment: MockAssignment) => {
    const respMap: Record<string, string> = {};
    const gradeMap: Record<string, boolean | null> = {};
    for (const item of assignment.items) {
      respMap[item.id] = item.userResponse || '';
      gradeMap[item.id] = item.isCorrect;
    }
    setResponses(respMap);
    setGrades(gradeMap);
    setRevealedIds(
      assignment.status === 'COMPLETED'
        ? new Set(assignment.items.map((i) => i.id))
        : new Set(),
    );
    setElapsedSeconds(assignment.durationSeconds || 0);
    setActiveAssignment(assignment);
    setShowBuilder(false);
    setError('');
  };

  const toggleSection = (id: string) => {
    setSelectedSectionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      const data = await apiRequest<{ assignment: MockAssignment }>(
        '/api/mock-assignments',
        {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim() || undefined,
            sectionIds: selectedSectionIds,
            difficulty: difficulty === 'ANY' ? null : difficulty,
            count,
            timeLimitMinutes,
            prioritizeWeak,
          }),
        },
      );
      setTitle('');
      setSelectedSectionIds([]);
      await Promise.all([loadAssignments(), onWorkspaceChange()]);
      openAssignment(data.assignment);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to create practice set',
      );
    } finally {
      setCreating(false);
    }
  };

  const handleSubmit = async () => {
    if (!activeAssignment) return;
    setError('');
    setSubmitting(true);
    try {
      const items = activeAssignment.items.map((item) => ({
        id: item.id,
        userResponse: responses[item.id] ?? '',
        isCorrect: grades[item.id] ?? null,
      }));
      const data = await apiRequest<{ assignment: MockAssignment }>(
        `/api/mock-assignments/${activeAssignment.id}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({
            durationSeconds: elapsedSeconds,
            items,
          }),
        },
      );
      setActiveAssignment(data.assignment);
      setRevealedIds(new Set(data.assignment.items.map((i) => i.id)));
      await Promise.all([loadAssignments(), onWorkspaceChange()]);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to submit assignment',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    try {
      await apiRequest(`/api/mock-assignments/${id}`, { method: 'DELETE' });
      if (activeAssignment?.id === id) {
        setActiveAssignment(null);
      }
      await Promise.all([loadAssignments(), onWorkspaceChange()]);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete assignment',
      );
    }
  };

  if (activeAssignment) {
    const isCompleted = activeAssignment.status === 'COMPLETED';
    const timeLimitSecs = activeAssignment.timeLimitMinutes * 60;
    const remainingSecs = Math.max(0, timeLimitSecs - elapsedSeconds);
    const gradedCount = Object.values(grades).filter((v) => v !== null).length;
    const currentScore = Object.values(grades).filter((v) => v === true).length;

    return (
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
          <div>
            <button
              type="button"
              onClick={() => setActiveAssignment(null)}
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              ← Back to Mock Assignments
            </button>
            <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
              {activeAssignment.title}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {activeAssignment.totalQuestions} questions ·{' '}
              {isCompleted
                ? `Completed · Score: ${activeAssignment.score} / ${activeAssignment.totalQuestions} (${Math.round((activeAssignment.score / Math.max(1, activeAssignment.totalQuestions)) * 100)}%) · Time: ${formatSeconds(activeAssignment.durationSeconds)}`
                : `Graded ${gradedCount}/${activeAssignment.totalQuestions} · Current score: ${currentScore}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!isCompleted && (
              <div
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  timeLimitSecs > 0 && remainingSecs <= 60
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                <Clock className="h-4 w-4" />
                {timeLimitSecs > 0
                  ? `Left: ${formatSeconds(remainingSecs)}`
                  : `Elapsed: ${formatSeconds(elapsedSeconds)}`}
              </div>
            )}

            {!isCompleted && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit()}
                className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit & Sync Confidence'}
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="space-y-4">
          {activeAssignment.items.map((item, idx) => {
            const isRevealed = revealedIds.has(item.id);
            const grade = grades[item.id];
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        Q{idx + 1}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700">
                        <SectionIcon
                          icon={item.question.section.icon || 'book-open'}
                          className="h-3 w-3"
                        />
                        {item.question.section.name}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {item.question.difficulty}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {item.question.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setRevealedIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(item.id)) next.delete(item.id);
                        else next.add(item.id);
                        return next;
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {isRevealed ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Hide Reference
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Reveal Reference
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-4">
                  <label className="mb-1 block text-xs font-medium text-slate-500">
                    Your Answer / Scratchpad
                  </label>
                  <textarea
                    rows={3}
                    disabled={isCompleted}
                    value={responses[item.id] ?? ''}
                    onChange={(e) =>
                      setResponses((prev) => ({
                        ...prev,
                        [item.id]: e.target.value,
                      }))
                    }
                    placeholder="Write your approach, SQL query, or key points before revealing..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50"
                  />
                </div>

                {isRevealed && (
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm whitespace-pre-wrap text-slate-700">
                    <p className="mb-1 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                      Reference Answer
                    </p>
                    {item.question.answer || 'No reference answer saved yet.'}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-500">
                    Self-grade (missed questions automatically drop to Needs Review):
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isCompleted}
                      onClick={() =>
                        setGrades((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        grade === true
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Got It
                    </button>
                    <button
                      type="button"
                      disabled={isCompleted}
                      onClick={() =>
                        setGrades((prev) => ({ ...prev, [item.id]: false }))
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        grade === false
                          ? 'border-rose-500 bg-rose-50 text-rose-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Missed
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-white">
              <ClipboardCheck className="h-5 w-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-900">Mock Assignments</h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Generate timed practice sets from your question bank, test yourself,
            and auto-flag missed concepts for revision.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowBuilder((v) => !v)}
          className="inline-flex items-center gap-1.5 self-start rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          {showBuilder ? 'Close Builder' : 'New Mock Assignment'}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {showBuilder && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Configure Practice Assignment
          </h2>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Assignment Title (optional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Pre-Interview SQL + OS Check"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              Sections (leave empty to include all sections)
            </label>
            <div className="flex flex-wrap gap-2">
              {sections.map((sec) => {
                const selected = selectedSectionIds.includes(sec.id);
                return (
                  <button
                    key={sec.id}
                    type="button"
                    disabled={sec.questionCount === 0}
                    onClick={() => toggleSection(sec.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      selected
                        ? 'border-blue-600 bg-blue-600 text-white'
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Difficulty
              </label>
              <select
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as 'ANY' | Difficulty)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="ANY">Any Difficulty</option>
                <option value="EASY">Easy</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Question Count
              </label>
              <select
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value={5}>5 Questions</option>
                <option value={10}>10 Questions</option>
                <option value={15}>15 Questions</option>
                <option value={20}>20 Questions</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Time Limit
              </label>
              <select
                value={timeLimitMinutes}
                onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value={0}>Untimed</option>
                <option value={10}>10 Minutes</option>
                <option value={15}>15 Minutes</option>
                <option value={30}>30 Minutes</option>
                <option value={45}>45 Minutes</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={prioritizeWeak}
              onChange={(e) => setPrioritizeWeak(e.target.checked)}
              className="rounded border-slate-300 text-blue-600"
            />
            Prioritize New &amp; Needs Review questions first
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowBuilder(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Play className="h-4 w-4" />
              {creating ? 'Generating...' : 'Start Assignment'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading mock assignments...
        </div>
      ) : assignments.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-xs">
          <ClipboardCheck className="mx-auto h-10 w-10 text-amber-500" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">
            No Mock Assignments yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Create a practice set from your saved questions to test your recall
            under timed conditions.
          </p>
          <button
            type="button"
            onClick={() => setShowBuilder(true)}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Create Your First Assignment
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {assignments.map((a) => {
            const pct =
              a.totalQuestions > 0
                ? Math.round((a.score / a.totalQuestions) * 100)
                : 0;
            return (
              <div
                key={a.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">
                      {a.title}
                    </h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        a.status === 'COMPLETED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {a.status === 'COMPLETED' ? 'Completed' : 'In Progress'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {a.totalQuestions} questions ·{' '}
                    {a.timeLimitMinutes > 0
                      ? `${a.timeLimitMinutes} min limit`
                      : 'Untimed'}{' '}
                    ·{' '}
                    {a.status === 'COMPLETED'
                      ? `Score: ${a.score}/${a.totalQuestions} (${pct}%) · Took ${formatSeconds(a.durationSeconds)}`
                      : `Started ${new Date(a.startedAt).toLocaleDateString()}`}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openAssignment(a)}
                    className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    {a.status === 'COMPLETED' ? 'Review' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(a.id)}
                    className="rounded-xl border border-slate-200 p-2 text-rose-600 hover:bg-rose-50"
                    title="Delete assignment"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
