import { DayOfWeek } from '../types';

export const DAYS_OF_WEEK: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const PUBLIC_NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Features', to: '/features' },
  { label: 'About', to: '/about' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'Contact', to: '/contact' },
];

export const DASHBOARD_NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard', iconName: 'LayoutDashboard' },
  { label: 'Weekly Plan', to: '/weekly-plan', iconName: 'CalendarDays' },
  { label: 'Subjects & Exams', to: '/subjects', iconName: 'BookOpen' },
  { label: 'Availability', to: '/availability', iconName: 'Clock' },
  { label: 'Session History', to: '/session-history', iconName: 'History' },
  { label: 'AI Study Planner', to: '/ai-planner', iconName: 'Wand2' },
  { label: 'Profile', to: '/profile', iconName: 'User' },
  { label: 'Settings', to: '/settings', iconName: 'Settings' },
] as const;

export const PROFILE_SUB_NAV = [
  { label: 'Profile', id: 'profile', to: '/profile' },
  { label: 'Settings', id: 'settings', to: '/settings' },
  { label: 'Notifications', id: 'notifications', to: '/profile?tab=notifications' },
  { label: 'Privacy', id: 'privacy', to: '/profile?tab=privacy' },
  { label: 'Billing', id: 'billing', to: '/profile?tab=billing' },
] as const;

export const ASSETS = {
  heroStudent: '/src/assets/images/hero_student_desk_1796795405045.jpg',
  authStudent: '/src/assets/images/auth_student_study_1796795405272.jpg',
  aiWorkspace: '/src/assets/images/ai_planner_workspace_1796795407270.jpg',
  avatar1: '/src/assets/images/avatar_student_1_1796795405916.jpg',
  avatar2: '/src/assets/images/avatar_student_2_1796795406761.jpg',
  avatar3: '/src/assets/images/avatar_student_3_1796795406191.jpg',
} as const;
