import {
  addDaysIso,
  computeDaysUntil,
  formatMonthDayUtc,
  getMondayIso,
  minutesToTime,
  timeToMinutes,
  VALID_DAYS,
  type DayOfWeek,
} from './date.ts';
import {
  getCurrentMinutesInTimezone,
  getTodayIsoInTimezone,
  normalizeTimezone,
} from './timezone.ts';

export type Difficulty = 'Easy' | 'Medium' | 'Difficult';
export type PlanPriority = 'High' | 'Medium' | 'Normal';

export interface SchedulerSubjectInput {
  id: string;
  name: string;
  difficulty: Difficulty | string;
  progress: number;
  targetHoursPerWeek: number;
}

export interface SchedulerExamInput {
  id: string;
  subjectId: string;
  subjectName: string;
  title: string;
  examDate: string;
  priority?: string;
  syllabusTopics?: string;
}

export interface SchedulerAvailabilitySlot {
  day: DayOfWeek | string;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}

export interface SchedulerExistingSession {
  id?: string;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
}

export interface SchedulerConfig {
  timezone?: string;
  startDate?: string;
  maxDailyHours?: number;
  preferredSessionMinutes?: number;
  breakMinutes?: number;
  variationSeed?: number;
  now?: Date;
}

export interface ScheduledSessionBlock {
  subjectId: string;
  subjectName: string;
  title: string;
  date: string;
  day: DayOfWeek;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  isRevision: boolean;
  reason: string;
}

export interface ScheduledPlanItem {
  id: string;
  subjectId: string;
  subjectName: string;
  difficulty: Difficulty;
  priority: PlanPriority;
  recommendedHours: number;
  scheduledDays: DayOfWeek[];
  focusTopic: string;
  reason: string;
  isRevision: boolean;
}

export interface DeterministicScheduleResult {
  weekLabel: string;
  startDate: string;
  endDate: string;
  methodologyNote: string;
  totalPlannedHours: number;
  items: ScheduledPlanItem[];
  dailySchedule: Record<DayOfWeek, ScheduledSessionBlock[]>;
  blocks: ScheduledSessionBlock[];
  subjectAllocations: Array<{
    subjectId: string;
    subjectName: string;
    requestedHours: number;
    allocatedHours: number;
    revisionBlocks: number;
  }>;
  warnings: string[];
}

export interface AIProposedItem {
  subjectId: string;
  subjectName: string;
  priority: PlanPriority;
  recommendedHours: number;
  scheduledDays: DayOfWeek[];
  focusTopic: string;
  reason: string;
  isRevision?: boolean;
}

interface TimeInterval {
  start: number;
  end: number;
}

const DIFFICULTY_WEIGHT: Record<Difficulty, number> = {
  Difficult: 3,
  Medium: 2,
  Easy: 1,
};

function normalizeDifficulty(raw: string): Difficulty {
  if (raw === 'Difficult' || raw === 'Easy') return raw;
  return 'Medium';
}

function subtractIntervals(
  available: TimeInterval[],
  occupied: TimeInterval[],
  breakMinutes: number,
): TimeInterval[] {
  let free = [...available];
  for (const occ of occupied) {
    const occStart = occ.start - breakMinutes;
    const occEnd = occ.end + breakMinutes;
    const nextFree: TimeInterval[] = [];
    for (const slot of free) {
      if (occEnd <= slot.start || occStart >= slot.end) {
        nextFree.push(slot);
      } else {
        if (occStart > slot.start) {
          nextFree.push({ start: slot.start, end: occStart });
        }
        if (occEnd < slot.end) {
          nextFree.push({ start: occEnd, end: slot.end });
        }
      }
    }
    free = nextFree;
  }
  return free.filter((s) => s.end - s.start >= 30);
}

function buildDayWindows(
  availability: SchedulerAvailabilitySlot[],
  existingSessions: SchedulerExistingSession[],
  weekDates: Array<{ day: DayOfWeek; dateIso: string }>,
  todayIso: string,
  currentMinutes: number,
  maxDailyMinutes: number,
  breakMinutes: number,
) {
  const dayWindows = new Map<
    DayOfWeek,
    {
      dateIso: string;
      freeIntervals: TimeInterval[];
      remainingDailyLimit: number;
      totalAvailableMinutes: number;
    }
  >();

  for (const { day, dateIso } of weekDates) {
    // Rule 12: Avoid scheduling in the past
    if (dateIso < todayIso) {
      dayWindows.set(day, {
        dateIso,
        freeIntervals: [],
        remainingDailyLimit: 0,
        totalAvailableMinutes: 0,
      });
      continue;
    }

    const rawSlots = availability
      .filter((s) => s.day === day && s.isAvailable)
      .map((s) => ({
        start: timeToMinutes(s.startTime),
        end: timeToMinutes(s.endTime),
      }))
      .filter((s) => s.start >= 0 && s.end > s.start)
      .sort((a, b) => a.start - b.start);

    // Clip elapsed time if scheduling for today
    const clippedSlots = rawSlots
      .map((s) => {
        if (dateIso === todayIso && s.start < currentMinutes + 15) {
          const roundedNow = Math.ceil((currentMinutes + 15) / 15) * 15;
          return { start: Math.max(s.start, roundedNow), end: s.end };
        }
        return s;
      })
      .filter((s) => s.end - s.start >= 30);

    // Rule 6 & 7: Respect existing non-cancelled sessions
    const lockedSessions = existingSessions
      .filter(
        (ses) =>
          ses.date === dateIso &&
          ses.status !== 'Cancelled' &&
          ses.status !== 'CANCELLED' &&
          ses.status !== 'Missed' &&
          ses.status !== 'MISSED',
      )
      .map((ses) => ({
        start: timeToMinutes(ses.startTime),
        end: timeToMinutes(ses.endTime),
      }))
      .filter((s) => s.start >= 0 && s.end > s.start);

    const existingMinutes = lockedSessions.reduce((sum, s) => sum + (s.end - s.start), 0);
    const freeIntervals = subtractIntervals(clippedSlots, lockedSessions, breakMinutes);
    const freeTotal = freeIntervals.reduce((sum, s) => sum + (s.end - s.start), 0);
    const remainingDailyLimit = Math.max(0, Math.min(freeTotal, maxDailyMinutes - existingMinutes));

    dayWindows.set(day, {
      dateIso,
      freeIntervals,
      remainingDailyLimit,
      totalAvailableMinutes: freeTotal,
    });
  }

  return dayWindows;
}

export function generateDeterministicSchedule(
  subjects: SchedulerSubjectInput[],
  exams: SchedulerExamInput[],
  availability: SchedulerAvailabilitySlot[],
  existingSessions: SchedulerExistingSession[] = [],
  config: SchedulerConfig = {},
  aiProposals?: AIProposedItem[],
  aiNote?: string,
  aiWeekLabel?: string,
): DeterministicScheduleResult {
  const tz = normalizeTimezone(config.timezone);
  const now = config.now ?? new Date();
  const todayIso = getTodayIsoInTimezone(tz, now);
  const currentMinutes = getCurrentMinutesInTimezone(tz, now);
  const maxDailyHours = Math.max(1, Math.min(16, config.maxDailyHours ?? 6));
  const maxDailyMinutes = Math.round(maxDailyHours * 60);
  const preferredBlockMins = Math.max(30, Math.min(120, config.preferredSessionMinutes ?? 90));
  const breakMinutes = Math.max(0, Math.min(45, config.breakMinutes ?? 15));
  const variationSeed = config.variationSeed ?? 0;

  const anchorDateIso = config.startDate && config.startDate >= todayIso ? config.startDate : todayIso;
  const mondayIso = getMondayIso(anchorDateIso);
  const weekDates = VALID_DAYS.map((day, idx) => ({
    day,
    dateIso: addDaysIso(mondayIso, idx),
  }));

  const startDate = weekDates[0].dateIso;
  const endDate = weekDates[6].dateIso;
  const warnings: string[] = [];

  if (subjects.length === 0) {
    return {
      weekLabel: aiWeekLabel || `${startDate} – ${endDate}`,
      startDate,
      endDate,
      methodologyNote: 'No subjects found to schedule.',
      totalPlannedHours: 0,
      items: [],
      dailySchedule: {
        Monday: [],
        Tuesday: [],
        Wednesday: [],
        Thursday: [],
        Friday: [],
        Saturday: [],
        Sunday: [],
      },
      blocks: [],
      subjectAllocations: [],
      warnings: ['Add at least one subject to generate a study plan.'],
    };
  }

  const dayWindows = buildDayWindows(
    availability,
    existingSessions,
    weekDates,
    todayIso,
    currentMinutes,
    maxDailyMinutes,
    breakMinutes,
  );

  const totalWeeklyCapacityMinutes = Array.from(dayWindows.values()).reduce(
    (sum, w) => sum + w.remainingDailyLimit,
    0,
  );

  if (totalWeeklyCapacityMinutes < 30) {
    warnings.push(
      'No open future availability slots remain this week. Add or enable availability windows to schedule concrete time blocks.',
    );
  }

  const aiMap = new Map<string, AIProposedItem>();
  if (aiProposals) {
    for (const proposal of aiProposals) {
      aiMap.set(proposal.subjectId, proposal);
    }
  }

  // Score each subject deterministically (Rules 1, 2, 3)
  const scoredSubjects = subjects.map((subject) => {
    const difficulty = normalizeDifficulty(subject.difficulty);
    const subjectExams = exams
      .filter((e) => e.subjectId === subject.id)
      .map((e) => ({
        exam: e,
        daysUntil: computeDaysUntil(e.examDate, todayIso),
      }))
      .filter((x) => x.daysUntil >= 0)
      .sort((a, b) => a.daysUntil - b.daysUntil);

    const nearestExam = subjectExams[0];
    const examPriorityBoost =
      nearestExam?.exam.priority?.toUpperCase() === 'HIGH'
        ? 1.5
        : nearestExam?.exam.priority?.toUpperCase() === 'LOW'
          ? 0.5
          : 1;
    const examProximityScore = nearestExam
      ? (nearestExam.daysUntil <= 3
          ? 6
          : nearestExam.daysUntil <= 7
            ? 4.5
            : nearestExam.daysUntil <= 14
              ? 3
              : 1.5) * examPriorityBoost
      : 0;

    const progressGap = Math.max(0, 100 - Math.max(0, Math.min(100, subject.progress))) / 30;
    const difficultyScore = DIFFICULTY_WEIGHT[difficulty] * 1.8;
    const totalScore = difficultyScore + examProximityScore + progressGap;

    const aiItem = aiMap.get(subject.id);
    const baseRequestedHours = Math.max(
      1,
      aiItem?.recommendedHours ?? subject.targetHoursPerWeek ?? 4,
    );

    const priority: PlanPriority =
      aiItem?.priority ||
      (nearestExam && nearestExam.daysUntil <= 10) || difficulty === 'Difficult'
        ? 'High'
        : subject.progress < 60 || difficulty === 'Medium'
          ? 'Medium'
          : 'Normal';

    const needsRevision = Boolean(nearestExam && nearestExam.daysUntil <= 14) || Boolean(aiItem?.isRevision);

    return {
      subject,
      difficulty,
      nearestExam,
      score: totalScore,
      priority,
      requestedHours: baseRequestedHours,
      needsRevision,
      aiItem,
    };
  });

  scoredSubjects.sort((a, b) => b.score - a.score);

  const requestedTotalMinutes = scoredSubjects.reduce(
    (sum, s) => sum + Math.round(s.requestedHours * 60),
    0,
  );

  if (totalWeeklyCapacityMinutes > 0 && requestedTotalMinutes > totalWeeklyCapacityMinutes) {
    const reqHours = Math.round((requestedTotalMinutes / 60) * 10) / 10;
    const availHours = Math.round((totalWeeklyCapacityMinutes / 60) * 10) / 10;
    warnings.push(
      `Requested ${reqHours}h of study exceeds your remaining ${availHours}h weekly availability/daily limit; allocations were scaled proportionally to fit without conflicts.`,
    );
  }

  // Determine target minutes per subject bounded by available capacity
  const capacityScale =
    totalWeeklyCapacityMinutes > 0 && requestedTotalMinutes > totalWeeklyCapacityMinutes
      ? totalWeeklyCapacityMinutes / requestedTotalMinutes
      : 1;

  const targetMinutesBySubject = new Map<string, number>();
  for (const entry of scoredSubjects) {
    const scaled = Math.max(
      totalWeeklyCapacityMinutes >= 30 ? 30 : 0,
      Math.round((entry.requestedHours * 60 * capacityScale) / 15) * 15,
    );
    targetMinutesBySubject.set(entry.subject.id, scaled);
  }

  const dailySchedule: Record<DayOfWeek, ScheduledSessionBlock[]> = {
    Monday: [],
    Tuesday: [],
    Wednesday: [],
    Thursday: [],
    Friday: [],
    Saturday: [],
    Sunday: [],
  };
  const blocks: ScheduledSessionBlock[] = [];
  const subjectBookedMinutes = new Map<string, number>();
  const subjectDays = new Map<string, Set<DayOfWeek>>();
  const subjectRevisionCount = new Map<string, number>();

  // Helper to allocate one block on a preferred day if capacity remains
  function tryAllocateBlockOnDay(
    day: DayOfWeek,
    subjectId: string,
    subjectName: string,
    title: string,
    desiredMinutes: number,
    isRevision: boolean,
    reason: string,
  ): number {
    const win = dayWindows.get(day);
    if (!win || win.remainingDailyLimit < 30 || win.freeIntervals.length === 0) return 0;

    // Pick first interval >= 30 mins
    const idx = win.freeIntervals.findIndex((i) => i.end - i.start >= 30);
    if (idx < 0) return 0;

    const interval = win.freeIntervals[idx];
    const maxAllowed = Math.min(
      desiredMinutes,
      preferredBlockMins,
      win.remainingDailyLimit,
      interval.end - interval.start,
    );
    const blockDuration = Math.floor(maxAllowed / 15) * 15;
    if (blockDuration < 30) return 0;

    const start = interval.start;
    const end = start + blockDuration;

    // Consume interval + breakMinutes
    const nextStart = end + breakMinutes;
    if (interval.end - nextStart >= 30) {
      win.freeIntervals[idx] = { start: nextStart, end: interval.end };
    } else {
      win.freeIntervals.splice(idx, 1);
    }
    win.remainingDailyLimit -= blockDuration;

    const block: ScheduledSessionBlock = {
      subjectId,
      subjectName,
      title,
      date: win.dateIso,
      day,
      startTime: minutesToTime(start),
      endTime: minutesToTime(end),
      durationMinutes: blockDuration,
      isRevision,
      reason,
    };

    dailySchedule[day].push(block);
    blocks.push(block);
    subjectBookedMinutes.set(subjectId, (subjectBookedMinutes.get(subjectId) || 0) + blockDuration);
    if (!subjectDays.has(subjectId)) subjectDays.set(subjectId, new Set());
    subjectDays.get(subjectId)!.add(day);
    if (isRevision) {
      subjectRevisionCount.set(subjectId, (subjectRevisionCount.get(subjectId) || 0) + 1);
    }

    return blockDuration;
  }

  // Round-robin pass across subjects (Rule 8: distribute workload across available days)
  const availableDayOrder = VALID_DAYS.filter((d) => {
    const w = dayWindows.get(d);
    return w && w.remainingDailyLimit >= 30;
  });

  if (availableDayOrder.length > 0) {
    let madeProgress = true;
    let round = 0;
    while (madeProgress && round < 20) {
      madeProgress = false;
      for (let sIdx = 0; sIdx < scoredSubjects.length; sIdx++) {
        const entry = scoredSubjects[sIdx];
        const targetMins = targetMinutesBySubject.get(entry.subject.id) || 0;
        const alreadyBooked = subjectBookedMinutes.get(entry.subject.id) || 0;
        const remainingNeed = targetMins - alreadyBooked;
        if (remainingNeed < 30) continue;

        const preferredDays: DayOfWeek[] = [];
        if (entry.aiItem?.scheduledDays?.length) {
          for (const d of entry.aiItem.scheduledDays) {
            if (availableDayOrder.includes(d) && !preferredDays.includes(d)) {
              preferredDays.push(d);
            }
          }
        }
        // Append remaining available days rotated by seed & subject index for even spread
        for (let k = 0; k < availableDayOrder.length; k++) {
          const day = availableDayOrder[(k + sIdx + round + variationSeed) % availableDayOrder.length];
          if (!preferredDays.includes(day)) {
            preferredDays.push(day);
          }
        }

        // Prefer days that don't already have a block for this subject on early rounds
        const bookedDays = subjectDays.get(entry.subject.id) ?? new Set<DayOfWeek>();
        preferredDays.sort((a, b) => {
          const aHas = bookedDays.has(a) ? 1 : 0;
          const bHas = bookedDays.has(b) ? 1 : 0;
          if (aHas !== bHas) return aHas - bHas;
          const aRem = dayWindows.get(a)?.remainingDailyLimit ?? 0;
          const bRem = dayWindows.get(b)?.remainingDailyLimit ?? 0;
          return bRem - aRem;
        });

        const isRevisionBlock =
          entry.needsRevision && (alreadyBooked > 0 || round > 0 || (entry.nearestExam?.daysUntil ?? 99) <= 5);
        const focusTitle = entry.aiItem?.focusTopic
          ? isRevisionBlock
            ? `${entry.aiItem.focusTopic} (Revision)`
            : entry.aiItem.focusTopic
          : isRevisionBlock
            ? `${entry.subject.name}: Exam Revision & Practice`
            : `${entry.subject.name}: Core Study Block`;

        const reason =
          entry.aiItem?.reason ||
          [
            `${entry.difficulty} difficulty`,
            entry.nearestExam ? `exam in ${entry.nearestExam.daysUntil}d` : null,
            entry.subject.progress < 80 ? `${entry.subject.progress}% progress` : null,
          ]
            .filter(Boolean)
            .join(' · ');

        for (const day of preferredDays) {
          const allocated = tryAllocateBlockOnDay(
            day,
            entry.subject.id,
            entry.subject.name,
            focusTitle,
            remainingNeed,
            isRevisionBlock,
            reason,
          );
          if (allocated > 0) {
            madeProgress = true;
            break;
          }
        }
      }
      round += 1;
    }
  }

  for (const day of VALID_DAYS) {
    dailySchedule[day].sort((a, b) => a.startTime.localeCompare(b.startTime));
  }
  blocks.sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));

  const items: ScheduledPlanItem[] = scoredSubjects.map((entry, idx) => {
    const bookedMins = subjectBookedMinutes.get(entry.subject.id) || 0;
    const allocatedHours = Math.round((bookedMins / 60) * 10) / 10;
    const daysSet = subjectDays.get(entry.subject.id);
    const scheduledDays: DayOfWeek[] = daysSet && daysSet.size > 0
      ? VALID_DAYS.filter((d) => daysSet.has(d))
      : availableDayOrder.length > 0
        ? [availableDayOrder[idx % availableDayOrder.length]]
        : [];

    if (allocatedHours < entry.requestedHours && totalWeeklyCapacityMinutes >= 30) {
      // Only warn once per under-allocated subject if gap >= 1h
      if (entry.requestedHours - allocatedHours >= 1) {
        warnings.push(
          `${entry.subject.name}: allocated ${allocatedHours}h of ${entry.requestedHours}h target due to slot or daily limits.`,
        );
      }
    }

    const reasonParts: string[] = [`${entry.difficulty} difficulty`];
    if (entry.nearestExam) {
      reasonParts.push(`exam "${entry.nearestExam.exam.title}" in ${entry.nearestExam.daysUntil}d`);
    }
    if (entry.subject.progress < 80) {
      reasonParts.push(`${entry.subject.progress}% syllabus progress`);
    }

    return {
      id: `plan-item-${entry.subject.id}-${idx}`,
      subjectId: entry.subject.id,
      subjectName: entry.subject.name,
      difficulty: entry.difficulty,
      priority: entry.priority,
      recommendedHours: allocatedHours,
      scheduledDays,
      focusTopic:
        entry.aiItem?.focusTopic ||
        (entry.nearestExam
          ? `${entry.subject.name}: ${entry.nearestExam.exam.title} prep`
          : `${entry.subject.name}: Core concepts & problem sets`),
      reason: entry.aiItem?.reason || reasonParts.join(' · '),
      isRevision: (subjectRevisionCount.get(entry.subject.id) || 0) > 0 || entry.needsRevision,
    };
  });

  const totalPlannedHours =
    Math.round(items.reduce((sum, item) => sum + item.recommendedHours, 0) * 10) / 10;

  const subjectAllocations = scoredSubjects.map((entry) => ({
    subjectId: entry.subject.id,
    subjectName: entry.subject.name,
    requestedHours: entry.requestedHours,
    allocatedHours:
      Math.round(((subjectBookedMinutes.get(entry.subject.id) || 0) / 60) * 10) / 10,
    revisionBlocks: subjectRevisionCount.get(entry.subject.id) || 0,
  }));

  return {
    weekLabel: aiWeekLabel || `${formatMonthDayUtc(startDate)} – ${formatMonthDayUtc(endDate)}`,
    startDate,
    endDate,
    methodologyNote:
      aiNote ||
      'Deterministic constraint-validated schedule prioritizing difficulty, exam countdowns, syllabus progress, breaks, and daily study limits.',
    totalPlannedHours,
    items,
    dailySchedule,
    blocks,
    subjectAllocations,
    warnings,
  };
}
