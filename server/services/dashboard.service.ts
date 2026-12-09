import { getPrisma } from '../config/database.ts';
import { computeDaysUntil } from '../utils/date.ts';
import { getTodayIsoInTimezone, getWeekDatesForTimezone, normalizeTimezone } from '../utils/timezone.ts';
import { calculateStreakFromCompletedDates, formatSessionDto } from './session.service.ts';

async function resolveUserTimezone(userId: string, requestedTz?: string): Promise<string> {
  if (requestedTz) return normalizeTimezone(requestedTz);
  const prisma = getPrisma();
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { timezone: true },
  });
  return normalizeTimezone(settings?.timezone);
}

export async function getWeeklyProgressChart(userId: string, weekOffset = 0, timezone?: string) {
  const prisma = getPrisma();
  const tz = await resolveUserTimezone(userId, timezone);
  const weekDates = getWeekDatesForTimezone(tz, weekOffset);
  const dateList = weekDates.map((d) => d.dateIso);

  const [sessions, settings] = await Promise.all([
    prisma.studySession.findMany({
      where: {
        userId,
        date: { in: dateList },
        status: { notIn: ['Missed', 'Cancelled'] },
      },
      select: { date: true, durationMinutes: true, status: true },
    }),
    prisma.userSettings.findUnique({
      where: { userId },
      select: { dailyGoalHours: true },
    }),
  ]);

  const dailyTarget = settings?.dailyGoalHours ?? 4;

  const weeklyChart = weekDates.map(({ day, dateIso }, idx) => {
    const daySessions = sessions.filter((s) => s.date === dateIso);
    const totalMins = daySessions.reduce((sum, s) => sum + s.durationMinutes, 0);
    return {
      day,
      shortDay: day.slice(0, 3),
      date: dateIso,
      hours: Math.round((totalMins / 60) * 10) / 10,
      targetHours: idx >= 5 ? Math.max(dailyTarget - 0.5, 2) : dailyTarget,
    };
  });

  return {
    timezone: tz,
    weekOffset,
    weeklyChart,
  };
}

export async function getDashboardStats(userId: string, weekOffset = 0, timezone?: string) {
  const prisma = getPrisma();
  const tz = await resolveUserTimezone(userId, timezone);
  const todayIso = getTodayIsoInTimezone(tz);
  const weekDates = getWeekDatesForTimezone(tz, weekOffset);
  const weekDateSet = new Set(weekDates.map((d) => d.dateIso));

  const [sessions, upcomingExamsCount] = await Promise.all([
    prisma.studySession.findMany({
      where: { userId },
      select: { date: true, durationMinutes: true, status: true },
    }),
    prisma.exam.count({
      where: { userId, examDate: { gte: todayIso } },
    }),
  ]);

  const weekActiveSessions = sessions.filter(
    (s) => weekDateSet.has(s.date) && s.status !== 'Missed' && s.status !== 'Cancelled',
  );
  const studyHoursThisWeek =
    Math.round(
      (weekActiveSessions.reduce((sum, s) => sum + s.durationMinutes, 0) / 60) * 10,
    ) / 10;

  const completedAll = sessions.filter((s) => s.status === 'Done');
  const completedThisWeek = completedAll.filter((s) => weekDateSet.has(s.date));
  const completionRate =
    sessions.length > 0 ? Math.round((completedAll.length / sessions.length) * 100) : 0;

  const studyStreakDays = calculateStreakFromCompletedDates(
    completedAll.map((s) => s.date),
    todayIso,
  );

  return {
    studyHoursThisWeek,
    completedSessionsCount: completedThisWeek.length || completedAll.length,
    totalCompletedSessions: completedAll.length,
    totalSessionsCount: sessions.length,
    completionRate,
    upcomingExamsCount,
    studyStreakDays,
    timezone: tz,
  };
}

export async function getTodaySchedule(userId: string, timezone?: string) {
  const prisma = getPrisma();
  const tz = await resolveUserTimezone(userId, timezone);
  const todayIso = getTodayIsoInTimezone(tz);

  const sessions = await prisma.studySession.findMany({
    where: { userId, date: todayIso },
    orderBy: { startTime: 'asc' },
  });

  return sessions.map(formatSessionDto);
}

export async function getDashboardUpcomingExams(userId: string, timezone?: string) {
  const prisma = getPrisma();
  const tz = await resolveUserTimezone(userId, timezone);
  const todayIso = getTodayIsoInTimezone(tz);

  const exams = await prisma.exam.findMany({
    where: { userId, examDate: { gte: todayIso } },
    orderBy: { examDate: 'asc' },
    take: 6,
  });

  return exams.map((e) => ({
    id: e.id,
    subjectId: e.subjectId,
    subjectName: e.subjectName,
    title: e.title,
    examDate: e.examDate,
    priority: e.priority,
    daysRemaining: computeDaysUntil(e.examDate, todayIso),
  }));
}

export async function getRecentActivity(userId: string) {
  const prisma = getPrisma();
  const sessions = await prisma.studySession.findMany({
    where: { userId, status: { in: ['Done', 'Missed'] } },
    orderBy: [{ date: 'desc' }, { updatedAt: 'desc' }],
    take: 10,
  });
  return sessions.map(formatSessionDto);
}

export async function getStreakDetails(userId: string, timezone?: string) {
  const prisma = getPrisma();
  const tz = await resolveUserTimezone(userId, timezone);
  const todayIso = getTodayIsoInTimezone(tz);

  const doneSessions = await prisma.studySession.findMany({
    where: { userId, status: 'Done' },
    select: { date: true },
  });

  const uniqueDates = Array.from(new Set(doneSessions.map((s) => s.date))).sort();
  const currentStreak = calculateStreakFromCompletedDates(uniqueDates, todayIso);

  return {
    currentStreakDays: currentStreak,
    activeStudyDaysTotal: uniqueDates.length,
    lastCompletedDate: uniqueDates[uniqueDates.length - 1] ?? null,
    timezone: tz,
  };
}

export async function getDashboardOverview(userId: string, weekOffset = 0, timezone?: string) {
  const [stats, weekly, todaySchedule, upcomingExams, recentActivity] = await Promise.all([
    getDashboardStats(userId, weekOffset, timezone),
    getWeeklyProgressChart(userId, weekOffset, timezone),
    getTodaySchedule(userId, timezone),
    getDashboardUpcomingExams(userId, timezone),
    getRecentActivity(userId),
  ]);

  return {
    ...stats,
    weeklyChart: weekly.weeklyChart,
    todaySchedule,
    upcomingExams,
    recentActivity,
  };
}
