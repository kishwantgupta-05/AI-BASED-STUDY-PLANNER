import type { Prisma, StudySession } from '@prisma/client';
import { getPrisma } from '../config/database.ts';
import { assertResourceOwner } from '../middleware/authorize.ts';
import { AppError } from '../utils/apiResponse.ts';
import { addDaysIso, computeDurationMinutes, timeToMinutes } from '../utils/date.ts';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.ts';
import { getTodayIsoInTimezone } from '../utils/timezone.ts';

export type FrontendSessionStatus = 'Pending' | 'In Progress' | 'Done' | 'Missed' | 'Cancelled';

const STATUS_MAP: Record<string, FrontendSessionStatus> = {
  PENDING: 'Pending',
  PLANNED: 'Pending',
  'IN PROGRESS': 'In Progress',
  IN_PROGRESS: 'In Progress',
  DONE: 'Done',
  COMPLETED: 'Done',
  MISSED: 'Missed',
  CANCELLED: 'Cancelled',
};

const VALID_TRANSITIONS: Record<FrontendSessionStatus, FrontendSessionStatus[]> = {
  Pending: ['Pending', 'In Progress', 'Done', 'Missed', 'Cancelled'],
  'In Progress': ['In Progress', 'Done', 'Missed', 'Pending', 'Cancelled'],
  Missed: ['Missed', 'Pending', 'In Progress', 'Done', 'Cancelled'],
  Done: ['Done', 'Pending'],
  Cancelled: ['Cancelled', 'Pending'],
};

export function normalizeSessionStatus(raw?: string): FrontendSessionStatus {
  if (!raw) return 'Pending';
  const mapped = STATUS_MAP[raw.trim().toUpperCase()];
  if (!mapped) {
    throw new AppError(`Invalid session status "${raw}".`, 400, 'INVALID_SESSION_STATUS');
  }
  return mapped;
}

export function isValidStatusTransition(
  current: FrontendSessionStatus,
  next: FrontendSessionStatus,
): boolean {
  return VALID_TRANSITIONS[current]?.includes(next) ?? false;
}

export function calculateStreakFromCompletedDates(
  completedDates: Iterable<string>,
  todayIso: string,
): number {
  const uniqueDates = new Set(completedDates);
  if (uniqueDates.size === 0) return 0;

  let cursorIso = todayIso;
  if (!uniqueDates.has(cursorIso)) {
    // Allow ongoing streak if user completed a session yesterday and hasn't finished today's yet
    const yesterdayIso = addDaysIso(todayIso, -1);
    if (!uniqueDates.has(yesterdayIso)) {
      return 0;
    }
    cursorIso = yesterdayIso;
  }

  let streak = 0;
  while (uniqueDates.has(cursorIso)) {
    streak += 1;
    cursorIso = addDaysIso(cursorIso, -1);
  }
  return streak;
}

export function formatSessionDto(s: StudySession) {
  return {
    id: s.id,
    subjectId: s.subjectId,
    studyPlanId: s.studyPlanId ?? undefined,
    subjectName: s.subjectName,
    title: s.topic,
    date: s.date,
    startTime: s.startTime,
    endTime: s.endTime,
    durationMinutes: s.durationMinutes,
    status: s.status,
    completedAt: s.completedAt?.toISOString() ?? undefined,
    notes: s.notes ?? undefined,
  };
}

async function assertNoSessionConflict(
  userId: string,
  date: string,
  startTime: string,
  endTime: string,
  excludeSessionId?: string,
) {
  const prisma = getPrisma();
  const candStart = timeToMinutes(startTime);
  const candEnd = timeToMinutes(endTime);
  if (candStart < 0 || candEnd <= candStart) {
    throw new AppError('Session end time must be after start time.', 400, 'INVALID_TIME_RANGE');
  }

  const sameDaySessions = await prisma.studySession.findMany({
    where: {
      userId,
      date,
      status: { notIn: ['Cancelled', 'CANCELLED', 'Missed', 'MISSED'] },
      ...(excludeSessionId ? { id: { not: excludeSessionId } } : {}),
    },
  });

  const conflict = sameDaySessions.find((existing) => {
    const exStart = timeToMinutes(existing.startTime);
    const exEnd = timeToMinutes(existing.endTime);
    return candStart < exEnd && candEnd > exStart;
  });

  if (conflict) {
    throw new AppError(
      `Session conflicts with "${conflict.topic}" (${conflict.startTime}–${conflict.endTime}) on ${date}.`,
      409,
      'SESSION_CONFLICT',
    );
  }
}

export interface SessionListFilters {
  search?: string;
  subjectId?: string;
  status?: string;
  date?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
  sortBy?: 'date' | 'startTime' | 'durationMinutes' | 'status' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

export async function listSessions(userId: string, filters: SessionListFilters = {}) {
  const prisma = getPrisma();
  const { page, limit, skip } = parsePagination(filters.page, filters.limit, 100, 100);

  const where: Prisma.StudySessionWhereInput = { userId };
  if (filters.subjectId) where.subjectId = filters.subjectId;
  if (filters.date) where.date = filters.date;
  if (filters.from || filters.to) {
    where.date = {
      ...(filters.from ? { gte: filters.from } : {}),
      ...(filters.to ? { lte: filters.to } : {}),
    };
  }
  if (filters.status && filters.status !== 'All') {
    where.status = normalizeSessionStatus(filters.status);
  }
  if (filters.search?.trim()) {
    where.OR = [
      { topic: { contains: filters.search.trim(), mode: 'insensitive' } },
      { subjectName: { contains: filters.search.trim(), mode: 'insensitive' } },
      { notes: { contains: filters.search.trim(), mode: 'insensitive' } },
    ];
  }

  const sortBy = filters.sortBy || 'date';
  const sortOrder = filters.sortOrder || 'asc';

  const [rows, total] = await Promise.all([
    prisma.studySession.findMany({
      where,
      orderBy: [{ [sortBy]: sortOrder }, { startTime: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.studySession.count({ where }),
  ]);

  return {
    items: rows.map(formatSessionDto),
    meta: buildPaginationMeta(total, page, limit),
  };
}

export async function getSessionById(userId: string, sessionId: string) {
  const prisma = getPrisma();
  const session = await prisma.studySession.findUnique({ where: { id: sessionId } });
  if (!session) {
    throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
  }
  assertResourceOwner(session.userId, userId, 'study session');
  return formatSessionDto(session);
}

export async function createSession(
  userId: string,
  input: {
    subjectId: string;
    studyPlanId?: string;
    title?: string;
    topic?: string;
    date: string;
    startTime: string;
    endTime: string;
    durationMinutes?: number;
    status?: string;
    notes?: string;
  },
  timezone?: string,
) {
  const prisma = getPrisma();
  const subject = await prisma.subject.findUnique({ where: { id: input.subjectId } });
  if (!subject || subject.userId !== userId) {
    throw new AppError('Forbidden: Invalid subject reference.', 403, 'INVALID_SUBJECT_OWNER');
  }

  if (input.studyPlanId) {
    const plan = await prisma.studyPlan.findUnique({ where: { id: input.studyPlanId } });
    if (!plan || plan.userId !== userId) {
      throw new AppError('Forbidden: Invalid study plan reference.', 403, 'INVALID_PLAN_OWNER');
    }
  }

  const normalizedStatus = normalizeSessionStatus(input.status);
  if (normalizedStatus !== 'Cancelled' && normalizedStatus !== 'Missed') {
    await assertNoSessionConflict(userId, input.date, input.startTime, input.endTime);
  }

  const computedMinutes = computeDurationMinutes(input.startTime, input.endTime);
  const durationMinutes = computedMinutes > 0 ? computedMinutes : input.durationMinutes ?? 90;
  const sessionTitle = (input.title || input.topic || '').trim();
  const todayIso = getTodayIsoInTimezone(timezone);

  const created = await prisma.$transaction(async (tx) => {
    const saved = await tx.studySession.create({
      data: {
        userId,
        subjectId: subject.id,
        studyPlanId: input.studyPlanId ?? null,
        subjectName: subject.name,
        topic: sessionTitle,
        date: input.date,
        startTime: input.startTime,
        endTime: input.endTime,
        durationMinutes,
        status: normalizedStatus,
        completedAt: normalizedStatus === 'Done' ? new Date() : null,
        notes: input.notes ?? null,
      },
    });

    if (normalizedStatus === 'Done') {
      if (subject.progress < 100) {
        const weeklyMins = Math.max(60, subject.targetHoursPerWeek * 60);
        const delta = Math.max(2, Math.round((durationMinutes / weeklyMins) * 20));
        await tx.subject.update({
          where: { id: subject.id },
          data: { progress: Math.min(100, subject.progress + delta) },
        });
      }

      const doneSessions = await tx.studySession.findMany({
        where: { userId, status: 'Done' },
        select: { date: true },
      });
      const streak = calculateStreakFromCompletedDates(
        doneSessions.map((d) => d.date),
        todayIso,
      );
      await tx.user.update({
        where: { id: userId },
        data: { studyStreakDays: streak },
      });
    }

    return saved;
  });

  return formatSessionDto(created);
}

export async function updateSession(
  userId: string,
  sessionId: string,
  input: {
    subjectId?: string;
    title?: string;
    topic?: string;
    date?: string;
    startTime?: string;
    endTime?: string;
    durationMinutes?: number;
    status?: string;
    notes?: string | null;
  },
  timezone?: string,
) {
  const prisma = getPrisma();
  const existing = await prisma.studySession.findUnique({ where: { id: sessionId } });
  if (!existing) {
    throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
  }
  assertResourceOwner(existing.userId, userId, 'study session');

  const currentStatus = normalizeSessionStatus(existing.status);
  const nextStatus =
    input.status !== undefined ? normalizeSessionStatus(input.status) : currentStatus;

  if (!isValidStatusTransition(currentStatus, nextStatus)) {
    throw new AppError(
      `Invalid status transition from "${currentStatus}" to "${nextStatus}".`,
      400,
      'INVALID_STATUS_TRANSITION',
    );
  }

  let subjectId = existing.subjectId;
  let subjectName = existing.subjectName;
  if (input.subjectId && input.subjectId !== existing.subjectId) {
    const subject = await prisma.subject.findUnique({ where: { id: input.subjectId } });
    if (!subject || subject.userId !== userId) {
      throw new AppError('Forbidden: Invalid subject reference.', 403, 'INVALID_SUBJECT_OWNER');
    }
    subjectId = subject.id;
    subjectName = subject.name;
  }

  const nextDate = input.date ?? existing.date;
  const nextStart = input.startTime ?? existing.startTime;
  const nextEnd = input.endTime ?? existing.endTime;

  if (nextStatus !== 'Cancelled' && nextStatus !== 'Missed') {
    await assertNoSessionConflict(userId, nextDate, nextStart, nextEnd, existing.id);
  }

  const computedMinutes = computeDurationMinutes(nextStart, nextEnd);
  const nextDuration =
    computedMinutes > 0
      ? computedMinutes
      : input.durationMinutes ?? existing.durationMinutes;

  const isTransitioningToDone = currentStatus !== 'Done' && nextStatus === 'Done';
  const isFirstCompletion = isTransitioningToDone && existing.completedAt === null;
  const todayIso = getTodayIsoInTimezone(timezone);

  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.studySession.update({
      where: { id: existing.id },
      data: {
        subjectId,
        subjectName,
        topic: (input.title || input.topic || existing.topic).trim(),
        date: nextDate,
        startTime: nextStart,
        endTime: nextEnd,
        durationMinutes: nextDuration,
        status: nextStatus,
        completedAt: isTransitioningToDone ? existing.completedAt ?? new Date() : existing.completedAt,
        notes: input.notes !== undefined ? input.notes : existing.notes,
      },
    });

    if (isFirstCompletion) {
      const subject = await tx.subject.findUnique({ where: { id: subjectId } });
      if (subject && subject.progress < 100) {
        const weeklyMins = Math.max(60, subject.targetHoursPerWeek * 60);
        const delta = Math.max(2, Math.round((nextDuration / weeklyMins) * 20));
        await tx.subject.update({
          where: { id: subject.id },
          data: { progress: Math.min(100, subject.progress + delta) },
        });
      }

      const dedupeKey = `session-completed:${saved.id}`;
      const existingNotif = await tx.notification.findUnique({ where: { dedupeKey } });
      if (!existingNotif) {
        await tx.notification.create({
          data: {
            userId,
            type: 'SESSION_COMPLETED',
            title: `Completed: ${saved.subjectName}`,
            description: `Finished "${saved.topic}" (${saved.durationMinutes} mins).`,
            timeLabel: 'Just now',
            unread: true,
            actionRoute: '/session-history',
            dedupeKey,
            sentAt: new Date(),
          },
        });
      }
    }

    if (isTransitioningToDone || currentStatus === 'Done') {
      const doneSessions = await tx.studySession.findMany({
        where: { userId, status: 'Done' },
        select: { date: true },
      });
      const streak = calculateStreakFromCompletedDates(
        doneSessions.map((d) => d.date),
        todayIso,
      );
      await tx.user.update({
        where: { id: userId },
        data: { studyStreakDays: streak },
      });
    }

    return saved;
  });

  return formatSessionDto(updated);
}

export async function updateSessionStatus(
  userId: string,
  sessionId: string,
  status: string,
  notes?: string,
  timezone?: string,
) {
  return updateSession(
    userId,
    sessionId,
    { status, ...(notes !== undefined ? { notes } : {}) },
    timezone,
  );
}

export async function deleteSession(userId: string, sessionId: string) {
  const prisma = getPrisma();
  const existing = await prisma.studySession.findUnique({ where: { id: sessionId } });
  if (!existing) {
    throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
  }
  assertResourceOwner(existing.userId, userId, 'study session');
  await prisma.studySession.delete({ where: { id: existing.id } });
}

export async function getSessionStatistics(userId: string, timezone?: string) {
  const prisma = getPrisma();
  const todayIso = getTodayIsoInTimezone(timezone);
  const sessions = await prisma.studySession.findMany({
    where: { userId },
    select: { durationMinutes: true, status: true, date: true },
  });

  const total = sessions.length;
  const completedList = sessions.filter((s) => s.status === 'Done');
  const pending = sessions.filter((s) => s.status === 'Pending').length;
  const inProgress = sessions.filter((s) => s.status === 'In Progress').length;
  const missed = sessions.filter((s) => s.status === 'Missed').length;
  const cancelled = sessions.filter((s) => s.status === 'Cancelled').length;
  const completedMinutes = completedList.reduce((acc, s) => acc + s.durationMinutes, 0);
  const totalMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);

  return {
    total,
    completed: completedList.length,
    pending,
    inProgress,
    missed,
    cancelled,
    completionRate: total > 0 ? Math.round((completedList.length / total) * 100) : 0,
    completedMinutes,
    completedHours: Math.round((completedMinutes / 60) * 10) / 10,
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    streakDays: calculateStreakFromCompletedDates(
      completedList.map((s) => s.date),
      todayIso,
    ),
  };
}
