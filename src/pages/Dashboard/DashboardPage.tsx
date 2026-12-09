import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/cards/Card';
import { Button } from '../../components/buttons/Button';
import { SessionStatusBadge } from '../../components/common/StatusBadge';
import { WeeklyProgressChart } from '../../components/charts/WeeklyProgressChart';
import {
  useExams,
  useProfile,
  useSessionMutations,
  useSessions,
  useSubjects,
} from '../../hooks/useStudyFlow';
import { dashboardService } from '../../services/dashboardService';
import { DashboardSummary } from '../../types';
import { computeExamCountdown } from '../../utils/plannerEngine';
import {
  formatDurationMinutes,
  formatShortDate,
  formatTime12h,
  getLocalTodayIso,
} from '../../utils/dateUtils';
import { useToast } from '../../context/ToastContext';
import { useAppAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../api/client';

export const DashboardPage: React.FC = () => {
  const [weekOffset, setWeekOffset] = useState(0);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const { data: subjects = [] } = useSubjects();
  const { data: sessions = [] } = useSessions();
  const { data: exams = [] } = useExams();
  const { data: profile } = useProfile();
  const { updateSessionStatus } = useSessionMutations();
  const { isClerkConfigured, clerkUser } = useAppAuth();

  const greetingName =
    profile?.fullName?.trim()?.split(/\s+/)[0] ||
    (isClerkConfigured && clerkUser
      ? clerkUser.firstName || clerkUser.displayName
      : '') ||
    'Student';

  const isFreshWorkspace = subjects.length === 0 && sessions.length === 0 && exams.length === 0;

  useEffect(() => {
    if (!profile) return;
    let active = true;
    dashboardService.getSummary(sessions, exams, profile, weekOffset).then((res) => {
      if (active) setSummary(res);
    });
    return () => {
      active = false;
    };
  }, [sessions, exams, profile, weekOffset]);

  const todayIso = getLocalTodayIso();
  const todaysSessions = sessions.filter((s) => s.date === todayIso);
  const upcomingExams = exams
    .filter((e) => e.examDate >= todayIso)
    .sort((a, b) => a.examDate.localeCompare(b.examDate))
    .slice(0, 4);
  const recentActivity = sessions
    .filter((s) => s.status === 'Done' || s.status === 'Missed')
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171923] sm:text-3xl dark:text-[#F3F4F6]">
            Welcome back, {greetingName}!
          </h1>
          <p className="mt-1 text-sm text-[#60616B] dark:text-[#9CA3AF]">
            Let&apos;s make your study goals happen today.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" onClick={() => navigate('/weekly-plan')}>
            Open Weekly Plan
          </Button>
          <Button onClick={() => navigate('/ai-planner')}>AI Study Planner</Button>
        </div>
      </div>

      {isFreshWorkspace && (
        <Card className="border-[#E7C98D] bg-[#FAF9F6] p-5 sm:p-6 dark:border-[#C69235]/40 dark:bg-[#161922]">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#A97518] dark:text-[#E7C98D]">
                <Sparkles className="h-4 w-4" />
                <span>Get Started</span>
              </div>
              <h2 className="mt-1.5 text-lg font-bold text-[#171923] dark:text-[#F3F4F6]">
                Set up your subjects and weekly availability
              </h2>
              <p className="mt-1 text-sm text-[#60616B] dark:text-[#9CA3AF]">
                Add your courses, upcoming exam dates, and free study hours so StudyFlow can track
                your progress and generate a personalized AI study schedule.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button onClick={() => navigate('/subjects')}>
                <BookOpen className="h-4 w-4" />
                Add First Subject
              </Button>
              <Button variant="secondary" onClick={() => navigate('/availability')}>
                Set Availability
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* KPI Stat Cards + Study Streak */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#60616B] dark:text-[#9CA3AF]">
              Study Hours This Week
            </p>
            <Clock className="h-4 w-4 text-[#C69235]" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-[#171923] tabular-nums dark:text-[#F3F4F6]">
            {summary?.studyHoursThisWeek ?? 0} hrs
          </p>
          <p className="mt-1 text-xs text-[#60616B] dark:text-[#9CA3AF]">
            Scheduled across active study blocks
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#60616B] dark:text-[#9CA3AF]">
              Completed Sessions
            </p>
            <CheckCircle2 className="h-4 w-4 text-[#269B59]" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-[#171923] tabular-nums dark:text-[#F3F4F6]">
            {summary?.completedSessionsCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-[#60616B] dark:text-[#9CA3AF]">
            Logged focus blocks completed
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#60616B] dark:text-[#9CA3AF]">
              Upcoming Exams
            </p>
            <GraduationCap className="h-4 w-4 text-[#E3A51D]" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-[#171923] tabular-nums dark:text-[#F3F4F6]">
            {summary?.upcomingExamsCount ?? upcomingExams.length}
          </p>
          <p className="mt-1 text-xs text-[#60616B] dark:text-[#9CA3AF]">
            Tracked on your exam calendar
          </p>
        </Card>

        <Card className="border-[#E7C98D]/80 bg-[#FAF9F6] p-5 dark:border-[#C69235]/40 dark:bg-[#1C202B]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#A97518] dark:text-[#E7C98D]">
              Study Streak
            </p>
            <Flame className="h-5 w-5 text-[#C69235]" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-[#171923] tabular-nums dark:text-[#F3F4F6]">
            {summary?.studyStreakDays ?? profile?.studyStreakDays ?? 0} Days
          </p>
          <p className="mt-1 text-xs text-[#60616B] dark:text-[#9CA3AF]">
            Consistent daily revision habit
          </p>
        </Card>
      </div>

      {/* Chart + Today's Schedule */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Weekly Progress</CardTitle>
              <p className="text-xs text-[#60616B] dark:text-[#9CA3AF]">
                Daily study duration (Monday – Sunday)
              </p>
            </div>
            <select
              aria-label="Select week for progress chart"
              value={weekOffset}
              onChange={(e) => setWeekOffset(Number(e.target.value))}
              className="h-9 rounded-lg border border-[#ECEAE5] bg-[#FAF9F6] px-3 text-xs font-medium text-[#171923] focus:border-[#C69235] focus:outline-none dark:border-[#262A36] dark:bg-[#1C202B] dark:text-[#F3F4F6]"
            >
              <option value={0}>This Week</option>
              <option value={-1}>Last Week</option>
              <option value={-2}>2 Weeks Ago</option>
            </select>
          </CardHeader>
          <CardContent>
            <WeeklyProgressChart data={summary?.weeklyChart ?? []} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Today&apos;s Schedule</CardTitle>
              <p className="text-xs text-[#60616B] dark:text-[#9CA3AF]">
                {formatShortDate(todayIso)}
              </p>
            </div>
            <Link
              to="/weekly-plan"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#A97518] hover:text-[#C69235] dark:text-[#E7C98D]"
            >
              Full calendar <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {todaysSessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#ECEAE5] p-6 text-center dark:border-[#262A36]">
                <p className="text-sm font-medium text-[#171923] dark:text-[#F3F4F6]">
                  No sessions scheduled today
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => navigate('/weekly-plan')}
                >
                  Add Session
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {todaysSessions.map((ses) => (
                  <div
                    key={ses.id}
                    className="flex flex-col gap-2 rounded-xl border border-[#ECEAE5] bg-[#FAF9F6] p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#262A36] dark:bg-[#1C202B]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                        {ses.subjectName}
                      </p>
                      <p className="truncate text-xs text-[#60616B] dark:text-[#9CA3AF]">
                        {ses.title}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-[#A97518] tabular-nums dark:text-[#E7C98D]">
                        {formatTime12h(ses.startTime)} – {formatTime12h(ses.endTime)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <SessionStatusBadge status={ses.status} />
                      {ses.status !== 'Done' && (
                        <button
                          type="button"
                          disabled={updateSessionStatus.isPending}
                          onClick={() => {
                            updateSessionStatus.mutate(
                              { id: ses.id, status: 'Done' },
                              {
                                onSuccess: () => {
                                  showToast({
                                    title: 'Session marked completed',
                                    description: `${ses.subjectName} logged as Done.`,
                                  });
                                },
                                onError: (err) => {
                                  showToast({
                                    title: 'Could not update session',
                                    description: getErrorMessage(err),
                                    variant: 'error',
                                  });
                                },
                              },
                            );
                          }}
                          aria-label={`Mark ${ses.title} as done`}
                          className="rounded-md border border-[#ECEAE5] bg-white px-2 py-1 text-xs font-medium text-[#171923] hover:border-[#269B59] hover:text-[#269B59] disabled:opacity-50 dark:border-[#262A36] dark:bg-[#161922] dark:text-[#F3F4F6]"
                        >
                          Complete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Exams + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Upcoming Exams</CardTitle>
            <Link
              to="/exams"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#A97518] hover:text-[#C69235] dark:text-[#E7C98D]"
            >
              Manage exams <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {upcomingExams.length === 0 ? (
              <p className="text-sm text-[#60616B] dark:text-[#9CA3AF]">No upcoming exams added.</p>
            ) : (
              <div className="divide-y divide-[#ECEAE5] dark:divide-[#262A36]">
                {upcomingExams.map((exam) => {
                  const countdown = computeExamCountdown(exam.examDate, todayIso);
                  return (
                    <div key={exam.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#171923] dark:text-[#F3F4F6]">
                          {exam.subjectName}
                        </p>
                        <p className="truncate text-xs text-[#60616B] dark:text-[#9CA3AF]">
                          {exam.title} · {formatShortDate(exam.examDate)}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium tabular-nums shrink-0 ${
                          countdown.urgency === 'critical'
                            ? 'bg-[#DC4545]/10 text-[#C03030] dark:text-[#F28282]'
                            : countdown.urgency === 'upcoming'
                              ? 'bg-[#E3A51D]/15 text-[#9E6E08] dark:text-[#F3C65F]'
                              : 'bg-[#FAF9F6] text-[#60616B] border border-[#ECEAE5] dark:bg-[#1C202B] dark:border-[#262A36] dark:text-[#9CA3AF]'
                        }`}
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        {countdown.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Activity</CardTitle>
            <Link
              to="/session-history"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#A97518] hover:text-[#C69235] dark:text-[#E7C98D]"
            >
              Session history <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {recentActivity.length === 0 ? (
              <p className="text-sm text-[#60616B] dark:text-[#9CA3AF]">
                No completed or missed sessions logged yet.
              </p>
            ) : (
              <div className="divide-y divide-[#ECEAE5] dark:divide-[#262A36]">
                {recentActivity.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#171923] dark:text-[#F3F4F6]">
                        {item.subjectName} — {item.title}
                      </p>
                      <p className="text-xs text-[#60616B] tabular-nums dark:text-[#9CA3AF]">
                        {formatShortDate(item.date)} · {formatDurationMinutes(item.durationMinutes)}
                      </p>
                    </div>
                    <SessionStatusBadge status={item.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
