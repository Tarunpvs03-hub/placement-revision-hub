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
    isFixed: boolean;
  };
}

export interface DashboardStats {
  totalQuestions: number;
  lockedQuestions: number;
  masteredQuestions: number;
  customSectionsCount: number;
  mockAssignments: number;
  mockInterviews: number;
}
