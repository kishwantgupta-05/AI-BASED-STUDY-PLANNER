import {
  AvailabilitySlot,
  DayOfWeek,
  DifficultyLevel,
  Exam,
  GeneratedStudyPlan,
  GlobalSearchResult,
  PlannerItem,
  StudySession,
  Subject,
  WeeklyAvailability,
} from '../types';

const DAYS: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

function formatLocalDateIso(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function timeToMinutes(timeStr: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
  if (!match) return -1;
  return Number(match[1]) * 60 + Number(match[2]);
}

export interface SlotValidationResult {
  valid: boolean;
  error?: string;
}

export function validateAvailabilitySlot(
  candidate: { id?: string; startTime: string; endTime: string },
  existingSlotsForDay: AvailabilitySlot[],
): SlotValidationResult {
  const startMins = timeToMinutes(candidate.startTime);
  const endMins = timeToMinutes(candidate.endTime);

  if (startMins < 0 || endMins < 0) {
    return { valid: false, error: 'Use valid 24-hour time formatting (HH:MM).' };
  }

  if (startMins >= endMins) {
    return { valid: false, error: 'Start time must be earlier than end time.' };
  }

  if (endMins - startMins < 30) {
    return { valid: false, error: 'Time slot must be at least 30 minutes long.' };
  }

  const hasOverlap = existingSlotsForDay.some((existing) => {
    if (candidate.id && existing.id === candidate.id) return false;
    const exStart = timeToMinutes(existing.startTime);
    const exEnd = timeToMinutes(existing.endTime);
    return startMins < exEnd && endMins > exStart;
  });

  if (hasOverlap) {
    return { valid: false, error: 'This time slot overlaps with an existing slot on this day.' };
  }

  return { valid: true };
}

export interface StudyProgressStats {
  total: number;
  completed: number;
  pending: number;
  inProgress: number;
  missed: number;
  completionRate: number;
  completedMinutes: number;
  completedHours: number;
}

export function calculateStudyProgress(sessions: StudySession[]): StudyProgressStats {
  const total = sessions.length;
  const completedList = sessions.filter((s) => s.status === 'Done');
  const pendingList = sessions.filter((s) => s.status === 'Pending');
  const inProgressList = sessions.filter((s) => s.status === 'In Progress');
  const missedList = sessions.filter((s) => s.status === 'Missed');

  const completed = completedList.length;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
  const completedMinutes = completedList.reduce((acc, s) => acc + s.durationMinutes, 0);
  const completedHours = Math.round((completedMinutes / 60) * 10) / 10;

  return {
    total,
    completed,
    pending: pendingList.length,
    inProgress: inProgressList.length,
    missed: missedList.length,
    completionRate,
    completedMinutes,
    completedHours,
  };
}

export interface ExamCountdownInfo {
  daysRemaining: number;
  isPast: boolean;
  label: string;
  urgency: 'critical' | 'upcoming' | 'scheduled' | 'past';
}

export function computeExamCountdown(
  examDateIso: string,
  referenceDateIso: string = formatLocalDateIso(),
): ExamCountdownInfo {
  const examMs = Date.parse(`${examDateIso}T12:00:00Z`);
  const refMs = Date.parse(`${referenceDateIso}T12:00:00Z`);
  const daysRemaining = Math.round((examMs - refMs) / (1000 * 60 * 60 * 24));

  if (daysRemaining < 0) {
    const ago = Math.abs(daysRemaining);
    return {
      daysRemaining,
      isPast: true,
      label: ago === 1 ? '1 day ago' : `${ago} days ago`,
      urgency: 'past',
    };
  }
  if (daysRemaining === 0) {
    return { daysRemaining: 0, isPast: false, label: 'Today', urgency: 'critical' };
  }
  if (daysRemaining === 1) {
    return { daysRemaining: 1, isPast: false, label: 'Tomorrow', urgency: 'critical' };
  }
  if (daysRemaining <= 4) {
    return {
      daysRemaining,
      isPast: false,
      label: `${daysRemaining} days left`,
      urgency: 'critical',
    };
  }
  if (daysRemaining <= 14) {
    return {
      daysRemaining,
      isPast: false,
      label: `${daysRemaining} days left`,
      urgency: 'upcoming',
    };
  }
  return {
    daysRemaining,
    isPast: false,
    label: `${daysRemaining} days left`,
    urgency: 'scheduled',
  };
}

const DIFFICULTY_WEIGHT: Record<DifficultyLevel, number> = {
  Difficult: 3,
  Medium: 2,
  Easy: 1,
};

export function generateRuleBasedStudyPlan(
  subjects: Subject[],
  exams: Exam[],
  availability: WeeklyAvailability,
  referenceDateIso: string = formatLocalDateIso(),
  variationSeed: number = 0,
): GeneratedStudyPlan {
  // Compute total available hours per day
  const availableDays = DAYS.filter((day) =>
    (availability[day] || []).some((slot) => slot.isAvailable),
  );
  const activeDays: DayOfWeek[] = availableDays.length > 0 ? availableDays : ['Monday', 'Wednesday', 'Friday'];

  const totalWeeklyAvailableMinutes = DAYS.reduce((sum, day) => {
    const daySlots = (availability[day] || []).filter((s) => s.isAvailable);
    return (
      sum +
      daySlots.reduce((sAcc, slot) => {
        const s = timeToMinutes(slot.startTime);
        const e = timeToMinutes(slot.endTime);
        return e > s ? sAcc + (e - s) : sAcc;
      }, 0)
    );
  }, 0);

  const usableWeeklyHours = Math.max(
    8,
    Math.min(28, Math.round((totalWeeklyAvailableMinutes / 60) * 0.8) || 16),
  );

  // Score each subject by difficulty, remaining progress, and upcoming exam urgency
  const scoredSubjects = subjects.map((subject) => {
    const subjectExams = exams
      .filter((e) => e.subjectId === subject.id)
      .map((e) => computeExamCountdown(e.examDate, referenceDateIso))
      .filter((c) => !c.isPast)
      .sort((a, b) => a.daysRemaining - b.daysRemaining);

    const nearestExam = subjectExams[0];
    const examBoost = nearestExam
      ? nearestExam.daysRemaining <= 7
        ? 4
        : nearestExam.daysRemaining <= 21
          ? 2.5
          : 1
      : 0;
    const progressGap = (100 - subject.progress) / 40;
    const score = DIFFICULTY_WEIGHT[subject.difficulty] * 1.6 + examBoost + progressGap;

    return { subject, nearestExam, score };
  });

  scoredSubjects.sort((a, b) => b.score - a.score);
  const totalScore = scoredSubjects.reduce((acc, item) => acc + item.score, 0) || 1;

  const items: PlannerItem[] = scoredSubjects.map(({ subject, nearestExam, score }, index) => {
    const share = score / totalScore;
    const recommendedHours = Math.max(2, Math.round(usableWeeklyHours * share * 2) / 2);
    const priority: PlannerItem['priority'] =
      index === 0 || (nearestExam && nearestExam.daysRemaining <= 10)
        ? 'High'
        : subject.difficulty === 'Difficult' || subject.progress < 60
          ? 'Medium'
          : 'Normal';

    const dayCount = priority === 'High' ? 3 : 2;
    const scheduledDays: DayOfWeek[] = [];
    for (let i = 0; i < Math.min(dayCount, activeDays.length); i++) {
      const pickIndex = (index + i * 2 + variationSeed) % activeDays.length;
      const day = activeDays[pickIndex];
      if (!scheduledDays.includes(day)) {
        scheduledDays.push(day);
      }
    }

    const reasonParts: string[] = [`${subject.difficulty} difficulty`];
    if (nearestExam) {
      reasonParts.push(`exam in ${nearestExam.daysRemaining}d`);
    }
    if (subject.progress < 70) {
      reasonParts.push(`${subject.progress}% syllabus covered`);
    }

    return {
      id: `plan-item-${subject.id}-${index}`,
      subjectId: subject.id,
      subjectName: subject.name,
      difficulty: subject.difficulty,
      priority,
      recommendedHours,
      scheduledDays,
      focusTopic: nearestExam
        ? `${subject.name}: ${nearestExam.label} exam prep`
        : `${subject.name}: Core problem sets & revision`,
      reason: reasonParts.join(' · '),
    };
  });

  const totalPlannedHours = items.reduce((acc, item) => acc + item.recommendedHours, 0);

  return {
    id: `demo-plan-${Date.now()}`,
    generatedAt: new Date().toISOString(),
    weekLabel: "This Week's Plan",
    isDemoResult: true,
    methodologyNote:
      'Generated locally using priority scoring (subject difficulty, exam proximity, and available time slots).',
    totalPlannedHours: Math.round(totalPlannedHours * 10) / 10,
    items,
  };
}

function minutesToTimeString(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface PlannedSessionDraft {
  subjectId: string;
  subjectName: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  status: 'Pending';
  notes: string;
}

export function buildSessionsFromPlan(
  plan: GeneratedStudyPlan,
  availability: WeeklyAvailability,
  mondayIso: string,
): PlannedSessionDraft[] {
  const [my, mm, md] = mondayIso.split('-').map(Number);
  const baseDateUtcMs = Date.UTC(my, (mm || 1) - 1, md || 1);
  const dayCursorMinutes: Record<DayOfWeek, number> = {
    Monday: 9 * 60,
    Tuesday: 9 * 60,
    Wednesday: 9 * 60,
    Thursday: 9 * 60,
    Friday: 9 * 60,
    Saturday: 10 * 60,
    Sunday: 10 * 60,
  };

  for (const day of DAYS) {
    const firstAvailable = (availability[day] || []).find((slot) => slot.isAvailable);
    if (firstAvailable) {
      const startMins = timeToMinutes(firstAvailable.startTime);
      if (startMins >= 0) {
        dayCursorMinutes[day] = startMins;
      }
    }
  }

  const drafts: PlannedSessionDraft[] = [];

  for (const item of plan.items) {
    const targetDays = item.scheduledDays.length > 0 ? item.scheduledDays : (['Monday', 'Wednesday'] as DayOfWeek[]);
    const perDayMinutes = Math.max(
      45,
      Math.min(180, Math.round(((item.recommendedHours * 60) / targetDays.length) / 15) * 15),
    );

    for (const day of targetDays) {
      const dayIdx = DAYS.indexOf(day);
      if (dayIdx < 0) continue;

      let chosenDay = day;
      let chosenDayIdx = dayIdx;
      let startMins = dayCursorMinutes[chosenDay];

      if (startMins + 30 > 22 * 60) {
        const altDay = DAYS.find((candidate) => dayCursorMinutes[candidate] + perDayMinutes <= 22 * 60);
        if (!altDay) continue;
        chosenDay = altDay;
        chosenDayIdx = DAYS.indexOf(altDay);
        startMins = dayCursorMinutes[chosenDay];
      }

      const endMins = Math.min(22 * 60, startMins + perDayMinutes);
      if (endMins <= startMins) continue;

      dayCursorMinutes[chosenDay] = endMins + 15;
      const dateIso = new Date(baseDateUtcMs + chosenDayIdx * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

      drafts.push({
        subjectId: item.subjectId,
        subjectName: item.subjectName,
        title: item.focusTopic || `${item.subjectName} Study Block`,
        date: dateIso,
        startTime: minutesToTimeString(startMins),
        endTime: minutesToTimeString(endMins),
        status: 'Pending',
        notes: item.reason,
      });
    }
  }

  return drafts;
}

export function searchStudyFlowData(
  query: string,
  datasets: {
    subjects: Subject[];
    exams: Exam[];
    sessions: StudySession[];
    plannerItems: PlannerItem[];
  },
): GlobalSearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: GlobalSearchResult[] = [];

  for (const subject of datasets.subjects) {
    if (
      subject.name.toLowerCase().includes(q) ||
      subject.difficulty.toLowerCase().includes(q)
    ) {
      results.push({
        id: `sub-${subject.id}`,
        category: 'Subject',
        title: subject.name,
        subtitle: `${subject.difficulty} · ${subject.progress}% completed`,
        route: '/subjects',
      });
    }
  }

  for (const exam of datasets.exams) {
    if (
      exam.title.toLowerCase().includes(q) ||
      exam.subjectName.toLowerCase().includes(q) ||
      (exam.syllabusTopics || '').toLowerCase().includes(q)
    ) {
      results.push({
        id: `exam-${exam.id}`,
        category: 'Exam',
        title: `${exam.subjectName} — ${exam.title}`,
        subtitle: `Scheduled ${exam.examDate}`,
        route: '/exams',
      });
    }
  }

  for (const session of datasets.sessions) {
    if (
      session.subjectName.toLowerCase().includes(q) ||
      session.title.toLowerCase().includes(q) ||
      session.status.toLowerCase().includes(q)
    ) {
      results.push({
        id: `ses-${session.id}`,
        category: 'Session',
        title: `${session.subjectName}: ${session.title}`,
        subtitle: `${session.date} · ${session.status}`,
        route: '/session-history',
      });
    }
  }

  for (const item of datasets.plannerItems) {
    if (
      item.subjectName.toLowerCase().includes(q) ||
      item.focusTopic.toLowerCase().includes(q)
    ) {
      results.push({
        id: `plan-${item.id}`,
        category: 'Planner',
        title: item.subjectName,
        subtitle: `${item.recommendedHours}h/week · ${item.scheduledDays.join(', ')}`,
        route: '/ai-planner',
      });
    }
  }

  return results.slice(0, 12);
}
