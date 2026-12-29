export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  avatarUrl?: string | null;
  hasPassword?: boolean;
  targetRole: string | null;
  targetCompanies: string[];
  dailyGoal: number;
  createdAt: string;
}

export interface Section {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  isFixed: boolean;
  sortOrder: number;
  userId: string | null;
  questionCount: number;
  lockedCount: number;
  masteredCount: number;
}

export interface Question {
  id: string;
  userId: string;
  sectionId: string;
  title: string;
  answer: string;
  difficulty: Difficulty;
  tags: string[];
  isLocked: boolean;
  confidence: number;
  lastRevisedAt: string | null;
  createdAt: string;
  updatedAt: string;
  section: {
    id: string;
    name: string;
    slug: string;
    icon?: string;
    isFixed: boolean;
  };
}

export interface QueuedQuestion extends Question {
  dueAt: string;
  dueReason: string;
  intervalDays: number;
  section: {
    id: string;
    name: string;
    slug: string;
    icon: string;
    isFixed: boolean;
  };
}

export interface RevisionQueueSummary {
  dailyGoal: number;
  revisedToday: number;
  remainingToday: number;
  totalDueCount: number;
  currentStreak: number;
  bestStreak: number;
  goalCompleted: boolean;
}

export interface RevisionQueueResponse {
  summary: RevisionQueueSummary;
  queue: QueuedQuestion[];
}

export interface DashboardStats {
  totalQuestions: number;
  lockedQuestions: number;
  masteredQuestions: number;
  customSectionsCount: number;
  mockAssignments: number;
  mockInterviews: number;
  dailyGoal: number;
  revisedToday: number;
  dueTodayCount: number;
  currentStreak: number;
  bestStreak: number;
}

export type MockStatus = 'IN_PROGRESS' | 'COMPLETED';
export type InterviewMode = 'SIMULATOR' | 'LOG';
export type PromptOutcome = 'PENDING' | 'STRONG' | 'NEEDS_WORK';

export interface MockAssignmentItem {
  id: string;
  assignmentId: string;
  questionId: string;
  sortOrder: number;
  userResponse: string;
  isCorrect: boolean | null;
  answeredAt: string | null;
  question: Question;
}

export interface MockAssignment {
  id: string;
  userId: string;
  title: string;
  sectionIds: string[];
  difficulty: Difficulty | null;
  timeLimitMinutes: number;
  status: MockStatus;
  score: number;
  totalQuestions: number;
  durationSeconds: number;
  startedAt: string;
  completedAt: string | null;
  createdAt: string;
  items: MockAssignmentItem[];
}

export interface MockInterviewPrompt {
  id: string;
  interviewId: string;
  sourceQuestionId: string | null;
  sectionName: string;
  promptText: string;
  answerNotes: string;
  outcome: PromptOutcome;
  sortOrder: number;
  sourceQuestion?: {
    id: string;
    title: string;
    answer: string;
    difficulty: Difficulty;
    confidence: number;
    sectionId: string;
  } | null;
}

export interface MockInterview {
  id: string;
  userId: string;
  mode: InterviewMode;
  title: string;
  company: string | null;
  roundType: string;
  interviewDate: string;
  durationMinutes: number;
  status: MockStatus;
  rating: number | null;
  notes: string;
  createdAt: string;
  prompts: MockInterviewPrompt[];
}
