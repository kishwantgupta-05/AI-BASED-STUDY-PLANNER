export type DifficultyLevel = 'Easy' | 'Medium' | 'Difficult';

export type SessionStatus = 'Done' | 'In Progress' | 'Pending' | 'Missed';

export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export type ThemePreference = 'light' | 'system' | 'dark';

export interface Subject {
  id: string;
  name: string;
  difficulty: DifficultyLevel;
  progress: number; // 0 - 100
  targetHoursPerWeek: number;
  colorTag?: string;
  updatedAt: string;
}

export interface Exam {
  id: string;
  subjectId: string;
  subjectName: string;
  title: string;
  examDate: string; // YYYY-MM-DD
  syllabusTopics?: string;
  createdAt: string;
}

export interface StudySession {
  id: string;
  subjectId: string;
  subjectName: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationMinutes: number;
  status: SessionStatus;
  notes?: string;
}

export interface AvailabilitySlot {
  id: string;
  day: DayOfWeek;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  isAvailable: boolean;
}

export type WeeklyAvailability = Record<DayOfWeek, AvailabilitySlot[]>;

export interface PlannerItem {
  id: string;
  subjectId: string;
  subjectName: string;
  difficulty: DifficultyLevel;
  priority: 'High' | 'Medium' | 'Normal';
  recommendedHours: number;
  scheduledDays: DayOfWeek[];
  focusTopic: string;
  reason: string;
}

export interface GeneratedStudyPlan {
  id: string;
  generatedAt: string;
  weekLabel: string;
  isDemoResult: boolean;
  isFallback?: boolean;
  generationType?: string;
  warnings?: string[];
  methodologyNote: string;
  totalPlannedHours: number;
  items: PlannerItem[];
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string;
  university: string;
  major: string;
  memberSince: string;
  studyStreakDays: number;
}

export interface AppSettings {
  theme: ThemePreference;
  emailNotifications: boolean;
  studyReminders: boolean;
  weeklyDigest: boolean;
  dailyGoalHours: number;
}

export type NotificationType = 'exam' | 'reminder' | 'completed' | 'plan';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  actionRoute?: string;
}

export interface WeeklyChartPoint {
  day: string;
  shortDay: string;
  hours: number;
  targetHours: number;
}

export interface DashboardSummary {
  studyHoursThisWeek: number;
  completedSessionsCount: number;
  upcomingExamsCount: number;
  studyStreakDays: number;
  weeklyChart: WeeklyChartPoint[];
}

export interface GlobalSearchResult {
  id: string;
  category: 'Subject' | 'Exam' | 'Session' | 'Planner';
  title: string;
  subtitle: string;
  route: string;
}
