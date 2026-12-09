import { addDays, format, startOfWeek } from 'date-fns';
import { apiConfig, apiRequest, getActiveStorageUser } from '../api/client';
import { DashboardSummary, Exam, StudySession, UserProfile, WeeklyChartPoint } from '../types';
import { DAYS_OF_WEEK } from '../constants/navigation';

export interface IDashboardService {
  getSummary(
    sessions: StudySession[],
    exams: Exam[],
    profile: UserProfile,
    weekOffset?: number,
  ): Promise<DashboardSummary>;
}

export const dashboardService: IDashboardService = {
  async getSummary(sessions, exams, profile, weekOffset = 0): Promise<DashboardSummary> {
    if (!apiConfig.useMockAdapter) {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      return apiRequest<DashboardSummary>(
        `/v1/dashboard/overview?weekOffset=${weekOffset}&timezone=${encodeURIComponent(tz)}`,
      );
    }

    const baseMonday = addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), weekOffset * 7);
    const todayIso = format(new Date(), 'yyyy-MM-dd');
    const isAuthenticatedUser = Boolean(getActiveStorageUser());

    const weeklyChart: WeeklyChartPoint[] = DAYS_OF_WEEK.map((day, idx) => {
      const dateIso = format(addDays(baseMonday, idx), 'yyyy-MM-dd');
      const daySessions = sessions.filter((s) => s.date === dateIso && s.status !== 'Missed');
      const totalMins = daySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
      const fallbackDemoHours =
        isAuthenticatedUser || weekOffset === 0 ? 0 : [2.5, 3, 2, 3.5, 2.5, 4, 1.5][idx];
      const hours = totalMins > 0 ? Math.round((totalMins / 60) * 10) / 10 : fallbackDemoHours;
      return {
        day,
        shortDay: day.slice(0, 3),
        hours,
        targetHours: idx >= 5 ? 3.5 : 3,
      };
    });

    const weekDates = new Set(
      DAYS_OF_WEEK.map((_, idx) => format(addDays(baseMonday, idx), 'yyyy-MM-dd')),
    );
    const weekSessions = sessions.filter((s) => weekDates.has(s.date));
    const completedThisWeek = weekSessions.filter((s) => s.status === 'Done');

    const studyHoursThisWeek =
      Math.round(
        (weeklyChart.reduce((sum, pt) => sum + pt.hours, 0)) * 10,
      ) / 10;

    const upcomingExamsCount = exams.filter((e) => e.examDate >= todayIso).length;

    return {
      studyHoursThisWeek,
      completedSessionsCount: completedThisWeek.length || sessions.filter((s) => s.status === 'Done').length,
      upcomingExamsCount,
      studyStreakDays: profile.studyStreakDays,
      weeklyChart,
    };
  },
};
