import type { Prisma } from '@prisma/client';
import { getPrisma } from '../config/database.ts';
import { assertResourceOwner } from '../middleware/authorize.ts';
import { AppError } from '../utils/apiResponse.ts';
import {
  addDaysIso,
  getMondayIso,
  minutesToTime,
  timeToMinutes,
  VALID_DAYS,
  type DayOfWeek,
} from '../utils/date.ts';
import {
  getCurrentMinutesInTimezone,
  getTodayIsoInTimezone,
  normalizeTimezone,
} from '../utils/timezone.ts';
import { generateAIValidatedSchedule } from './ai.service.ts';
import { createNotificationIdempotent } from './notification.service.ts';
import type { ScheduledPlanItem } from '../utils/schedulingEngine.ts';

function formatStudyPlanDto(plan: {
  id: string;
  title: string;
  weekLabel: string;
  startDate: string;
  endDate: string;
  status: string;
  generationType: string;
  isFallback: boolean;
  methodologyNote: string;
  totalPlannedHours: number;
  warnings: string[];
  currentVersion: number;
  generatedAt: Date;
  items: Array<{
    id: string;
    subjectId: string;
    subjectName: string;
    difficulty: string;
    priority: string;
    recommendedHours: number;
    scheduledDays: string[];
    focusTopic: string;
    reason: string;
    isRevision: boolean;
  }>;
  versions?: Array<{
    id: string;
    version: number;
    createdAt: Date;
  }>;
}) {
  return {
    id: plan.id,
    title: plan.title,
    generatedAt: plan.generatedAt.toISOString(),
    weekLabel: plan.weekLabel,
    startDate: plan.startDate,
    endDate: plan.endDate,
    status: plan.status,
    generationType: plan.generationType,
    isFallback: plan.isFallback,
    isDemoResult: false,
    methodologyNote: plan.methodologyNote,
    totalPlannedHours: plan.totalPlannedHours,
    warnings: plan.warnings,
    currentVersion: plan.currentVersion,
    items: plan.items.map((item) => ({
      id: item.id,
      subjectId: item.subjectId,
      subjectName: item.subjectName,
      difficulty: item.difficulty,
      priority: item.priority,
      recommendedHours: item.recommendedHours,
      scheduledDays: item.scheduledDays,
      focusTopic: item.focusTopic,
      reason: item.reason,
      isRevision: item.isRevision,
    })),
    ...(plan.versions
      ? {
          versions: plan.versions.map((v) => ({
            id: v.id,
            version: v.version,
            createdAt: v.createdAt.toISOString(),
          })),
        }
      : {}),
  };
}

export async function generateAndSaveStudyPlan(
  userId: string,
  options: {
    variationSeed?: number;
    maxDailyHours?: number;
    preferredSessionMinutes?: number;
    breakMinutes?: number;
    startDate?: string;
    useAI?: boolean;
  } = {},
) {
  const prisma = getPrisma();

  const [subjects, exams, availability, sessions, settings] = await Promise.all([
    prisma.subject.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    prisma.exam.findMany({ where: { userId }, orderBy: { examDate: 'asc' } }),
    prisma.availabilitySlot.findMany({ where: { userId }, orderBy: { startTime: 'asc' } }),
    prisma.studySession.findMany({ where: { userId } }),
    prisma.userSettings.findUnique({ where: { userId } }),
  ]);

  if (subjects.length === 0) {
    throw new AppError(
      'Add at least one subject before generating a study plan.',
      400,
      'NO_SUBJECTS',
    );
  }

  const timezone = normalizeTimezone(settings?.timezone);
  const config = {
    timezone,
    startDate: options.startDate,
    maxDailyHours: options.maxDailyHours ?? settings?.dailyGoalHours ?? 4,
    preferredSessionMinutes: options.preferredSessionMinutes ?? settings?.preferredSessionMins ?? 90,
    breakMinutes: options.breakMinutes ?? 15,
    variationSeed: options.variationSeed ?? 0,
  };

  const aiResult = await generateAIValidatedSchedule({
    userId,
    subjects,
    exams,
    availability,
    existingSessions: sessions,
    config,
    useAI: options.useAI,
    trackUsage: true,
  });

  const { schedule } = aiResult;

  const inputSnapshot = {
    subjectIds: subjects.map((s) => s.id),
    examIds: exams.map((e) => e.id),
    config,
  } as unknown as Prisma.InputJsonValue;

  const generatedOutput = {
    weekLabel: schedule.weekLabel,
    methodologyNote: schedule.methodologyNote,
    totalPlannedHours: schedule.totalPlannedHours,
    warnings: schedule.warnings,
    items: schedule.items,
  } as unknown as Prisma.InputJsonValue;

  const savedPlan = await prisma.$transaction(async (tx) => {
    const plan = await tx.studyPlan.create({
      data: {
        userId,
        title: `Study Plan — ${schedule.weekLabel}`,
        weekLabel: schedule.weekLabel,
        startDate: schedule.startDate,
        endDate: schedule.endDate,
        status: 'DRAFT',
        generationType: aiResult.generationType,
        isFallback: aiResult.isFallback,
        methodologyNote: schedule.methodologyNote,
        totalPlannedHours: schedule.totalPlannedHours,
        warnings: schedule.warnings,
        currentVersion: 1,
        items: {
          create: schedule.items.map((item) => ({
            subjectId: item.subjectId,
            subjectName: item.subjectName,
            difficulty: item.difficulty,
            priority: item.priority,
            recommendedHours: item.recommendedHours,
            scheduledDays: item.scheduledDays,
            focusTopic: item.focusTopic,
            reason: item.reason,
            isRevision: item.isRevision,
          })),
        },
        versions: {
          create: {
            version: 1,
            inputSnapshot,
            generatedOutput,
          },
        },
      },
      include: {
        items: true,
        versions: { orderBy: { version: 'desc' } },
      },
    });

    return plan;
  });

  await createNotificationIdempotent({
    userId,
    type: 'PLAN_GENERATED',
    title: aiResult.isFallback ? 'Weekly Plan Generated (Fallback)' : 'AI Study Plan Ready',
    description: `${schedule.weekLabel}: ${schedule.totalPlannedHours} hrs planned across ${schedule.items.length} subjects.`,
    actionRoute: '/ai-planner',
    dedupeKey: `plan-generated:${savedPlan.id}`,
  });

  return {
    ...formatStudyPlanDto(savedPlan),
    dailySchedule: schedule.dailySchedule,
    blocks: schedule.blocks,
    subjectAllocations: schedule.subjectAllocations,
    aiMeta: {
      provider: aiResult.provider,
      model: aiResult.model,
      tokensUsed: aiResult.tokensUsed,
      latencyMs: aiResult.latencyMs,
      isFallback: aiResult.isFallback,
      fallbackReason: aiResult.fallbackReason,
    },
  };
}

export async function getLatestWeeklyPlan(userId: string) {
  const prisma = getPrisma();
  const plan = await prisma.studyPlan.findFirst({
    where: { userId },
    orderBy: { generatedAt: 'desc' },
    include: {
      items: true,
      versions: { orderBy: { version: 'desc' }, take: 10 },
    },
  });

  if (!plan) return null;
  return formatStudyPlanDto(plan);
}

export async function getStudyPlanById(userId: string, planId: string) {
  const prisma = getPrisma();
  const plan = await prisma.studyPlan.findUnique({
    where: { id: planId },
    include: {
      items: true,
      versions: { orderBy: { version: 'desc' } },
    },
  });
  if (!plan) {
    throw new AppError('Study plan not found.', 404, 'PLAN_NOT_FOUND');
  }
  assertResourceOwner(plan.userId, userId, 'study plan');
  return formatStudyPlanDto(plan);
}

export async function updateStudyPlan(
  userId: string,
  planId: string,
  input: {
    weekLabel?: string;
    methodologyNote?: string;
    items: Array<{
      subjectId: string;
      subjectName: string;
      difficulty?: string;
      priority: string;
      recommendedHours: number;
      scheduledDays: string[];
      focusTopic: string;
      reason: string;
      isRevision?: boolean;
    }>;
  },
) {
  const prisma = getPrisma();
  const existing = await prisma.studyPlan.findUnique({
    where: { id: planId },
    include: { items: true },
  });
  if (!existing) {
    throw new AppError('Study plan not found.', 404, 'PLAN_NOT_FOUND');
  }
  assertResourceOwner(existing.userId, userId, 'study plan');

  const userSubjects = await prisma.subject.findMany({ where: { userId } });
  const subjectMap = new Map(userSubjects.map((s) => [s.id, s]));

  const normalizedItems = input.items.map((item) => {
    const owned = subjectMap.get(item.subjectId);
    if (!owned) {
      throw new AppError(
        `Subject "${item.subjectName}" does not belong to your account.`,
        403,
        'INVALID_SUBJECT_OWNER',
      );
    }
    return {
      subjectId: owned.id,
      subjectName: owned.name,
      difficulty: item.difficulty || owned.difficulty,
      priority: item.priority,
      recommendedHours: Math.round(item.recommendedHours * 2) / 2,
      scheduledDays: item.scheduledDays,
      focusTopic: item.focusTopic,
      reason: item.reason,
      isRevision: Boolean(item.isRevision),
    };
  });

  const totalPlannedHours =
    Math.round(normalizedItems.reduce((sum, i) => sum + i.recommendedHours, 0) * 10) / 10;
  const nextVersion = existing.currentVersion + 1;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.studyPlanItem.deleteMany({ where: { studyPlanId: existing.id } });
    return tx.studyPlan.update({
      where: { id: existing.id },
      data: {
        weekLabel: input.weekLabel || existing.weekLabel,
        methodologyNote: input.methodologyNote || existing.methodologyNote,
        totalPlannedHours,
        currentVersion: nextVersion,
        items: { create: normalizedItems },
        versions: {
          create: {
            version: nextVersion,
            inputSnapshot: { editedManually: true } as Prisma.InputJsonValue,
            generatedOutput: {
              weekLabel: input.weekLabel || existing.weekLabel,
              methodologyNote: input.methodologyNote || existing.methodologyNote,
              totalPlannedHours,
              items: normalizedItems,
            } as unknown as Prisma.InputJsonValue,
          },
        },
      },
      include: {
        items: true,
        versions: { orderBy: { version: 'desc' } },
      },
    });
  });

  return formatStudyPlanDto(updated);
}

export async function regenerateStudyPlan(
  userId: string,
  planId: string,
  options: {
    variationSeed?: number;
    maxDailyHours?: number;
    preferredSessionMinutes?: number;
    breakMinutes?: number;
    useAI?: boolean;
  } = {},
) {
  const prisma = getPrisma();
  const existing = await prisma.studyPlan.findUnique({ where: { id: planId } });
  if (!existing) {
    throw new AppError('Study plan not found.', 404, 'PLAN_NOT_FOUND');
  }
  assertResourceOwner(existing.userId, userId, 'study plan');

  const [subjects, exams, availability, sessions, settings] = await Promise.all([
    prisma.subject.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    prisma.exam.findMany({ where: { userId }, orderBy: { examDate: 'asc' } }),
    prisma.availabilitySlot.findMany({ where: { userId }, orderBy: { startTime: 'asc' } }),
    prisma.studySession.findMany({ where: { userId } }),
    prisma.userSettings.findUnique({ where: { userId } }),
  ]);

  const timezone = normalizeTimezone(settings?.timezone);
  const nextSeed = options.variationSeed ?? existing.currentVersion;
  const aiResult = await generateAIValidatedSchedule({
    userId,
    subjects,
    exams,
    availability,
    existingSessions: sessions,
    config: {
      timezone,
      startDate: existing.startDate || undefined,
      maxDailyHours: options.maxDailyHours ?? settings?.dailyGoalHours ?? 4,
      preferredSessionMinutes: options.preferredSessionMinutes ?? settings?.preferredSessionMins ?? 90,
      breakMinutes: options.breakMinutes ?? 15,
      variationSeed: nextSeed,
    },
    useAI: options.useAI,
    trackUsage: true,
  });

  const { schedule } = aiResult;
  const nextVersion = existing.currentVersion + 1;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.studyPlanItem.deleteMany({ where: { studyPlanId: existing.id } });
    return tx.studyPlan.update({
      where: { id: existing.id },
      data: {
        weekLabel: schedule.weekLabel,
        startDate: schedule.startDate,
        endDate: schedule.endDate,
        generationType: aiResult.generationType,
        isFallback: aiResult.isFallback,
        methodologyNote: schedule.methodologyNote,
        totalPlannedHours: schedule.totalPlannedHours,
        warnings: schedule.warnings,
        currentVersion: nextVersion,
        generatedAt: new Date(),
        items: {
          create: schedule.items.map((item) => ({
            subjectId: item.subjectId,
            subjectName: item.subjectName,
            difficulty: item.difficulty,
            priority: item.priority,
            recommendedHours: item.recommendedHours,
            scheduledDays: item.scheduledDays,
            focusTopic: item.focusTopic,
            reason: item.reason,
            isRevision: item.isRevision,
          })),
        },
        versions: {
          create: {
            version: nextVersion,
            inputSnapshot: { variationSeed: nextSeed } as Prisma.InputJsonValue,
            generatedOutput: {
              weekLabel: schedule.weekLabel,
              methodologyNote: schedule.methodologyNote,
              totalPlannedHours: schedule.totalPlannedHours,
              warnings: schedule.warnings,
              items: schedule.items,
            } as unknown as Prisma.InputJsonValue,
          },
        },
      },
      include: {
        items: true,
        versions: { orderBy: { version: 'desc' } },
      },
    });
  });

  return formatStudyPlanDto(updated);
}

export async function publishStudyPlan(userId: string, planId: string) {
  const prisma = getPrisma();
  const plan = await prisma.studyPlan.findUnique({
    where: { id: planId },
    include: { items: true },
  });
  if (!plan) {
    throw new AppError('Study plan not found.', 404, 'PLAN_NOT_FOUND');
  }
  assertResourceOwner(plan.userId, userId, 'study plan');

  if (plan.items.length === 0) {
    throw new AppError('Cannot publish an empty study plan.', 400, 'EMPTY_PLAN');
  }

  const [availability, existingSessions, settings] = await Promise.all([
    prisma.availabilitySlot.findMany({ where: { userId, isAvailable: true }, orderBy: { startTime: 'asc' } }),
    prisma.studySession.findMany({
      where: { userId, status: { notIn: ['Cancelled', 'CANCELLED', 'Missed', 'MISSED'] } },
    }),
    prisma.userSettings.findUnique({ where: { userId } }),
  ]);

  const tz = normalizeTimezone(settings?.timezone);
  const todayIso = getTodayIsoInTimezone(tz);
  const currentMinutes = getCurrentMinutesInTimezone(tz);
  const minTodayStart = Math.ceil((currentMinutes + 15) / 15) * 15;
  const breakMinutes = 15;
  const anchorIso = plan.startDate && plan.startDate >= todayIso ? plan.startDate : todayIso;
  const mondayIso = getMondayIso(anchorIso);
  const dayToDateIso = new Map<DayOfWeek, string>();
  VALID_DAYS.forEach((d, idx) => {
    dayToDateIso.set(d, addDaysIso(mondayIso, idx));
  });

  const occupiedByDate = new Map<string, Array<{ start: number; end: number }>>();
  for (const s of existingSessions) {
    const arr = occupiedByDate.get(s.date) ?? [];
    const st = timeToMinutes(s.startTime);
    const en = timeToMinutes(s.endTime);
    if (st >= 0 && en > st) arr.push({ start: st, end: en });
    occupiedByDate.set(s.date, arr);
  }

  const sessionsToCreate: Array<{
    userId: string;
    subjectId: string;
    studyPlanId: string;
    subjectName: string;
    topic: string;
    date: string;
    startTime: string;
    endTime: string;
    durationMinutes: number;
    status: string;
    notes: string;
  }> = [];

  for (const item of plan.items) {
    const days = item.scheduledDays.filter((d): d is DayOfWeek => VALID_DAYS.includes(d as DayOfWeek));
    if (days.length === 0) continue;
    const perDayMins = Math.max(
      45,
      Math.min(120, Math.round(((item.recommendedHours * 60) / days.length) / 15) * 15),
    );

    for (const day of days) {
      const dateIso = dayToDateIso.get(day);
      if (!dateIso || dateIso < todayIso) continue;

      const daySlots = availability.filter((slot) => slot.day === day);
      const fallbackStart = 9 * 60;
      const candidateRanges =
        daySlots.length > 0
          ? daySlots.map((s) => ({ start: timeToMinutes(s.startTime), end: timeToMinutes(s.endTime) }))
          : [{ start: fallbackStart, end: 21 * 60 }];

      const occupied = occupiedByDate.get(dateIso) ?? [];
      let placed = false;

      for (const range of candidateRanges) {
        let cursor = dateIso === todayIso ? Math.max(range.start, minTodayStart) : range.start;
        while (cursor + 30 <= range.end) {
          const end = Math.min(range.end, cursor + perDayMins);
          if (end - cursor < 30) break;
          const overlaps = occupied.some((o) => cursor < o.end && end > o.start);
          if (!overlaps) {
            occupied.push({ start: cursor, end });
            occupiedByDate.set(dateIso, occupied);
            sessionsToCreate.push({
              userId,
              subjectId: item.subjectId,
              studyPlanId: plan.id,
              subjectName: item.subjectName,
              topic: item.focusTopic,
              date: dateIso,
              startTime: minutesToTime(cursor),
              endTime: minutesToTime(end),
              durationMinutes: end - cursor,
              status: 'Pending',
              notes: item.reason,
            });
            placed = true;
            break;
          }
          cursor += 30 + breakMinutes;
        }
        if (placed) break;
      }
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    await tx.studyPlan.updateMany({
      where: { userId, status: 'PUBLISHED', id: { not: plan.id } },
      data: { status: 'ARCHIVED' },
    });

    if (sessionsToCreate.length > 0) {
      await tx.studySession.createMany({ data: sessionsToCreate });
    }

    const updatedPlan = await tx.studyPlan.update({
      where: { id: plan.id },
      data: { status: 'PUBLISHED' },
      include: { items: true, versions: { orderBy: { version: 'desc' } } },
    });

    return updatedPlan;
  });

  return {
    plan: formatStudyPlanDto(result),
    createdSessionsCount: sessionsToCreate.length,
  };
}

export async function rollbackStudyPlan(userId: string, planId: string, targetVersion: number) {
  const prisma = getPrisma();
  const plan = await prisma.studyPlan.findUnique({
    where: { id: planId },
    include: { versions: true },
  });
  if (!plan) {
    throw new AppError('Study plan not found.', 404, 'PLAN_NOT_FOUND');
  }
  assertResourceOwner(plan.userId, userId, 'study plan');

  const snapshot = plan.versions.find((v) => v.version === targetVersion);
  if (!snapshot) {
    throw new AppError(`Version ${targetVersion} not found for this study plan.`, 404, 'VERSION_NOT_FOUND');
  }

  const output = snapshot.generatedOutput as {
    weekLabel?: string;
    methodologyNote?: string;
    totalPlannedHours?: number;
    warnings?: string[];
    items?: ScheduledPlanItem[];
  };

  const restoredItems = Array.isArray(output.items) ? output.items : [];
  if (restoredItems.length === 0) {
    throw new AppError('Snapshot version contains no plan items.', 400, 'INVALID_SNAPSHOT');
  }

  const nextVersion = plan.currentVersion + 1;
  const updated = await prisma.$transaction(async (tx) => {
    await tx.studyPlanItem.deleteMany({ where: { studyPlanId: plan.id } });
    return tx.studyPlan.update({
      where: { id: plan.id },
      data: {
        weekLabel: output.weekLabel || plan.weekLabel,
        methodologyNote: output.methodologyNote || plan.methodologyNote,
        totalPlannedHours: output.totalPlannedHours ?? plan.totalPlannedHours,
        warnings: output.warnings ?? [],
        currentVersion: nextVersion,
        items: {
          create: restoredItems.map((i) => ({
            subjectId: i.subjectId,
            subjectName: i.subjectName,
            difficulty: i.difficulty || 'Medium',
            priority: i.priority || 'Medium',
            recommendedHours: i.recommendedHours,
            scheduledDays: i.scheduledDays,
            focusTopic: i.focusTopic,
            reason: i.reason,
            isRevision: Boolean(i.isRevision),
          })),
        },
        versions: {
          create: {
            version: nextVersion,
            inputSnapshot: { rolledBackFromVersion: targetVersion } as Prisma.InputJsonValue,
            generatedOutput: snapshot.generatedOutput as Prisma.InputJsonValue,
          },
        },
      },
      include: { items: true, versions: { orderBy: { version: 'desc' } } },
    });
  });

  return formatStudyPlanDto(updated);
}
