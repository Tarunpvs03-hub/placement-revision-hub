import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Edit3,
  Eye,
  EyeOff,
  Home,
  Layers,
  Lock,
  LogOut,
  Menu,
  Mic,
  Plus,
  Search,
  Trash2,
  Unlock,
  User as UserIcon,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../lib/api';
import { SectionIcon } from '../lib/sectionIcon';
import { FlashcardModal } from '../components/FlashcardModal';
import { MockAssignmentsView } from '../components/MockAssignmentsView';
import { MockInterviewsView } from '../components/MockInterviewsView';
import { ProfileModal } from '../components/ProfileModal';
import { QuestionModal } from '../components/QuestionModal';
import { RevisionQueuePanel } from '../components/RevisionQueuePanel';
import { SectionModal } from '../components/SectionModal';
import type {
  DashboardStats,
  Difficulty,
  QueuedQuestion,
  Question,
  RevisionQueueResponse,
  RevisionQueueSummary,
  Section,
} from '../types';

const CONFIDENCE_LABELS = ['New', 'Needs Review', 'Familiar', 'Mastered'];

const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  EASY: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  MEDIUM: 'bg-amber-50 text-amber-700 border-amber-200',
  HARD: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function HubPage() {
  const { user, logout } = useAuth();
  const [sections, setSections] = useState<Section[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalQuestions: 0,
    lockedQuestions: 0,
    masteredQuestions: 0,
    customSectionsCount: 0,
    mockAssignments: 0,
    mockInterviews: 0,
    dailyGoal: 5,
    revisedToday: 0,
    dueTodayCount: 0,
    currentStreak: 0,
    bestStreak: 0,
  });
  const [queueSummary, setQueueSummary] = useState<RevisionQueueSummary>({
    dailyGoal: 5,
    revisedToday: 0,
    remainingToday: 5,
    totalDueCount: 0,
    currentStreak: 0,
    bestStreak: 0,
    goalCompleted: false,
  });
  const [revisionQueue, setRevisionQueue] = useState<QueuedQuestion[]>([]);
  const [showAllDue, setShowAllDue] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'hub' | 'mock-assignments' | 'mock-interviews'
  >('hub');
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [lockFilter, setLockFilter] = useState<'all' | 'locked' | 'unlocked'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'ALL' | Difficulty>('ALL');
  const [bannerError, setBannerError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [questionModalState, setQuestionModalState] = useState<{
    open: boolean;
    editing?: Question | null;
  }>({ open: false });
  const [sectionModalState, setSectionModalState] = useState<{
    open: boolean;
    editing?: Section | null;
  }>({ open: false });
  const [flashcardSession, setFlashcardSession] = useState<{
    title: string;
    questions: Question[];
    initialLockedOnly: boolean;
    allowLockedToggle: boolean;
  } | null>(null);
  const [loadingLockedDeck, setLoadingLockedDeck] = useState(false);
  const [restoringFaqs, setRestoringFaqs] = useState(false);

  const loadWorkspace = useCallback(async () => {
    const tzOffset = new Date().getTimezoneOffset();
    const [secData, statsData, queueData] = await Promise.all([
      apiRequest<{ sections: Section[] }>('/api/sections'),
      apiRequest<{ stats: DashboardStats }>(
        `/api/questions/stats?tzOffset=${tzOffset}`,
      ),
      apiRequest<RevisionQueueResponse>(
        `/api/questions/revision-queue?tzOffset=${tzOffset}&allDue=${showAllDue}`,
      ),
    ]);
    setSections(secData.sections);
    setStats(statsData.stats);
    setQueueSummary(queueData.summary);
    setRevisionQueue(queueData.queue);
  }, [showAllDue]);

  const loadQuestions = useCallback(async (sectionId: string) => {
    setLoadingQuestions(true);
    try {
      const data = await apiRequest<{ questions: Question[] }>(
        `/api/questions?sectionId=${encodeURIComponent(sectionId)}`,
      );
      setQuestions(data.questions);
    } finally {
      setLoadingQuestions(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (activeSectionId) {
      void loadQuestions(activeSectionId);
    } else {
      setQuestions([]);
    }
    setSearchQuery('');
    setLockFilter('all');
    setDifficultyFilter('ALL');
    setBannerError('');
  }, [activeSectionId, loadQuestions]);

  const fixedSections = useMemo(
    () => sections.filter((s) => s.isFixed),
    [sections],
  );
  const customSections = useMemo(
    () => sections.filter((s) => !s.isFixed),
    [sections],
  );
  const activeSection = useMemo(
    () => sections.find((s) => s.id === activeSectionId) || null,
    [sections, activeSectionId],
  );

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (lockFilter === 'locked' && !q.isLocked) return false;
      if (lockFilter === 'unlocked' && q.isLocked) return false;
      if (difficultyFilter !== 'ALL' && q.difficulty !== difficultyFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const needle = searchQuery.toLowerCase();
        const inTitle = q.title.toLowerCase().includes(needle);
        const inAnswer = q.answer.toLowerCase().includes(needle);
        const inTags = q.tags.some((t) => t.toLowerCase().includes(needle));
        if (!inTitle && !inAnswer && !inTags) return false;
      }
      return true;
    });
  }, [questions, lockFilter, difficultyFilter, searchQuery]);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSaveQuestion = async (payload: {
    title: string;
    answer: string;
    difficulty: Difficulty;
    tags: string[];
    confidence: number;
  }) => {
    if (!activeSection) return;

    if (questionModalState.editing) {
      await apiRequest(`/api/questions/${questionModalState.editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    } else {
      await apiRequest('/api/questions', {
        method: 'POST',
        body: JSON.stringify({
          sectionId: activeSection.id,
          ...payload,
        }),
      });
    }

    await Promise.all([loadWorkspace(), loadQuestions(activeSection.id)]);
  };

  const handleToggleLock = async (question: Question) => {
    setBannerError('');
    try {
      await apiRequest(`/api/questions/${question.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          isLocked: !question.isLocked,
          markRevised: !question.isLocked,
        }),
      });
      await Promise.all([
        loadWorkspace(),
        activeSection ? loadQuestions(activeSection.id) : Promise.resolve(),
      ]);
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Failed to update lock');
    }
  };

  const handleUpdateConfidence = async (question: Question, confidence: number) => {
    setBannerError('');
    try {
      await apiRequest(`/api/questions/${question.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ confidence, markRevised: true }),
      });
      await Promise.all([
        loadWorkspace(),
        activeSection ? loadQuestions(activeSection.id) : Promise.resolve(),
      ]);
    } catch (err) {
      setBannerError(
        err instanceof ApiError ? err.message : 'Failed to update confidence',
      );
    }
  };

  const handleDeleteQuestion = async (question: Question) => {
    setBannerError('');
    try {
      await apiRequest(`/api/questions/${question.id}`, { method: 'DELETE' });
      await Promise.all([
        loadWorkspace(),
        activeSection ? loadQuestions(activeSection.id) : Promise.resolve(),
      ]);
    } catch (err) {
      setBannerError(
        err instanceof ApiError ? err.message : 'Failed to delete question',
      );
    }
  };

  const handleSaveSection = async (payload: { name: string; description: string }) => {
    if (sectionModalState.editing) {
      await apiRequest(`/api/sections/${sectionModalState.editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      await loadWorkspace();
    } else {
      const data = await apiRequest<{ section: Section }>('/api/sections', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await loadWorkspace();
      setActiveSectionId(data.section.id);
    }
  };

  const handleDeleteSection = async (section: Section) => {
    setBannerError('');
    try {
      await apiRequest(`/api/sections/${section.id}`, { method: 'DELETE' });
      if (activeSectionId === section.id) {
        setActiveSectionId(null);
      }
      await loadWorkspace();
    } catch (err) {
      setBannerError(
        err instanceof ApiError ? err.message : 'Failed to delete section',
      );
    }
  };

  const handleOpenLockedFlashcards = async () => {
    setBannerError('');
    setLoadingLockedDeck(true);
    try {
      const data = await apiRequest<{ questions: Question[] }>(
        '/api/questions?locked=true',
      );
      setFlashcardSession({
        title: 'Locked Questions Only',
        questions: data.questions,
        initialLockedOnly: false,
        allowLockedToggle: false,
      });
    } catch (err) {
      setBannerError(
        err instanceof ApiError ? err.message : 'Failed to load locked questions',
      );
    } finally {
      setLoadingLockedDeck(false);
    }
  };

  const handleFlashcardRate = async (questionId: string, confidence: number) => {
    await apiRequest(`/api/questions/${questionId}/revise`, {
      method: 'POST',
      body: JSON.stringify({ confidence }),
    });
    await Promise.all([
      loadWorkspace(),
      activeSection ? loadQuestions(activeSection.id) : Promise.resolve(),
    ]);
  };

  const handleRestoreSectionFaqs = async () => {
    if (!activeSection || !activeSection.isFixed) return;
    setBannerError('');
    setRestoringFaqs(true);
    try {
      await apiRequest<{ added: number }>('/api/questions/seed-faqs', {
        method: 'POST',
        body: JSON.stringify({ sectionSlug: activeSection.slug }),
      });
      await Promise.all([loadWorkspace(), loadQuestions(activeSection.id)]);
    } catch (err) {
      setBannerError(
        err instanceof ApiError ? err.message : 'Failed to load starter FAQs',
      );
    } finally {
      setRestoringFaqs(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 shadow-xs lg:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Toggle sidebar"
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('hub');
              setActiveSectionId(null);
            }}
            className="flex items-center gap-2 font-bold text-slate-900"
          >
            <BrandLogo className="h-8 w-8 rounded-lg shadow-xs" />
            <span className="text-base sm:text-lg">Placement Revision Hub</span>
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {activeSection ? (
            <span className="hidden items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 sm:inline-flex">
              <SectionIcon icon={activeSection.icon} className="h-3.5 w-3.5" />
              {activeSection.name}
            </span>
          ) : activeTab === 'mock-assignments' ? (
            <span className="hidden items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 sm:inline-flex">
              <ClipboardCheck className="h-3.5 w-3.5" />
              Mock Assignments
            </span>
          ) : activeTab === 'mock-interviews' ? (
            <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 sm:inline-flex">
              <Mic className="h-3.5 w-3.5" />
              Mock Interviews
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:text-sm"
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="h-5 w-5 rounded-full object-cover"
              />
            ) : (
              <UserIcon className="h-4 w-4 text-blue-600" />
            )}
            <span className="hidden sm:inline">{user?.name || 'My Profile'}</span>
            <span className="sm:hidden">Profile</span>
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:text-sm"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden md:inline">Logout</span>
          </button>
        </div>
      </header>

      <div className="relative flex flex-1">
        {/* Mobile Backdrop */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-20 bg-slate-950/40 lg:hidden"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed inset-y-14 left-0 z-20 flex w-68 flex-col bg-slate-900 text-slate-100 transition-transform duration-200 lg:static lg:inset-auto lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex-1 overflow-y-auto px-3 py-4">
            <button
              type="button"
              onClick={() => {
                setActiveTab('hub');
                setActiveSectionId(null);
                setSidebarOpen(false);
              }}
              className={`mb-4 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                activeTab === 'hub' && activeSectionId === null
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Home className="h-4 w-4" />
              Dashboard
            </button>

            <div className="mb-2 px-2">
              <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Practice
              </span>
            </div>

            <div className="mb-5 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('mock-assignments');
                  setActiveSectionId(null);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                  activeTab === 'mock-assignments'
                    ? 'bg-blue-600 text-white font-medium'
                    : 'bg-slate-800/50 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <ClipboardCheck className="h-4 w-4 shrink-0" />
                  Mock Assignments
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    activeTab === 'mock-assignments'
                      ? 'bg-blue-500 text-white'
                      : 'bg-slate-700/80 text-slate-300'
                  }`}
                >
                  {stats.mockAssignments}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('mock-interviews');
                  setActiveSectionId(null);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                  activeTab === 'mock-interviews'
                    ? 'bg-blue-600 text-white font-medium'
                    : 'bg-slate-800/50 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Mic className="h-4 w-4 shrink-0" />
                  Mock Interviews
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    activeTab === 'mock-interviews'
                      ? 'bg-blue-500 text-white'
                      : 'bg-slate-700/80 text-slate-300'
                  }`}
                >
                  {stats.mockInterviews}
                </span>
              </button>
            </div>

            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Core Sections
              </span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                Fixed
              </span>
            </div>

            <nav className="space-y-1">
              {fixedSections.map((section) => {
                const isActive = activeSectionId === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => {
                      setActiveTab('hub');
                      setActiveSectionId(section.id);
                      setSidebarOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                      isActive
                        ? 'bg-blue-600 text-white font-medium'
                        : 'bg-slate-800/50 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <SectionIcon icon={section.icon} className="h-4 w-4 shrink-0" />
                      <span className="truncate">{section.name}</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        isActive
                          ? 'bg-blue-500 text-white'
                          : 'bg-slate-700/80 text-slate-300'
                      }`}
                    >
                      {section.questionCount}
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-6 mb-2 flex items-center justify-between px-2">
              <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Custom Sections
              </span>
              <button
                type="button"
                onClick={() => setSectionModalState({ open: true, editing: null })}
                className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-0.5 text-xs font-medium text-blue-300 hover:bg-slate-700"
              >
                <Plus className="h-3 w-3" />
                Add
              </button>
            </div>

            {customSections.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-700 px-3 py-3 text-xs text-slate-400">
                Add your own topics like System Design, React, or Aptitude.
              </p>
            ) : (
              <nav className="space-y-1">
                {customSections.map((section) => {
                  const isActive = activeSectionId === section.id;
                  return (
                    <div
                      key={section.id}
                      className={`group flex items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                        isActive
                          ? 'bg-blue-600 text-white font-medium'
                          : 'bg-slate-800/50 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('hub');
                          setActiveSectionId(section.id);
                          setSidebarOpen(false);
                        }}
                        className="flex flex-1 items-center gap-2.5 truncate text-left"
                      >
                        <SectionIcon icon={section.icon} className="h-4 w-4 shrink-0" />
                        <span className="truncate">{section.name}</span>
                      </button>
                      <div className="flex items-center gap-1">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs ${
                            isActive
                              ? 'bg-blue-500 text-white'
                              : 'bg-slate-700/80 text-slate-300'
                          }`}
                        >
                          {section.questionCount}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </nav>
            )}
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-5 sm:p-8">
          <div className="mx-auto max-w-5xl">
            {bannerError && (
              <div className="mb-4 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                <span>{bannerError}</span>
                <button
                  type="button"
                  onClick={() => setBannerError('')}
                  className="text-rose-500 hover:text-rose-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {activeTab === 'mock-assignments' ? (
              <MockAssignmentsView
                sections={sections}
                onWorkspaceChange={loadWorkspace}
              />
            ) : activeTab === 'mock-interviews' ? (
              <MockInterviewsView
                sections={sections}
                onWorkspaceChange={loadWorkspace}
              />
            ) : activeSection === null ? (
              /* Dashboard View */
              <div className="space-y-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                      Welcome to your Dashboard, {user?.name.split(' ')[0]} 👋
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                      Revise • Practice • Prepare for Placements
                      {user?.targetRole ? ` · Target: ${user.targetRole}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSectionModalState({ open: true, editing: null })}
                    className="inline-flex items-center gap-2 self-start rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                  >
                    <Plus className="h-4 w-4" />
                    New Custom Section
                  </button>
                </div>

                {/* Stat Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                      <BookOpen className="h-4 w-4 text-blue-600" />
                      Revision Questions
                    </div>
                    <p className="mt-2 text-3xl font-bold text-slate-900">
                      {stats.totalQuestions}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={stats.lockedQuestions === 0 || loadingLockedDeck}
                    onClick={() => void handleOpenLockedFlashcards()}
                    className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition enabled:hover:border-indigo-300 enabled:hover:shadow-md disabled:cursor-default"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
                      <span className="inline-flex items-center gap-2">
                        <Lock className="h-4 w-4 text-indigo-600" />
                        Locked for Revision
                      </span>
                      {stats.lockedQuestions > 0 && (
                        <span className="text-[11px] font-semibold text-indigo-600">
                          {loadingLockedDeck ? 'Loading...' : 'Flashcards →'}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-3xl font-bold text-slate-900">
                      {stats.lockedQuestions}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('mock-assignments')}
                    className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-amber-300 hover:shadow-md"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
                      <span className="inline-flex items-center gap-2">
                        <ClipboardCheck className="h-4 w-4 text-amber-600" />
                        Mock Assignments
                      </span>
                      <span className="text-[11px] font-semibold text-amber-600">
                        Practice →
                      </span>
                    </div>
                    <p className="mt-2 text-3xl font-bold text-slate-900">
                      {stats.mockAssignments}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('mock-interviews')}
                    className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-emerald-300 hover:shadow-md"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
                      <span className="inline-flex items-center gap-2">
                        <Mic className="h-4 w-4 text-emerald-600" />
                        Mock Interviews
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-600">
                        Simulate →
                      </span>
                    </div>
                    <p className="mt-2 text-3xl font-bold text-slate-900">
                      {stats.mockInterviews}
                    </p>
                  </button>
                </div>

                {/* Daily Goal, Streak & Spaced-Repetition Queue */}
                <RevisionQueuePanel
                  summary={queueSummary}
                  queue={revisionQueue}
                  totalQuestions={stats.totalQuestions}
                  targetCompanies={user?.targetCompanies || []}
                  showAllDue={showAllDue}
                  onToggleShowAllDue={setShowAllDue}
                  onRevise={async (questionId, confidence) => {
                    setBannerError('');
                    try {
                      await apiRequest(`/api/questions/${questionId}/revise`, {
                        method: 'POST',
                        body: JSON.stringify({ confidence }),
                      });
                      await loadWorkspace();
                    } catch (err) {
                      setBannerError(
                        err instanceof ApiError
                          ? err.message
                          : 'Failed to log revision',
                      );
                    }
                  }}
                  onStartFlashcards={() =>
                    setFlashcardSession({
                      title: "Today's Revision Queue",
                      questions: revisionQueue,
                      initialLockedOnly: false,
                      allowLockedToggle: revisionQueue.some((q) => q.isLocked),
                    })
                  }
                  onOpenSection={(sectionId) => setActiveSectionId(sectionId)}
                  onEditGoal={() => setShowProfileModal(true)}
                />

                {/* Quick Section Grid */}
                <div>
                  <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">
                    Your Revision Sections
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {sections.map((section) => (
                      <button
                        key={section.id}
                        type="button"
                        onClick={() => {
                          setActiveTab('hub');
                          setActiveSectionId(section.id);
                        }}
                        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-blue-300 hover:shadow-md"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 font-semibold text-slate-900">
                              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-blue-600">
                                <SectionIcon icon={section.icon} className="h-4 w-4" />
                              </span>
                              {section.name}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                section.isFixed
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-blue-50 text-blue-700'
                              }`}
                            >
                              {section.isFixed ? 'Core' : 'Custom'}
                            </span>
                          </div>
                          <p className="mt-2 line-clamp-2 text-xs text-slate-500">
                            {section.description}
                          </p>
                        </div>
                        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                          <span>{section.questionCount} questions</span>
                          <span>{section.lockedCount} locked</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* Section View */
              <div className="space-y-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white">
                        <SectionIcon icon={activeSection.icon} className="h-5 w-5" />
                      </span>
                      <h1 className="text-2xl font-bold text-slate-900">
                        {activeSection.name}
                      </h1>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          activeSection.isFixed
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {activeSection.isFixed ? 'Core Subject' : 'Custom'}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                      {activeSection.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeSection.isFixed ? (
                      <button
                        type="button"
                        disabled={restoringFaqs}
                        onClick={() => void handleRestoreSectionFaqs()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        title="Restore any missing starter placement FAQs for this subject"
                      >
                        {restoringFaqs ? 'Loading FAQs...' : 'Load Starter FAQs'}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setSectionModalState({ open: true, editing: activeSection })
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSection(activeSection)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete Section
                        </button>
                      </>
                    )}
                    {questions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const hasNonLockFilters =
                            Boolean(searchQuery.trim()) || difficultyFilter !== 'ALL';
                          const deck = hasNonLockFilters ? filteredQuestions : questions;
                          setFlashcardSession({
                            title: activeSection.name,
                            questions: deck,
                            initialLockedOnly: lockFilter === 'locked',
                            allowLockedToggle: true,
                          });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 sm:text-sm"
                      >
                        <Layers className="h-4 w-4" />
                        Flashcards
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setQuestionModalState({ open: true, editing: null })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
                    >
                      <Plus className="h-4 w-4" />
                      Add Question
                    </button>
                  </div>
                </div>

                {/* Search & Filters */}
                {questions.length > 0 && (
                  <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search questions, answers, or tags..."
                        className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-500"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <select
                        value={lockFilter}
                        onChange={(e) =>
                          setLockFilter(
                            e.target.value as 'all' | 'locked' | 'unlocked',
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                      >
                        <option value="all">All Status</option>
                        <option value="locked">Locked Only</option>
                        <option value="unlocked">Unlocked Only</option>
                      </select>

                      <select
                        value={difficultyFilter}
                        onChange={(e) =>
                          setDifficultyFilter(e.target.value as 'ALL' | Difficulty)
                        }
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                      >
                        <option value="ALL">All Difficulties</option>
                        <option value="EASY">Easy</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HARD">Hard</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Questions List or Empty State */}
                {loadingQuestions ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                    Loading {activeSection.name} questions...
                  </div>
                ) : questions.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-xs">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                      <SectionIcon icon={activeSection.icon} className="h-6 w-6" />
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      No {activeSection.name} questions yet
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Add your first {activeSection.name} revision question.
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-2">
                      {activeSection.isFixed && (
                        <button
                          type="button"
                          disabled={restoringFaqs}
                          onClick={() => void handleRestoreSectionFaqs()}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          {restoringFaqs ? 'Loading...' : 'Load Starter FAQs'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setQuestionModalState({ open: true, editing: null })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
                      >
                        <Plus className="h-4 w-4" />
                        Add Your First Question
                      </button>
                    </div>
                  </div>
                ) : filteredQuestions.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                    No questions match your current filters.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredQuestions.map((q) => {
                      const isRevealed = revealedIds.has(q.id);
                      return (
                        <div
                          key={q.id}
                          className={`rounded-2xl border bg-white p-5 shadow-xs transition ${
                            q.isLocked
                              ? 'border-indigo-200 bg-indigo-50/20'
                              : 'border-slate-200'
                          }`}
                        >
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                    DIFFICULTY_STYLES[q.difficulty]
                                  }`}
                                >
                                  {q.difficulty}
                                </span>
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                  {CONFIDENCE_LABELS[q.confidence] ?? 'New'}
                                </span>
                                {q.isLocked && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                                    <Lock className="h-3 w-3" />
                                    Locked
                                  </span>
                                )}
                                {q.tags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] text-blue-700"
                                  >
                                    #{tag}
                                  </span>
                                ))}
                              </div>
                              <h3 className="text-base font-semibold text-slate-900">
                                {q.title}
                              </h3>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleReveal(q.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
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

                              <button
                                type="button"
                                onClick={() => void handleToggleLock(q)}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                                  q.isLocked
                                    ? 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                {q.isLocked ? (
                                  <>
                                    <Unlock className="h-3.5 w-3.5" />
                                    Unlock
                                  </>
                                ) : (
                                  <>
                                    <Lock className="h-3.5 w-3.5" />
                                    Lock
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                disabled={q.isLocked}
                                onClick={() =>
                                  setQuestionModalState({ open: true, editing: q })
                                }
                                title={
                                  q.isLocked
                                    ? 'Unlock question before editing'
                                    : 'Edit question'
                                }
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>

                              <button
                                type="button"
                                disabled={q.isLocked}
                                onClick={() => void handleDeleteQuestion(q)}
                                title={
                                  q.isLocked
                                    ? 'Unlock question before deleting'
                                    : 'Delete question'
                                }
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {isRevealed && (
                            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm whitespace-pre-wrap text-slate-700">
                              {q.answer ? (
                                q.answer
                              ) : (
                                <span className="italic text-slate-400">
                                  No answer notes saved yet. Unlock and edit to add
                                  your solution.
                                </span>
                              )}
                            </div>
                          )}

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs text-slate-500">
                                Confidence:
                              </span>
                              {CONFIDENCE_LABELS.map((label, level) => (
                                <button
                                  key={label}
                                  type="button"
                                  onClick={() => void handleUpdateConfidence(q, level)}
                                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                                    q.confidence === level
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                  }`}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                            {q.lastRevisedAt && (
                              <span className="text-[11px] text-slate-400">
                                Last revised{' '}
                                {new Date(q.lastRevisedAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {showProfileModal && (
        <ProfileModal
          onClose={() => {
            setShowProfileModal(false);
            void loadWorkspace();
          }}
        />
      )}

      {questionModalState.open && activeSection && (
        <QuestionModal
          sectionName={activeSection.name}
          initial={questionModalState.editing}
          onClose={() => setQuestionModalState({ open: false, editing: null })}
          onSave={handleSaveQuestion}
        />
      )}

      {sectionModalState.open && (
        <SectionModal
          initial={sectionModalState.editing}
          onClose={() => setSectionModalState({ open: false, editing: null })}
          onSave={handleSaveSection}
        />
      )}

      {flashcardSession && (
        <FlashcardModal
          title={flashcardSession.title}
          questions={flashcardSession.questions}
          initialLockedOnly={flashcardSession.initialLockedOnly}
          allowLockedToggle={flashcardSession.allowLockedToggle}
          onRate={handleFlashcardRate}
          onToggleLock={handleToggleLock}
          onClose={() => setFlashcardSession(null)}
        />
      )}
    </div>
  );
}
